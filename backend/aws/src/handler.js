import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const client = new DynamoDBClient({});
const db = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});
const secrets = new SecretsManagerClient({});
const TABLE = {
  users: process.env.USERS_TABLE,
  emails: process.env.EMAILS_TABLE,
  ngos: process.env.NGOS_TABLE,
  shelters: process.env.SHELTERS_TABLE,
  inventory: process.env.INVENTORY_TABLE,
  donations: process.env.DONATIONS_TABLE,
  requests: process.env.REQUESTS_TABLE,
  bundles: process.env.BUNDLES_TABLE,
};
const roles = ['donor', 'ngo', 'volunteer', 'shelter', 'admin'];
const categories = ['blanket', 'jacket', 'sweater'];
const urgencies = ['low', 'medium', 'high', 'critical'];
const now = () => new Date().toISOString();
const makeId = (prefix) => `${prefix}-${randomUUID()}`;
const failure = (status, error) => Object.assign(new Error(error), { status });
let signingKey;

async function getSigningKey() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (!signingKey) {
    signingKey = secrets.send(new GetSecretValueCommand({ SecretId: process.env.JWT_SECRET_ARN }))
      .then((result) => result.SecretString);
  }
  const key = await signingKey;
  if (!key) throw new Error('JWT signing secret is not configured.');
  return key;
}

async function get(table, key) {
  const result = await db.send(new GetCommand({ TableName: table, Key: key }));
  return result.Item || null;
}

async function all(table) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const result = await db.send(new ScanCommand({ TableName: table, ExclusiveStartKey }));
    items.push(...(result.Items || []));
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

async function put(table, item, conditionExpression) {
  await db.send(new PutCommand({
    TableName: table,
    Item: item,
    ...(conditionExpression ? { ConditionExpression: conditionExpression } : {}),
  }));
}

async function update(table, key, fields, conditionExpression, values = {}) {
  const names = {};
  const expressionValues = { ...values };
  const assignments = Object.entries(fields).map(([field, value], index) => {
    names[`#f${index}`] = field;
    expressionValues[`:v${index}`] = value;
    return `#f${index} = :v${index}`;
  });
  const result = await db.send(new UpdateCommand({
    TableName: table,
    Key: key,
    UpdateExpression: `SET ${assignments.join(', ')}`,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: expressionValues,
    ...(conditionExpression ? { ConditionExpression: conditionExpression } : {}),
    ReturnValues: 'ALL_NEW',
  }));
  return result.Attributes;
}

async function transact(items, conflictMessage) {
  try {
    await db.send(new TransactWriteCommand({ TransactItems: items }));
  } catch (error) {
    if (error.name === 'TransactionCanceledException') throw failure(409, conflictMessage);
    throw error;
  }
}

const publicUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  city: user.city,
  ngoId: user.ngoId || null,
  shelterId: user.shelterId || null,
  active: user.active !== false,
});

function donationDto(item) {
  return {
    ...item,
    donationId: item.id,
    itemType: item.category,
  };
}

function requestDto(item) {
  return {
    ...item,
    requestId: item.id,
    itemType: item.category,
  };
}

async function bundleDto(item) {
  const [ngo, shelter, volunteer] = await Promise.all([
    get(TABLE.ngos, { id: item.collectionPointId }),
    get(TABLE.shelters, { id: item.shelterId }),
    item.claimedBy ? get(TABLE.users, { id: item.claimedBy }) : null,
  ]);
  return {
    ...item,
    collectionPointName: item.collectionPointName || ngo?.name,
    collectionAddress: item.collectionAddress || ngo?.address,
    shelterName: item.shelterName || shelter?.name,
    shelterAddress: item.shelterAddress || shelter?.address,
    claimedByName: item.claimedByName || volunteer?.name || null,
    cancelledRequest: Boolean(item.cancelledRequest),
  };
}

async function withBundles(items) {
  return Promise.all(items.map(bundleDto));
}

async function recordUser(event) {
  const authorization = event.headers?.authorization || event.headers?.Authorization || '';
  const token = authorization.replace(/^Bearer\s+/i, '');
  if (!token) throw failure(401, 'Authentication is required.');
  let claims;
  const key = await getSigningKey();
  try {
    claims = jwt.verify(token, key);
  } catch {
    throw failure(401, 'Your session is invalid or expired.');
  }
  const user = await get(TABLE.users, { id: claims.sub });
  if (!user || user.active === false) throw failure(401, 'Account is unavailable.');
  return user;
}

function requireRole(user, ...allowed) {
  if (!allowed.includes(user.role)) throw failure(403, 'You are not allowed to perform this action.');
}

function validQuantity(value) {
  return Number.isInteger(Number(value)) && Number(value) > 0;
}

