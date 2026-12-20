import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const databasePath = resolve(process.cwd(), process.env.DATABASE_PATH || './database/blanket-run.db');
mkdirSync(dirname(databasePath), { recursive: true });
export const db = new Database(databasePath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

export function now() { return new Date().toISOString(); }
export function id(prefix) { return `${prefix}-${crypto.randomUUID()}`; }

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('donor','ngo','volunteer','shelter','admin')),
      city TEXT, ngo_id TEXT, shelter_id TEXT, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ngos (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, pin_code TEXT, address TEXT NOT NULL,
      lat REAL, lng REAL, phone TEXT, email TEXT, verified INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shelters (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL, pin_code TEXT, address TEXT NOT NULL,
      phone TEXT, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS inventory (
      id TEXT PRIMARY KEY, collection_point_id TEXT NOT NULL REFERENCES ngos(id), category TEXT NOT NULL,
      available INTEGER NOT NULL DEFAULT 0 CHECK(available >= 0), reserved INTEGER NOT NULL DEFAULT 0 CHECK(reserved >= 0),
      delivered INTEGER NOT NULL DEFAULT 0 CHECK(delivered >= 0), UNIQUE(collection_point_id, category)
    );
    CREATE TABLE IF NOT EXISTS donations (
      id TEXT PRIMARY KEY, donor_id TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0), condition TEXT DEFAULT 'good', pickup_address TEXT,
      city TEXT, description TEXT, collection_point_id TEXT NOT NULL REFERENCES ngos(id), status TEXT NOT NULL DEFAULT 'stocked',
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS shelter_requests (
      id TEXT PRIMARY KEY, shelter_id TEXT NOT NULL REFERENCES shelters(id), category TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity > 0), urgency TEXT NOT NULL DEFAULT 'medium', location TEXT,
      required_by TEXT, status TEXT NOT NULL DEFAULT 'open', change_note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bundles (
      id TEXT PRIMARY KEY, request_id TEXT NOT NULL UNIQUE REFERENCES shelter_requests(id), collection_point_id TEXT NOT NULL REFERENCES ngos(id),
      category TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0), urgency TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', claimed_by TEXT REFERENCES users(id), claimed_at TEXT, picked_up_at TEXT,
      delivered_at TEXT, revision_reason TEXT, cancelled_request INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activity (
      id TEXT PRIMARY KEY, actor_id TEXT REFERENCES users(id), action TEXT NOT NULL, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, created_at TEXT NOT NULL
    );
  `);
  if (!db.prepare('SELECT 1 FROM users LIMIT 1').get()) seed();
}

function seed() {
  const timestamp = now();
  const password = bcrypt.hashSync('demo123', 12);
  const seedData = db.transaction(() => {
    const ngos = [
      ['ngo-1','WarmHearts Delhi Hub','New Delhi','110001','Block B-14, Connaught Place, New Delhi 110001',28.6315,77.2167,'+91 98110 45210','delhi@warmhearts.org.in',1],
      ['ngo-2','SevaWinter Jaipur Centre','Jaipur','302001','42 Mirza Ismail Road, Jaipur 302001',26.9154,75.8056,'+91 98290 77412','jaipur@sevawinter.org.in',1],
      ['ngo-3','Neev Care Mumbai Point','Mumbai','400028','18 Gokhale Road South, Dadar West, Mumbai 400028',19.0178,72.8478,'+91 98201 33980','mumbai@neevcare.org.in',1]
    ];
    const insertNgo = db.prepare('INSERT INTO ngos VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    ngos.forEach((n) => insertNgo.run(...n, timestamp));
    const shelters = [
      ['shelter-1','Yamuna Night Shelter (Rain Basera)','New Delhi','110006','Near ISBT Gate 2, Kashmiri Gate, New Delhi 110006','+91 98112 30011'],
      ['shelter-2','Nizamuddin Winter Camp','New Delhi','110013','Basti Hazrat Nizamuddin, New Delhi 110013','+91 98112 40022'],
      ['shelter-3','Badi Chaupar Ashray','Jaipur','302003','Johari Bazar Main Road, Jaipur 302003','+91 98291 50033']
    ];
    shelters.forEach((s) => db.prepare('INSERT INTO shelters VALUES (?,?,?,?,?,?,?)').run(...s, timestamp));
    const users = [
      ['donor-1','Ananya Gupta','donor@blanketrun.in','donor','New Delhi',null,null], ['ngo-user-1','WarmHearts Delhi Hub','ngo@blanketrun.in','ngo','New Delhi','ngo-1',null],
      ['vol-a','Aarav Sharma (Volunteer A)','volunteerA@blanketrun.in','volunteer','New Delhi',null,null], ['vol-b','Priya Nair (Volunteer B)','volunteerB@blanketrun.in','volunteer','New Delhi',null,null],
      ['shelter-user-1','Yamuna Night Shelter','shelter@blanketrun.in','shelter','New Delhi',null,'shelter-1'], ['admin-1','Blanket Run Ops Admin','admin@blanketrun.in','admin','New Delhi',null,null]
    ];
    users.forEach((u) => db.prepare('INSERT INTO users (id,name,email,password_hash,role,city,ngo_id,shelter_id,created_at) VALUES (?,?,?,?,?,?,?,?,?)').run(u[0],u[1],u[2],password,u[3],u[4],u[5],u[6],timestamp));
    const stock = [['ngo-1','blanket',65,20,60],['ngo-1','jacket',43,25,34],['ngo-1','sweater',16,12,22],['ngo-2','blanket',30,18,25],['ngo-2','jacket',6,0,15],['ngo-2','sweater',24,0,18],['ngo-3','blanket',22,0,40],['ngo-3','jacket',19,14,12],['ngo-3','sweater',3,0,9]];
    stock.forEach((r) => db.prepare('INSERT INTO inventory VALUES (?,?,?,?,?,?)').run(id('inv'), ...r));
    const donation = db.prepare('INSERT INTO donations VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
    donation.run('don-101','donor-1','blanket',25,'good',null,'New Delhi',null,'ngo-1','stocked',timestamp,timestamp);
    donation.run('don-102','donor-1','jacket',15,'good',null,'New Delhi',null,'ngo-1','matched',timestamp,timestamp);
    const request = db.prepare('INSERT INTO shelter_requests VALUES (?,?,?,?,?,?,?,?,?,?,?)');
    request.run('req-201','shelter-1','blanket',20,'critical','New Delhi',null,'matched',null,timestamp,timestamp);
    request.run('req-202','shelter-1','jacket',15,'high','New Delhi',null,'matched',null,timestamp,timestamp);
    request.run('req-203','shelter-2','blanket',15,'high','New Delhi',null,'open',null,timestamp,timestamp);
    const bundle = db.prepare('INSERT INTO bundles VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    bundle.run('bun-301','req-201','ngo-1','blanket',20,'critical','pending',null,null,null,null,null,0,timestamp,timestamp);
    bundle.run('bun-302','req-202','ngo-1','jacket',15,'high','claimed','vol-a',timestamp,null,null,null,0,timestamp,timestamp);
  });
  seedData();
}
