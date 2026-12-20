import test from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

const testDatabase = resolve('database/blanket-run-test.db');
rmSync(testDatabase, { force: true });
process.env.DATABASE_PATH = './database/blanket-run-test.db';
process.env.JWT_SECRET = 'test-only-secret-with-sufficient-length';
process.env.JWT_EXPIRES_IN = '1h';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

const { initializeDatabase } = await import('../src/db.js');
const { createApp } = await import('../src/app.js');
initializeDatabase();
const server = createApp().listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;
const api = async (path, { token, method = 'GET', body } = {}) => {
  const response = await fetch(`${base}${path}`, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: response.status, data: response.status === 204 ? null : await response.json() };
};
const login = async (email) => { const r = await api('/auth/login', { method:'POST', body:{email,password:'demo123'} }); assert.equal(r.status,200); return r.data; };

test('role-protected workflow, matching, and atomic volunteer claims', async (t) => {
  t.after(() => server.close());
  const donor = await login('donor@blanketrun.in');
  const ngo = await login('ngo@blanketrun.in');
  const shelter = await login('shelter@blanketrun.in');
  const volunteerA = await login('volunteerA@blanketrun.in');
  const volunteerB = await login('volunteerB@blanketrun.in');
  const admin = await login('admin@blanketrun.in');
  const registration = await api('/auth/register', { method:'POST', body:{ name:'New Donor', email:'new.donor@example.test', password:'safe-demo-password', role:'donor' } });
  assert.equal(registration.status,201);
  assert.equal((await api('/donations', { token:registration.data.token, method:'POST', body:{ category:'boots', quantity:0, collectionPointId:'ngo-1' } })).status,400);

  const donation = await api('/donations', { token:donor.token, method:'POST', body:{category:'blanket',quantity:8,collectionPointId:'ngo-1'} });
  assert.equal(donation.status,201); assert.equal(donation.data.quantity,8);
  const request = await api('/shelter/requests', { token:shelter.token, method:'POST', body:{category:'blanket',quantity:8,urgency:'critical',location:'New Delhi'} });
  assert.equal(request.status,201);
  assert.equal(request.data.request.status, 'matched');
  const bundle = request.data.createdBundles.find((item) => item.requestId === request.data.request.id);
  assert.ok(bundle);

  const claims = await Promise.all([api(`/volunteer/tasks/${bundle.id}/claim`, { token:volunteerA.token, method:'POST', body:{} }), api(`/volunteer/tasks/${bundle.id}/claim`, { token:volunteerB.token, method:'POST', body:{} })]);
  assert.equal(claims.filter((r) => r.status === 200).length,1);
  assert.equal(claims.filter((r) => r.status === 409).length,1);
  const winner = claims.find((r) => r.status === 200).data;
  const winnerToken = winner.claimedBy === volunteerA.user.id ? volunteerA.token : volunteerB.token;
  assert.equal((await api(`/volunteer/tasks/${bundle.id}/status`, { token:winnerToken, method:'PATCH', body:{status:'picked_up'} })).status,200);
  assert.equal((await api(`/volunteer/tasks/${bundle.id}/status`, { token:winnerToken, method:'PATCH', body:{status:'delivered'} })).status,200);
  assert.equal((await api('/admin/dashboard', { token:donor.token })).status,403);
  assert.equal((await api('/admin/dashboard', { token:admin.token })).status,200);
});