async function authenticate(email, password) {
  const normalized = String(email || '').trim().toLowerCase();
  const index = await get(TABLE.emails, { email: normalized });
  const user = index ? await get(TABLE.users, { id: index.userId }) : null;
  if (!user || user.active === false || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) {
    throw failure(401, 'Invalid email or password.');
  }
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    await getSigningKey(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
  return { token, user: publicUser(user) };
}

async function register(body) {
  const { name, email, password, role, city = 'New Delhi' } = body;
  const normalized = String(email || '').trim().toLowerCase();
  if (typeof name !== 'string' || name.trim().length < 2
    || !/^\S+@\S+\.\S+$/.test(normalized)
    || typeof password !== 'string'
    || !roles.includes(role)
    || role === 'admin') {
    throw failure(400, 'Enter a name, valid email, password, and an allowed role.');
  }
  if (password.length < 8) throw failure(400, 'Password must be at least 8 characters.');

  const id = makeId(role === 'volunteer' ? 'vol' : role);
  const timestamp = now();
  const user = {
    id,
    name: name.trim(),
    email: normalized,
    passwordHash: await bcrypt.hash(password, 12),
    role,
    city: String(city).trim() || 'New Delhi',
    active: true,
    createdAt: timestamp,
  };
  const transaction = [
    { Put: { TableName: TABLE.users, Item: user, ConditionExpression: 'attribute_not_exists(id)' } },
    { Put: { TableName: TABLE.emails, Item: { email: normalized, userId: id }, ConditionExpression: 'attribute_not_exists(email)' } },
  ];

  if (role === 'ngo') {
    user.ngoId = makeId('ngo');
    transaction.push({
      Put: {
        TableName: TABLE.ngos,
        Item: {
          id: user.ngoId, name: user.name, city: user.city, pinCode: '',
          address: `${user.name} Collection Centre, ${user.city}`, phone: '',
          email: normalized, verified: false, createdAt: timestamp,
        },
      },
    });
    for (const category of categories) {
      transaction.push({
        Put: {
          TableName: TABLE.inventory,
          Item: { collectionPointId: user.ngoId, category, available: 0, reserved: 0, delivered: 0 },
        },
      });
    }
  } else if (role === 'shelter') {
    user.shelterId = makeId('shelter');
    transaction.push({
      Put: {
        TableName: TABLE.shelters,
        Item: {
          id: user.shelterId, name: user.name, city: user.city, pinCode: '',
          address: `${user.name} Shelter Home, ${user.city}`, phone: '', createdAt: timestamp,
        },
      },
    });
  }

  try {
    await db.send(new TransactWriteCommand({ TransactItems: transaction }));
  } catch (error) {
    if (error.name === 'TransactionCanceledException') {
      if (await get(TABLE.emails, { email: normalized })) {
        throw failure(409, 'An account with this email already exists.');
      }
    }
    throw error;
  }
  const token = jwt.sign(
    { sub: user.id, role: user.role },
    await getSigningKey(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
  return { token, user: publicUser(user) };
}

async function publicStats() {
  const [donations, ngos, users, bundles, inventory, shelters] = await Promise.all([
    all(TABLE.donations), all(TABLE.ngos), all(TABLE.users), all(TABLE.bundles),
    all(TABLE.inventory), all(TABLE.shelters),
  ]);
  return {
    totalDonations: donations.length,
    totalItemsDonated: donations.reduce((total, item) => total + Number(item.quantity || 0), 0),
    verifiedNgos: ngos.filter((item) => item.verified).length,
    totalNgos: ngos.length,
    activeVolunteers: users.filter((item) => item.role === 'volunteer' && item.active !== false).length,
    deliveredBundles: bundles.filter((item) => item.status === 'delivered').length,
    deliveredItems: inventory.reduce((total, item) => total + Number(item.delivered || 0), 0),
    sheltersServed: shelters.length,
  };
}

async function createDonation(user, body) {
  requireRole(user, 'donor');
  const { category, quantity, collectionPointId } = body;
  if (!categories.includes(category) || !validQuantity(quantity) || !collectionPointId) {
    throw failure(400, 'A valid category, quantity, and collection centre are required.');
  }
  const ngo = await get(TABLE.ngos, { id: collectionPointId });
  const stock = await get(TABLE.inventory, { collectionPointId, category });
  if (!ngo || !stock) throw failure(404, 'Selected collection centre was not found.');
  const timestamp = now();
  const item = {
    id: makeId('don'), donorId: user.id, donorName: user.name, category,
    quantity: Number(quantity), condition: body.condition || 'good',
    pickupAddress: body.pickupAddress || null, city: body.city || null,
    description: body.description || null, collectionPointId,
    collectionPointName: ngo.name, status: 'stocked', createdAt: timestamp, updatedAt: timestamp,
  };
  await transact([
      { Put: { TableName: TABLE.donations, Item: item, ConditionExpression: 'attribute_not_exists(id)' } },
      { Update: {
        TableName: TABLE.inventory, Key: { collectionPointId, category },
        UpdateExpression: 'SET available = available + :quantity',
        ConditionExpression: 'attribute_exists(available)',
        ExpressionAttributeValues: { ':quantity': Number(quantity) },
      } },
    ], 'Donation could not be saved because inventory changed. Please retry.');
  return donationDto(item);
}

async function listDonations(user) {
  requireRole(user, 'donor', 'ngo', 'admin');
  let items = await all(TABLE.donations);
  if (user.role === 'donor') items = items.filter((item) => item.donorId === user.id);
  if (user.role === 'ngo') items = items.filter((item) => item.collectionPointId === user.ngoId);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(donationDto);
}

async function listInventory(user, query) {
  requireRole(user, 'ngo', 'admin');
  const [items, ngos] = await Promise.all([all(TABLE.inventory), all(TABLE.ngos)]);
  const ngoById = new Map(ngos.map((ngo) => [ngo.id, ngo]));
  const scope = user.role === 'ngo' ? user.ngoId : query.collectionPointId;
  return items
    .filter((item) => !scope || item.collectionPointId === scope)
    .map((item) => ({ ...item, collectionPointName: ngoById.get(item.collectionPointId)?.name }));
}

async function adjustInventory(user, category, deltaValue) {
  requireRole(user, 'ngo');
  const delta = Number(deltaValue);
  if (!categories.includes(category) || !Number.isInteger(delta) || delta === 0) {
    throw failure(400, 'A non-zero integer stock adjustment is required.');
  }
  const fields = { updatedAt: now() };
  const values = { ':delta': delta };
  const condition = delta < 0 ? 'available >= :amount' : 'attribute_exists(available)';
  if (delta < 0) values[':amount'] = Math.abs(delta);
  const result = await db.send(new UpdateCommand({
    TableName: TABLE.inventory,
    Key: { collectionPointId: user.ngoId, category },
    UpdateExpression: 'SET available = available + :delta, updatedAt = :updatedAt',
    ConditionExpression: condition,
    ExpressionAttributeValues: { ...values, ':updatedAt': fields.updatedAt },
    ReturnValues: 'ALL_NEW',
  })).catch((error) => {
    if (error.name === 'ConditionalCheckFailedException') {
      throw failure(409, 'Stock cannot become negative or the inventory row does not exist.');
    }
    throw error;
  });
  return result.Attributes;
}

async function listRequests(user) {
  requireRole(user, 'shelter', 'ngo', 'admin');
  let items = await all(TABLE.requests);
  if (user.role === 'shelter') items = items.filter((item) => item.shelterId === user.shelterId);
  const shelters = new Map((await all(TABLE.shelters)).map((item) => [item.id, item]));
  return items
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((item) => requestDto({ ...item, shelterName: item.shelterName || shelters.get(item.shelterId)?.name }));
}

async function createRequest(user, body) {
  requireRole(user, 'shelter');
  if (!categories.includes(body.category) || !validQuantity(body.quantity) || !urgencies.includes(body.urgency || 'medium')) {
    throw failure(400, 'Enter a valid item type, quantity, and urgency.');
  }
  const shelter = await get(TABLE.shelters, { id: user.shelterId });
  if (!shelter) throw failure(404, 'Shelter account is unavailable.');
  const timestamp = now();
  const item = {
    id: makeId('req'), shelterId: shelter.id, shelterName: shelter.name,
    category: body.category, quantity: Number(body.quantity), urgency: body.urgency || 'medium',
    location: body.location || null, requiredBy: body.requiredBy || null,
    status: 'open', createdAt: timestamp, updatedAt: timestamp,
  };
  await put(TABLE.requests, item, 'attribute_not_exists(id)');
  return requestDto(item);
}

async function matchRequests(user) {
  requireRole(user, 'ngo', 'admin');
  const [requests, inventory, ngos, shelters] = await Promise.all([
    all(TABLE.requests), all(TABLE.inventory), all(TABLE.ngos), all(TABLE.shelters),
  ]);
  const shelterById = new Map(shelters.map((item) => [item.id, item]));
  const urgencyRank = { critical: 0, high: 1, medium: 2, low: 3 };
  const ordered = requests.filter((item) => item.status === 'open')
    .sort((a, b) => urgencyRank[a.urgency] - urgencyRank[b.urgency] || a.createdAt.localeCompare(b.createdAt));
  const created = [];

  for (const request of ordered) {
    const shelter = shelterById.get(request.shelterId);
    const candidates = inventory.filter((item) => item.category === request.category && item.available >= request.quantity)
      .map((item) => ({ ...item, ngo: ngos.find((ngo) => ngo.id === item.collectionPointId) }))
      .filter((item) => item.ngo)
      .sort((a, b) => Number(b.ngo.city === shelter?.city) - Number(a.ngo.city === shelter?.city)
        || Number(b.ngo.verified) - Number(a.ngo.verified)
        || b.available - a.available);
    const candidate = candidates[0];
    if (!candidate) continue;

    const timestamp = now();
    const bundle = {
      id: makeId('bun'), requestId: request.id, collectionPointId: candidate.collectionPointId,
      collectionPointName: candidate.ngo.name, collectionAddress: candidate.ngo.address,
      shelterId: request.shelterId, shelterName: shelter?.name, shelterAddress: shelter?.address,
      category: request.category, quantity: Number(request.quantity), urgency: request.urgency,
      status: 'pending', claimedBy: null, claimedByName: null, claimedAt: null,
      pickedUpAt: null, deliveredAt: null, createdAt: timestamp, updatedAt: timestamp,
    };
    try {
      await db.send(new TransactWriteCommand({
        TransactItems: [
          { Update: {
            TableName: TABLE.inventory,
            Key: { collectionPointId: candidate.collectionPointId, category: candidate.category },
            UpdateExpression: 'SET available = available - :quantity, reserved = reserved + :quantity',
            ConditionExpression: 'available >= :quantity',
            ExpressionAttributeValues: { ':quantity': Number(request.quantity) },
          } },
          { Update: {
            TableName: TABLE.requests, Key: { id: request.id },
            UpdateExpression: 'SET #status = :matched, updatedAt = :updatedAt',
            ConditionExpression: '#status = :open',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':matched': 'matched', ':open': 'open', ':updatedAt': timestamp },
          } },
          { Put: {
            TableName: TABLE.bundles, Item: bundle,
            ConditionExpression: 'attribute_not_exists(id)',
          } },
        ],
      }));
      const stockRow = inventory.find((item) =>
        item.collectionPointId === candidate.collectionPointId && item.category === candidate.category
      );
      if (stockRow) stockRow.available -= Number(request.quantity);
      created.push(bundle);
    } catch (error) {
      if (error.name !== 'TransactionCanceledException') throw error;
    }
  }
  return { matchedCount: created.length, createdBundles: await withBundles(created) };
}

async function claimBundle(user, bundleId) {
  requireRole(user, 'volunteer');
  const timestamp = now();
  try {
    const result = await db.send(new UpdateCommand({
      TableName: TABLE.bundles,
      Key: { id: bundleId },
      UpdateExpression: 'SET #status = :claimed, claimedBy = :userId, claimedByName = :name, claimedAt = :timestamp, updatedAt = :timestamp',
      ConditionExpression: 'attribute_exists(id) AND #status = :pending AND (attribute_not_exists(claimedBy) OR attribute_type(claimedBy, :nullType))',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':claimed': 'claimed', ':pending': 'pending', ':nullType': 'NULL', ':userId': user.id,
        ':name': user.name, ':timestamp': timestamp,
      },
      ReturnValues: 'ALL_NEW',
    }));
    return bundleDto(result.Attributes);
  } catch (error) {
    if (error.name !== 'ConditionalCheckFailedException') throw error;
    const existing = await get(TABLE.bundles, { id: bundleId });
    if (!existing) throw failure(404, 'Pickup bundle not found.');
    throw failure(409, `Already claimed by ${existing.claimedByName || 'another volunteer'}.`);
  }
}

async function changeTaskStatus(user, bundleId, status) {
  requireRole(user, 'volunteer');
  const bundle = await get(TABLE.bundles, { id: bundleId });
  if (!bundle) throw failure(404, 'Pickup bundle not found.');
  if (bundle.claimedBy !== user.id) throw failure(403, 'This task is not assigned to you.');
  const timestamp = now();
  let updateFields;
  let nextRequestStatus;
  const transaction = [];

  if (status === 'picked_up' && bundle.status === 'claimed') {
    updateFields = { status, pickedUpAt: timestamp, updatedAt: timestamp };
    nextRequestStatus = 'in_transit';
  } else if (status === 'delivered' && bundle.status === 'picked_up') {
    updateFields = { status, deliveredAt: timestamp, updatedAt: timestamp };
    nextRequestStatus = 'fulfilled';
    transaction.push({ Update: {
      TableName: TABLE.inventory,
      Key: { collectionPointId: bundle.collectionPointId, category: bundle.category },
      UpdateExpression: 'SET reserved = reserved - :quantity, delivered = delivered + :quantity',
      ConditionExpression: 'reserved >= :quantity',
      ExpressionAttributeValues: { ':quantity': Number(bundle.quantity) },
    } });
  } else {
    throw failure(409, 'Invalid delivery status transition.');
  }

  const statusFields = Object.entries(updateFields);
  const names = { '#status': 'status', '#claimedBy': 'claimedBy' };
  const values = { ':claimedBy': user.id, ':previous': bundle.status };
  const assignments = statusFields.map(([field, value], index) => {
    names[`#f${index}`] = field;
    values[`:v${index}`] = value;
    return `#f${index} = :v${index}`;
  });
  transaction.push({ Update: {
    TableName: TABLE.bundles,
    Key: { id: bundleId },
    UpdateExpression: `SET ${assignments.join(', ')}`,
    ConditionExpression: '#claimedBy = :claimedBy AND #status = :previous',
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  } });
  transaction.push({ Update: {
    TableName: TABLE.requests,
    Key: { id: bundle.requestId },
    UpdateExpression: 'SET #status = :status, updatedAt = :updatedAt',
    ExpressionAttributeNames: { '#status': 'status' },
    ExpressionAttributeValues: { ':status': nextRequestStatus, ':updatedAt': timestamp },
  } });
  await transact(transaction, 'This task changed. Refresh and try again.');
  return bundleDto({ ...bundle, ...updateFields });
}

async function listBundles(user, roleTasks = false) {
  requireRole(user, 'volunteer', 'shelter', 'ngo', 'admin');
  let items = await all(TABLE.bundles);
  if (user.role === 'volunteer') items = items.filter((item) => !item.claimedBy || item.claimedBy === user.id);
  if (user.role === 'shelter') items = items.filter((item) => item.shelterId === user.shelterId);
  if (user.role === 'ngo') items = items.filter((item) => item.collectionPointId === user.ngoId);
  if (user.role === 'volunteer' && !roleTasks) items = items.filter((item) => item.claimedBy === user.id);
  items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return withBundles(items);
}

async function releaseBundle(user, id) {
  requireRole(user, 'volunteer');
  try {
    const result = await db.send(new UpdateCommand({
      TableName: TABLE.bundles,
      Key: { id },
      UpdateExpression: 'SET #status = :pending, claimedBy = :empty, claimedByName = :empty, claimedAt = :empty, updatedAt = :updatedAt',
      ConditionExpression: 'claimedBy = :userId AND (#status = :claimed OR #status = :review)',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':pending': 'pending', ':claimed': 'claimed', ':review': 'needs_review',
        ':empty': null, ':userId': user.id, ':updatedAt': now(),
      },
      ReturnValues: 'ALL_NEW',
    }));
    return bundleDto(result.Attributes);
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') throw failure(409, 'Only your uncollected task can be released.');
    throw error;
  }
}

