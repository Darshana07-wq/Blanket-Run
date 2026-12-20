const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const AUTH_KEY = 'blanket_run_auth_v1';
export const STATE_SYNC_EVENT = 'blanket-run-state-changed';

export class ClaimConflictError extends Error { constructor(payload = {}) { super(payload.error || payload.message || 'This task was already claimed by another volunteer.'); this.name = 'ClaimConflictError'; } }
const signalChange = () => window.dispatchEvent(new CustomEvent(STATE_SYNC_EVENT));
const authState = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY)) || null; } catch { return null; } };
const saveAuth = (value) => { localStorage.setItem(AUTH_KEY, JSON.stringify(value)); signalChange(); };

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const session = authState();
  if (auth && session?.token) headers.Authorization = `Bearer ${session.token}`;
  let response;
  try { response = await fetch(`${API_BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new Error('Cannot reach the Blanket Run API. Start the backend and try again.'); }
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401) { localStorage.removeItem(AUTH_KEY); signalChange(); }
    const error = new Error(data.error || 'The request failed.'); error.status = response.status; error.data = data;
    if (response.status === 409) throw new ClaimConflictError(data);
    throw error;
  }
  return data;
}

export async function login(email, password) { const data = await request('/auth/login', { method: 'POST', body: { email, password } }); saveAuth(data); return data.user; }
export async function register(payload) { const data = await request('/auth/register', { method: 'POST', body: payload }); saveAuth(data); return data.user; }
export async function logout() { localStorage.removeItem(AUTH_KEY); signalChange(); }
export function getCurrentUser() { return authState()?.user || null; }
export function subscribeToRealtimeUpdates(onUpdate, onStatus) {
  const token = authState()?.token;
  if (!token || !window.EventSource) return () => {};
  const streamUrl = `${API_BASE_URL}/events?token=${encodeURIComponent(token)}`;
  const stream = new EventSource(streamUrl);
  stream.addEventListener('connected', () => onStatus?.('connected'));
  stream.addEventListener('update', (event) => {
    onStatus?.('connected');
    try { onUpdate?.(JSON.parse(event.data)); } catch { onUpdate?.({}); }
  });
  stream.onerror = () => onStatus?.('reconnecting');
  return () => stream.close();
}

export const listDonations = async (filter = {}) => { const data = await request('/donations', { auth: true }); return data.filter((item) => (!filter.status || filter.status === 'all' || item.status === filter.status) && (!filter.category || filter.category === 'all' || item.category === filter.category) && (!filter.donorId || item.donorId === filter.donorId) && (!filter.collectionPointId || item.collectionPointId === filter.collectionPointId)); };
export const createDonation = ({ donorId: _donorId, ...payload }) => request('/donations', { method: 'POST', body: payload, auth: true });
export const updateDonation = (id, payload) => request(`/donations/${id}`, { method: 'PATCH', body: payload, auth: true });
export const cancelDonation = (id) => request(`/donations/${id}`, { method: 'DELETE', auth: true });

export const listInventory = () => request('/ngo/inventory', { auth: true });
export const updateStock = (_collectionPointId, category, delta) => request(`/ngo/inventory/${category}`, { method: 'PATCH', body: { delta }, auth: true });

export const listShelterRequests = async (filter = {}) => { const data = await request('/shelter/requests', { auth: true }); return data.filter((item) => (!filter.status || filter.status === 'all' || item.status === filter.status) && (!filter.shelterId || item.shelterId === filter.shelterId)); };
export const createShelterRequest = async ({ shelterId: _shelterId, ...payload }) => {
  const response = await request('/shelter/requests', { method: 'POST', body: payload, auth: true });
  return response.request;
};
export const updateShelterRequest = (id, payload) => request(`/shelter/requests/${id}`, { method: 'PATCH', body: payload, auth: true });
export const cancelShelterRequest = (id) => request(`/shelter/requests/${id}`, { method: 'DELETE', auth: true });

export async function listBundles(filter = {}) {
  const session = authState();
  let data;
  if (session?.user?.role === 'volunteer') data = await request('/volunteer/tasks', { auth: true });
  else data = await request('/bundles', { auth: true });
  return data.filter((item) => (!filter.status || filter.status === 'all' || item.status === filter.status) && (!filter.claimedBy || item.claimedBy === filter.claimedBy) && (!filter.collectionPointId || item.collectionPointId === filter.collectionPointId) && (!filter.shelterId || item.shelterId === filter.shelterId));
}
export const matchDonationsToRequests = () => request('/ngo/matches', { method: 'POST', body: {}, auth: true });
export const claimBundle = (bundleId, _volunteerId) => request(`/volunteer/tasks/${bundleId}/claim`, { method: 'POST', body: {}, auth: true });
export const markPickedUp = (bundleId) => request(`/volunteer/tasks/${bundleId}/status`, { method: 'PATCH', body: { status: 'picked_up' }, auth: true });
export const markDelivered = (bundleId) => request(`/volunteer/tasks/${bundleId}/status`, { method: 'PATCH', body: { status: 'delivered' }, auth: true });
export const acceptUpdatedBundle = (bundleId, _volunteerId) => request(`/volunteer/tasks/${bundleId}/accept`, { method: 'POST', body: {}, auth: true });
export const releaseBundle = (bundleId) => request(`/volunteer/tasks/${bundleId}/release`, { method: 'POST', body: {}, auth: true });

export const listNGOs = ({ query = '' } = {}) => request(`/ngos?query=${encodeURIComponent(query)}`);
export const listShelters = () => request('/shelters');
export const getPublicStats = () => request('/public/stats');
export const getAdminStats = () => request('/admin/dashboard', { auth: true });
export const listUsers = () => request('/admin/users', { auth: true });
export const verifyNGO = (id) => request(`/admin/ngos/${id}/verify`, { method: 'PATCH', body: {}, auth: true });
