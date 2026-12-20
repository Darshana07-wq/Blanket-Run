import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { BatchWriteCommand, DynamoDBDocumentClient, ScanCommand } from '@aws-sdk/lib-dynamodb';
import bcrypt from 'bcryptjs';
import {
  INITIAL_BUNDLES,
  INITIAL_DONATIONS,
  INITIAL_INVENTORY,
  INITIAL_NGOS,
  INITIAL_SHELTER_REQUESTS,
  INITIAL_SHELTERS,
  INITIAL_USERS,
} from '../../../src/services/mockData.js';

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const tableNames = {
  users: process.env.USERS_TABLE,
  emails: process.env.EMAILS_TABLE,
  ngos: process.env.NGOS_TABLE,
  shelters: process.env.SHELTERS_TABLE,
  inventory: process.env.INVENTORY_TABLE,
  donations: process.env.DONATIONS_TABLE,
  requests: process.env.REQUESTS_TABLE,
  bundles: process.env.BUNDLES_TABLE,
};

for (const [name, tableName] of Object.entries(tableNames)) {
  if (!tableName) throw new Error(`Set the ${name.toUpperCase()}_TABLE environment variable.`);
}

const existing = await client.send(new ScanCommand({
  TableName: tableNames.users,
  Limit: 1,
  ProjectionExpression: 'id',
}));
if (existing.Items?.length) {
  throw new Error('AWS demo data was not seeded because the users table is not empty.');
}

const passwordHash = await bcrypt.hash('demo123', 12);
const users = INITIAL_USERS.map(({ password: _password, ...user }) => ({
  ...user,
  active: true,
  passwordHash,
  createdAt: new Date().toISOString(),
}));
const emails = users.map(({ id, email }) => ({ email: email.toLowerCase(), userId: id }));
const bundles = INITIAL_BUNDLES.map((bundle) =>
  Object.fromEntries(Object.entries(bundle).filter(([, value]) => value !== null && value !== undefined))
);
const groups = [
  ['users', users],
  ['emails', emails],
  ['ngos', INITIAL_NGOS],
  ['shelters', INITIAL_SHELTERS],
  ['inventory', INITIAL_INVENTORY],
  ['donations', INITIAL_DONATIONS],
  ['requests', INITIAL_SHELTER_REQUESTS],
  ['bundles', bundles],
];

for (const [name, items] of groups) {
  for (let offset = 0; offset < items.length; offset += 25) {
    let unprocessed = {
      [tableNames[name]]: items.slice(offset, offset + 25).map((Item) => ({ PutRequest: { Item } })),
    };
    for (let attempt = 0; attempt < 5 && Object.keys(unprocessed).length; attempt += 1) {
      const result = await client.send(new BatchWriteCommand({ RequestItems: unprocessed }));
      unprocessed = result.UnprocessedItems || {};
      if (Object.keys(unprocessed).length) {
        await new Promise((resolve) => setTimeout(resolve, 100 * (attempt + 1)));
      }
    }
    if (Object.values(unprocessed).some((requests) => requests.length)) {
      throw new Error(`DynamoDB did not process all seed records for ${name}.`);
    }
  }
  console.log(`Seeded ${items.length} ${name}.`);
}

console.log('Demo accounts use password demo123. Do not seed demo accounts in production.');