async function acceptUpdate(user, id) {
  requireRole(user, 'volunteer');
  try {
    const result = await db.send(new UpdateCommand({
      TableName: TABLE.bundles,
      Key: { id },
      UpdateExpression: 'SET #status = :claimed, updatedAt = :updatedAt REMOVE revisionReason, cancelledRequest',
      ConditionExpression: 'claimedBy = :userId AND #status = :review',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':claimed': 'claimed', ':review': 'needs_review', ':userId': user.id, ':updatedAt': now(),
      },
      ReturnValues: 'ALL_NEW',
    }));
    return bundleDto(result.Attributes);
  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') throw failure(409, 'This updated task cannot be accepted.');
    throw error;
  }
}

async function route(event) {
  const method = event.requestContext?.http?.method || event.httpMethod || 'GET';
  const path = (event.rawPath || event.path || '/').replace(/\/+$/, '') || '/';
  const parts = path.split('/').filter(Boolean);
  let body = {};
  if (event.body) {
    try {
      body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body, 'base64').toString() : event.body);
    } catch {
      throw failure(400, 'Request body must be valid JSON.');
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw failure(400, 'Request body must be a JSON object.');
    }
  }
  const query = event.queryStringParameters || {};
  const routeIsPublic = method === 'GET' && (
    path === '/api/health' || path === '/api/public/stats' || path === '/api/ngos' || path === '/api/shelters'
  ) || path === '/api/auth/login' || path === '/api/auth/register';
  const user = routeIsPublic ? null : await recordUser(event);

  if (method === 'GET' && path === '/api/health') return { statusCode: 200, body: { status: 'ok' } };
  if (method === 'POST' && path === '/api/auth/login') return { statusCode: 200, body: await authenticate(body.email, body.password) };
  if (method === 'POST' && path === '/api/auth/register') return { statusCode: 201, body: await register(body) };
  if (method === 'GET' && path === '/api/auth/me') return { statusCode: 200, body: { user: publicUser(user) } };
  if (method === 'GET' && path === '/api/public/stats') return { statusCode: 200, body: await publicStats() };
  if (method === 'GET' && path === '/api/ngos') {
    const queryText = String(query.query || '').toLowerCase();
    const [ngos, inventory] = await Promise.all([all(TABLE.ngos), all(TABLE.inventory)]);
    const result = ngos.filter((ngo) => [ngo.name, ngo.city, ngo.address].some((value) => String(value || '').toLowerCase().includes(queryText)));
    return { statusCode: 200, body: result.map((ngo) => ({
      ...ngo,
      verified: Boolean(ngo.verified),
      totalAvailable: inventory.filter((row) => row.collectionPointId === ngo.id).reduce((sum, row) => sum + Number(row.available || 0), 0),
    })) };
  }
  if (method === 'GET' && path === '/api/shelters') return { statusCode: 200, body: (await all(TABLE.shelters)).sort((a, b) => a.name.localeCompare(b.name)) };

  if (path === '/api/donations' && method === 'POST') return { statusCode: 201, body: await createDonation(user, body) };
  if (path === '/api/donations' && method === 'GET') return { statusCode: 200, body: await listDonations(user) };
  if (parts[0] === 'api' && parts[1] === 'donations' && parts.length === 3 && method === 'PATCH') {
    requireRole(user, 'donor', 'admin');
    const row = await get(TABLE.donations, { id: parts[2] });
    if (!row) throw failure(404, 'Donation not found.');
    if (user.role === 'donor' && row.donorId !== user.id) throw failure(403, 'Not your donation.');
    if (row.status !== 'stocked') throw failure(409, 'Only stocked donations can be edited.');
    const quantity = body.quantity === undefined ? row.quantity : Number(body.quantity);
    if (!validQuantity(quantity)) throw failure(400, 'Quantity must be positive.');
    const delta = quantity - row.quantity;
    const fields = {
      quantity,
      condition: body.condition ?? row.condition,
      pickupAddress: body.pickupAddress ?? row.pickupAddress,
      city: body.city ?? row.city,
      description: body.description ?? row.description,
      updatedAt: now(),
    };
    const writes = [{
      Update: {
        TableName: TABLE.donations, Key: { id: row.id },
        UpdateExpression: 'SET quantity = :quantity, #status = :status, condition = :condition, pickupAddress = :pickupAddress, city = :city, description = :description, updatedAt = :updatedAt',
        ConditionExpression: 'donorId = :donorId AND #status = :stocked',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':quantity': quantity, ':status': row.status, ':condition': fields.condition,
          ':pickupAddress': fields.pickupAddress, ':city': fields.city,
          ':description': fields.description, ':updatedAt': fields.updatedAt,
          ':donorId': row.donorId, ':stocked': 'stocked',
        },
      },
    }];
    if (delta) writes.push({
      Update: {
        TableName: TABLE.inventory,
        Key: { collectionPointId: row.collectionPointId, category: row.category },
        UpdateExpression: 'SET available = available + :delta',
        ConditionExpression: delta < 0 ? 'available >= :amount' : 'attribute_exists(available)',
        ExpressionAttributeValues: { ':delta': delta, ...(delta < 0 ? { ':amount': Math.abs(delta) } : {}) },
      },
    });
    await transact(writes, 'The donation or its stock changed. Refresh and try again.');
    return { statusCode: 200, body: donationDto({ ...row, ...fields }) };
  }
  if (parts[0] === 'api' && parts[1] === 'donations' && parts.length === 3 && method === 'DELETE') {
    requireRole(user, 'donor', 'admin');
    const row = await get(TABLE.donations, { id: parts[2] });
    if (!row) throw failure(404, 'Donation not found.');
    if (user.role === 'donor' && row.donorId !== user.id) throw failure(403, 'Not your donation.');
    if (row.status !== 'stocked') throw failure(409, 'Only stocked donations can be cancelled.');
    await transact([
      { Update: {
        TableName: TABLE.donations, Key: { id: row.id },
        UpdateExpression: 'SET #status = :cancelled, updatedAt = :updatedAt',
        ConditionExpression: '#status = :stocked AND donorId = :donorId',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':cancelled': 'cancelled', ':stocked': 'stocked', ':donorId': row.donorId, ':updatedAt': now() },
      } },
      { Update: {
        TableName: TABLE.inventory, Key: { collectionPointId: row.collectionPointId, category: row.category },
        UpdateExpression: 'SET available = available - :quantity',
        ConditionExpression: 'available >= :quantity',
        ExpressionAttributeValues: { ':quantity': Number(row.quantity) },
      } },
    ], 'Donation stock has already been allocated.');
    return { statusCode: 204, body: null };
  }

  if (path === '/api/ngo/inventory' && method === 'GET') return { statusCode: 200, body: await listInventory(user, query) };
  if (parts[0] === 'api' && parts[1] === 'ngo' && parts[2] === 'inventory' && parts.length === 4 && method === 'PATCH') {
    return { statusCode: 200, body: await adjustInventory(user, parts[3], body.delta) };
  }
  if (path === '/api/ngo/requests' && method === 'GET') return { statusCode: 200, body: await listRequests(user) };
  if (path === '/api/ngo/matches' && method === 'POST') return { statusCode: 200, body: await matchRequests(user) };

  if (path === '/api/shelter/requests' && method === 'POST') return { statusCode: 201, body: await createRequest(user, body) };
  if (path === '/api/shelter/requests' && method === 'GET') return { statusCode: 200, body: await listRequests(user) };
  if (parts[0] === 'api' && parts[1] === 'shelter' && parts[2] === 'requests' && parts.length === 4 && method === 'PATCH') {
    requireRole(user, 'shelter', 'admin');
    const old = await get(TABLE.requests, { id: parts[3] });
    if (!old) throw failure(404, 'Shelter request not found.');
    if (user.role === 'shelter' && old.shelterId !== user.shelterId) throw failure(403, 'Not your request.');
    if (['fulfilled', 'cancelled', 'in_transit'].includes(old.status)) throw failure(409, `Cannot edit a ${old.status} request.`);
    const fields = {
      category: body.category ?? old.category,
      quantity: body.quantity === undefined ? old.quantity : Number(body.quantity),
      urgency: body.urgency ?? old.urgency,
      location: body.location ?? old.location,
      requiredBy: body.requiredBy ?? old.requiredBy,
      updatedAt: now(),
      changeNote: 'Updated by shelter.',
    };
    if (!categories.includes(fields.category) || !validQuantity(fields.quantity) || !urgencies.includes(fields.urgency)) {
      throw failure(400, 'Invalid request details.');
    }
    const bundles = (await all(TABLE.bundles)).filter((item) => item.requestId === old.id);
    const bundle = bundles[0];
    if (bundle && bundle.status !== 'pending') throw failure(409, 'A claimed or in-transit delivery cannot be changed.');
    const transaction = [{
      Update: {
        TableName: TABLE.requests, Key: { id: old.id },
        UpdateExpression: 'SET category = :category, quantity = :quantity, urgency = :urgency, location = :location, requiredBy = :requiredBy, updatedAt = :updatedAt, changeNote = :changeNote, #status = :status',
        ConditionExpression: '#status = :oldStatus',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':category': fields.category, ':quantity': fields.quantity, ':urgency': fields.urgency,
          ':location': fields.location, ':requiredBy': fields.requiredBy, ':updatedAt': fields.updatedAt,
          ':changeNote': fields.changeNote, ':status': bundle ? 'open' : old.status, ':oldStatus': old.status,
        },
      },
    }];
    if (bundle) {
      transaction.push(
        { Update: {
          TableName: TABLE.inventory,
          Key: { collectionPointId: bundle.collectionPointId, category: bundle.category },
          UpdateExpression: 'SET available = available + :quantity, reserved = reserved - :quantity',
          ConditionExpression: 'reserved >= :quantity',
          ExpressionAttributeValues: { ':quantity': Number(bundle.quantity) },
        } },
        { Delete: { TableName: TABLE.bundles, Key: { id: bundle.id }, ConditionExpression: '#status = :pending', ExpressionAttributeNames: { '#status': 'status' }, ExpressionAttributeValues: { ':pending': 'pending' } } },
      );
    }
    await transact(transaction, 'The shelter request or bundle changed. Refresh and try again.');
    const shelter = await get(TABLE.shelters, { id: old.shelterId });
    return { statusCode: 200, body: { request: requestDto({ ...old, ...fields, status: bundle ? 'open' : old.status, shelterName: old.shelterName || shelter?.name }), bundle: null } };
  }
  if (parts[0] === 'api' && parts[1] === 'shelter' && parts[2] === 'requests' && parts.length === 4 && method === 'DELETE') {
    requireRole(user, 'shelter', 'admin');
    const old = await get(TABLE.requests, { id: parts[3] });
    if (!old) throw failure(404, 'Shelter request not found.');
    if (user.role === 'shelter' && old.shelterId !== user.shelterId) throw failure(403, 'Not your request.');
    const bundle = (await all(TABLE.bundles)).find((item) => item.requestId === old.id);
    if (bundle && bundle.status !== 'pending') throw failure(409, 'Cannot cancel a claimed or in-transit request.');
    const timestamp = now();
    const transaction = [{
      Update: {
        TableName: TABLE.requests, Key: { id: old.id },
        UpdateExpression: 'SET #status = :cancelled, updatedAt = :updatedAt',
        ConditionExpression: '#status = :oldStatus',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':cancelled': 'cancelled', ':updatedAt': timestamp, ':oldStatus': old.status },
      },
    }];
    if (bundle) transaction.push(
      { Update: {
        TableName: TABLE.inventory,
        Key: { collectionPointId: bundle.collectionPointId, category: bundle.category },
        UpdateExpression: 'SET available = available + :quantity, reserved = reserved - :quantity',
        ConditionExpression: 'reserved >= :quantity',
        ExpressionAttributeValues: { ':quantity': Number(bundle.quantity) },
      } },
      { Delete: { TableName: TABLE.bundles, Key: { id: bundle.id } } },
    );
    await transact(transaction, 'The shelter request or bundle changed. Refresh and try again.');
    return { statusCode: 200, body: requestDto({ ...old, status: 'cancelled', updatedAt: timestamp }) };
  }

  if (path === '/api/volunteer/tasks' && method === 'GET') return { statusCode: 200, body: await listBundles(user, true) };
  if (path === '/api/bundles' && method === 'GET') return { statusCode: 200, body: await listBundles(user) };
  if (parts[0] === 'api' && parts[1] === 'volunteer' && parts[2] === 'tasks' && parts.length === 5 && parts[4] === 'claim' && method === 'POST') {
    return { statusCode: 200, body: await claimBundle(user, parts[3]) };
  }
  if (parts[0] === 'api' && parts[1] === 'volunteer' && parts[2] === 'tasks' && parts.length === 5 && parts[4] === 'status' && method === 'PATCH') {
    return { statusCode: 200, body: await changeTaskStatus(user, parts[3], body.status) };
  }
  if (parts[0] === 'api' && parts[1] === 'volunteer' && parts[2] === 'tasks' && parts.length === 5 && parts[4] === 'release' && method === 'POST') {
    return { statusCode: 200, body: await releaseBundle(user, parts[3]) };
  }
  if (parts[0] === 'api' && parts[1] === 'volunteer' && parts[2] === 'tasks' && parts.length === 5 && parts[4] === 'accept' && method === 'POST') {
    return { statusCode: 200, body: await acceptUpdate(user, parts[3]) };
  }

  if (path === '/api/admin/dashboard' && method === 'GET') {
    requireRole(user, 'admin');
    const [donations, ngos, volunteers, requests, bundles] = await Promise.all([
      all(TABLE.donations), all(TABLE.ngos), all(TABLE.users), all(TABLE.requests), all(TABLE.bundles),
    ]);
    return { statusCode: 200, body: {
      totalDonations: donations.length,
      totalDonatedItems: donations.reduce((total, item) => total + Number(item.quantity || 0), 0),
      registeredNgos: ngos.length,
      verifiedNgos: ngos.filter((item) => item.verified).length,
      activeVolunteers: volunteers.filter((item) => item.role === 'volunteer' && item.active !== false).length,
      pendingRequests: requests.filter((item) => ['open', 'matched'].includes(item.status)).length,
      deliveredBundles: bundles.filter((item) => item.status === 'delivered').length,
    } };
  }
  if (path === '/api/admin/users' && method === 'GET') {
    requireRole(user, 'admin');
    return { statusCode: 200, body: (await all(TABLE.users)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(publicUser) };
  }
  if (parts[0] === 'api' && parts[1] === 'admin' && parts[2] === 'ngos' && parts.length === 5 && parts[4] === 'verify' && method === 'PATCH') {
    requireRole(user, 'admin');
    const ngo = await get(TABLE.ngos, { id: parts[3] });
    if (!ngo) throw failure(404, 'NGO not found.');
    const updated = await update(TABLE.ngos, { id: ngo.id }, { verified: true }, 'attribute_exists(id)');
    return { statusCode: 200, body: updated };
  }

  throw failure(404, 'Route not found.');
}

export async function handler(event) {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  const allowedOrigin = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
  const corsOrigin = allowedOrigin === '*' || origin === allowedOrigin ? origin || allowedOrigin : allowedOrigin;
  try {
    const result = await route(event);
    return {
      statusCode: result.statusCode,
      headers: {
        'content-type': 'application/json',
        'access-control-allow-origin': corsOrigin,
        'access-control-allow-headers': 'authorization,content-type',
        'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      },
      body: result.body === null ? '' : JSON.stringify(result.body),
    };
  } catch (error) {
    const statusCode = Number.isInteger(error.status) ? error.status : 500;
    if (statusCode === 500) console.error('Blanket Run API request failed', error);
    return {
      statusCode,
      headers: {
        'content-type': 'application/json',
        'access-control-allow-origin': corsOrigin,
        'access-control-allow-headers': 'authorization,content-type',
        'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
      },
      body: JSON.stringify({ error: statusCode === 500 ? 'The request could not be completed.' : error.message }),
    };
  }
}
