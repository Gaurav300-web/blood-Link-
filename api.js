export const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

let token = localStorage.getItem('token');
let onUnauthorized = () => {};
export const getToken = () => token;
export const setToken = (t) => { token = t; t ? localStorage.setItem('token', t) : localStorage.removeItem('token'); };
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export async function api(path, { method = 'GET', json, form } = {}) {
  const headers = {}; let body;
  if (token) headers.Authorization = 'Bearer ' + token;
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch('/api' + path, { method, headers, body });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { onUnauthorized(); throw new Error(data.message || 'Please log in again.'); }
  if (!res.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}

export async function openDoc(id) {
  const res = await fetch(`/api/requests/${id}/document`, { headers: { Authorization: 'Bearer ' + token } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Cannot open document.');
  window.open(URL.createObjectURL(await res.blob()), '_blank');
}

export const fmt = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
export const ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; };
export const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
