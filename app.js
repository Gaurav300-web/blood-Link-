'use strict';
const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const $ = (s) => document.querySelector(s);
const state = { token: localStorage.getItem('token'), me: null, unread: 0, es: null };
const NS = 'http://www.w3.org/2000/svg';

/* ================= helpers ================= */
// h('div', {class:'x', onclick:fn}, 'text', node): builds DOM without innerHTML, so user text can never inject markup
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((c) => c != null && c !== false && el.append(c.nodeType ? c : document.createTextNode(c)));
  return el;
}
const icon = (name, cls = '') => {
  const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  s.setAttribute('class', 'i ' + cls); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', '#i-' + name); s.append(u); return s;
};
async function api(path, { method = 'GET', json, form } = {}) {
  const headers = {}; let body;
  if (state.token) headers.Authorization = 'Bearer ' + state.token;
  if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch('/api' + path, { method, headers, body });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && state.token) { logout(); throw new Error(data.message || 'Please log in again.'); }
  if (!res.ok) throw new Error(data.message || 'Something went wrong.');
  return data;
}
function toast(msg, kind = '') {
  const t = h('div', { class: 'toast ' + kind, role: 'status' }, h('div', {}, msg));
  $('#toasts').append(t); setTimeout(() => t.remove(), 6000);
}
const fmt = (d) => new Date(d).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const ago = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; };
const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const avatar = (u, cls = '') => u.avatar ? h('img', { class: 'avatar ' + cls, src: u.avatar, alt: '' }) : h('span', { class: 'avatar ' + cls }, initials(u.name));
// wraps a handler: stops default, disables the button while working, reports errors as a toast
const guard = (fn) => async (e) => {
  e.preventDefault();
  const btn = e.submitter || e.currentTarget; btn.disabled = true;
  try { await fn(e); } catch (err) { toast(err.message, 'err'); } finally { btn.disabled = false; }
};
function confirmDialog(title, text, label = 'Confirm') {
  return new Promise((resolve) => {
    const close = (v) => { root.replaceChildren(); document.removeEventListener('keydown', esc); resolve(v); };
    const esc = (e) => e.key === 'Escape' && close(false);
    const ok = h('button', { class: 'btn', onclick: () => close(true) }, label);
    const root = $('#modal-root');
    root.replaceChildren(h('div', { class: 'overlay', onclick: (e) => e.target === e.currentTarget && close(false) },
      h('div', { class: 'modal', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title },
        h('h3', {}, title), h('p', { class: 'muted' }, text),
        h('div', { class: 'row' }, h('button', { class: 'btn ghost', onclick: () => close(false) }, 'Keep it'), ok))));
    document.addEventListener('keydown', esc); ok.focus();
  });
}

/* ---- form components ---- */
const field = (label, input, hint) => h('div', { class: 'field' }, h('label', {}, label), input, hint && h('p', { class: 'hint' }, hint));
const input = (name, o = {}) => h('input', { name, ...o });
const groupPicker = (name, value, legend = 'Blood group') => h('fieldset', {}, h('legend', {}, legend),
  h('div', { class: 'chips' }, GROUPS.map((g, i) => h('label', { class: 'chip' },
    h('input', { type: 'radio', name, value: g, checked: g === value, required: i === 0 }), h('span', {}, g)))));
const radioCards = (name, legend, options, value) => h('fieldset', {}, h('legend', {}, legend),
  h('div', { class: 'opts' }, options.map(([v, t, d], i) => h('label', { class: 'opt' },
    h('input', { type: 'radio', name, value: v, checked: v === value, required: i === 0 }), h('span', {}, h('b', {}, t), h('small', {}, d))))));
const switchEl = (name, label, checked) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', name, checked }), h('span', { class: 'track' }), label);
const card = (...kids) => h('section', { class: 'card' }, ...kids);
const cardSection = (title, sub, ...body) => card(h('div', { class: 'card-head' }, h('div', {}, h('h3', {}, title), sub && h('p', { class: 'hint' }, sub))), h('div', { class: 'card-body stack' }, ...body));
const pageHead = (title, sub, ...actions) => h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, title), sub && h('p', { class: 'muted' }, sub)), actions.length ? h('div', { class: 'row' }, ...actions) : null);
const emptyState = (ic, title, text, action) => card(h('div', { class: 'empty' }, h('div', { class: 'ico' }, icon(ic, 'lg')), h('h3', {}, title), h('p', { class: 'muted' }, text), action));
const skeletons = (n = 3) => h('div', { class: 'stack' }, Array.from({ length: n }, () => h('div', { class: 'skeleton' })));
const badge = (text, kind = '', ic) => h('span', { class: 'badge ' + kind }, ic && icon(ic, 'sm'), text);

/* ================= session & theme ================= */
function logout() {
  localStorage.removeItem('token'); state.token = null; state.me = null; state.es && state.es.close();
  location.hash = '#/login'; render();
}
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next; localStorage.setItem('theme', next); chrome();
}
function connectStream() {
  state.es && state.es.close();
  state.es = new EventSource('/api/notifications/stream?token=' + encodeURIComponent(state.token));
  state.es.addEventListener('notification', (e) => {
    const n = JSON.parse(e.data); state.unread++; chrome();
    toast(`${n.title}. ${n.message}`, n.type === 'emergency' ? 'err' : 'ok');
    if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(n.title, { body: n.message });
    if (['#/alerts', '#/home'].includes(location.hash)) render();
  });
}
async function boot() {
  if (state.token) {
    try { state.me = (await api('/auth/me')).user; state.unread = (await api('/notifications')).unread; connectStream(); }
    catch { state.token = null; }
  }
  if (!location.hash) location.hash = state.me ? '#/home' : '#/login';
  render();
}

/* ================= app shell ================= */
const NAV = [
  ['Donate', [['home', 'Home', 'home'], ['feed', 'Requests', 'list'], ['new', 'Ask for blood', 'plus'], ['mine', 'My requests', 'heart']]],
  ['Account', [['alerts', 'Alerts', 'bell'], ['profile', 'Profile', 'user']]]
];
function chrome() {
  document.body.classList.toggle('guest', !state.me);
  if (!state.me) return;
  const cur = location.hash.slice(2) || 'home';
  const link = ([id, label, ic]) => h('a', { href: '#/' + id, 'aria-current': cur === id ? 'page' : null }, icon(ic), label,
    id === 'alerts' && state.unread ? h('span', { class: 'count' }, state.unread) : null);
  const groups = [...NAV, ...(state.me.role === 'admin' ? [['Manage', [['admin', 'Admin', 'shield']]]] : [])];
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#side').replaceChildren(
    h('a', { class: 'brand', href: '#/home' }, icon('drop'), 'Lifeline'),
    h('nav', { class: 'nav stack', 'aria-label': 'Sections' }, groups.map(([t, items]) => h('div', { class: 'nav-group' }, h('p', { class: 'nav-title' }, t), items.map(link)))),
    h('div', { class: 'side-foot' },
      h('div', { class: 'me' }, avatar(state.me), h('div', { style: 'min-width:0' }, h('b', {}, state.me.name), h('span', {}, `${state.me.bloodGroup} · ${state.me.city}`))),
      h('div', { class: 'row' },
        h('button', { class: 'icon-btn', 'aria-label': 'Switch to ' + (dark ? 'light' : 'dark') + ' theme', onclick: toggleTheme }, icon(dark ? 'sun' : 'moon')),
        h('button', { class: 'icon-btn', 'aria-label': 'Log out', onclick: logout }, icon('logout')))));
  $('#top').replaceChildren(
    h('a', { class: 'brand', href: '#/home' }, icon('drop'), 'Lifeline'),
    h('button', { class: 'icon-btn', 'aria-label': 'Switch theme', onclick: toggleTheme }, icon(dark ? 'sun' : 'moon')),
    h('button', { class: 'icon-btn', 'aria-label': `Alerts, ${state.unread} unread`, onclick: () => (location.hash = '#/alerts') }, icon('bell'), state.unread ? h('span', { class: 'count' }, state.unread) : null));
  const tab = (id, label, ic, cls) => h('a', { href: '#/' + id, class: cls, 'aria-label': label, 'aria-current': cur === id ? 'page' : null }, icon(ic), cls ? null : label);
  $('#tabbar').replaceChildren(tab('home', 'Home', 'home'), tab('feed', 'Requests', 'list'), tab('new', 'Ask for blood', 'plus', 'fab'), tab('alerts', 'Alerts', 'bell'), tab('profile', 'Profile', 'user'));
}
const routes = { home: homeView, feed: feedView, new: newView, mine: mineView, alerts: alertsView, profile: profileView, admin: adminView };
let renderId = 0;
async function render() {
  chrome();
  const main = $('#main'), id = ++renderId;
  if (!state.me) { main.replaceChildren(authView()); return; }
  const name = location.hash.slice(2) || 'home';
  if (name === 'admin' && state.me.role !== 'admin') { location.hash = '#/home'; return; }
  main.replaceChildren(skeletons());
  let out;
  try { out = await (routes[name] || homeView)(); } catch (e) { out = h('div', { class: 'alert danger' }, icon('alert'), e.message); }
  if (id === renderId) { main.replaceChildren(out); window.scrollTo(0, 0); }
}
window.addEventListener('hashchange', render);

/* ================= auth ================= */
function authView() {
  let mode = 'login';
  const body = h('div', { class: 'stack' });
  const done = (data) => { state.token = data.token; localStorage.setItem('token', data.token); state.me = data.user; state.unread = 0; connectStream(); location.hash = '#/home'; render(); };
  const loginForm = () => h('form', { class: 'stack', onsubmit: guard(async (e) => done(await api('/auth/login', { method: 'POST', json: Object.fromEntries(new FormData(e.target)) }))) },
    field('Email', input('email', { type: 'email', required: true, autocomplete: 'email' })),
    field('Password', input('password', { type: 'password', required: true, autocomplete: 'current-password' })),
    h('button', { class: 'btn block lg' }, 'Log in'));
  const registerForm = () => h('form', { class: 'stack', onsubmit: guard(async (e) => done(await api('/auth/register', { method: 'POST', form: new FormData(e.target) }))) },
    field('Full name', input('name', { required: true, autocomplete: 'name' })),
    h('div', { class: 'grid' }, field('Email', input('email', { type: 'email', required: true })), field('Phone', input('phone', { type: 'tel', required: true }))),
    groupPicker('bloodGroup'),
    field('City', input('city', { required: true }), 'Alerts go to donors in the same city.'),
    field('Password', input('password', { type: 'password', minlength: 8, required: true, autocomplete: 'new-password' }), 'At least 8 characters.'),
    field('Profile photo (optional)', input('avatar', { type: 'file', accept: 'image/jpeg,image/png,image/webp' })),
    h('button', { class: 'btn block lg' }, 'Create account'));
  const draw = () => body.replaceChildren(
    h('div', { class: 'tabs', role: 'tablist' }, ['login', 'register'].map((m) => h('button', { role: 'tab', 'aria-selected': String(mode === m), onclick: () => { mode = m; draw(); } }, m === 'login' ? 'Log in' : 'Create account'))),
    mode === 'login' ? loginForm() : registerForm());
  draw();
  const point = (ic, t) => h('div', {}, icon(ic), h('p', {}, t));
  return h('div', { class: 'auth' },
    h('div', { class: 'auth-brand' },
      h('a', { class: 'brand', href: '#/login', style: 'padding:0' }, icon('drop'), 'Lifeline'),
      h('div', { class: 'stack' }, h('h1', {}, 'Someone near you needs blood tonight.'), h('p', { class: 'lead' }, 'Register your blood group once. When a compatible patient in your city needs help, you hear first.')),
      h('div', { class: 'points' }, point('bell', 'Instant alerts for matching blood groups in your city'), point('shield', 'Admin-verified requests, private medical documents'), point('heart', 'One tap to offer help; the family sees your number'))),
    h('div', { class: 'auth-form' }, card(h('div', { class: 'card-body' }, body))));
}

/* ================= requests ================= */
async function openDoc(id) {
  const res = await fetch(`/api/requests/${id}/document`, { headers: { Authorization: 'Bearer ' + state.token } });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Cannot open document.');
  window.open(URL.createObjectURL(await res.blob()), '_blank');
}
function requestCard(r) {
  const admin = state.me.role === 'admin', canManage = r.mine || admin, open = r.status === 'open';
  const run = (label, fn, cls = '', ic) => h('button', { class: 'btn sm ' + cls, onclick: guard(async () => { await fn(); render(); }) }, ic && icon(ic, 'sm'), label);
  const ask = (title, text, label, fn) => async () => { if (await confirmDialog(title, text, label)) await fn(); };
  const urgencyBadge = { critical: badge('Critical', 'critical', 'alert'), urgent: badge('Urgent', 'warning', 'clock'), planned: badge('Planned', 'info') }[r.urgency];
  return h('article', { class: `card req ${r.urgency} ${r.status}` },
    h('div', { class: 'group', 'aria-label': 'Blood group ' + r.bloodGroup }, r.bloodGroup),
    h('div', { class: 'body' },
      h('div', { class: 'row' }, open && urgencyBadge, r.verified && badge('Verified', 'success', 'check'), !open && badge(r.status, r.status === 'fulfilled' ? 'success' : ''), h('span', { class: 'hint', style: 'margin-left:auto' }, ago(r.createdAt))),
      h('h3', {}, `${r.units} unit${r.units > 1 ? 's' : ''} for ${r.patientName}`),
      h('div', { class: 'meta' },
        h('span', {}, icon('pin', 'sm'), `${r.hospital}, ${r.city}`),
        r.neededBy && h('span', {}, icon('clock', 'sm'), 'Needed by ' + fmt(r.neededBy)),
        h('span', {}, icon('users', 'sm'), `${r.responderCount} donor${r.responderCount === 1 ? '' : 's'} offered`)),
      r.note && h('p', { class: 'small' }, r.note),
      r.responders && r.responders.length > 0 && h('div', { class: 'roster' }, h('b', {}, 'Donors who can help'),
        r.responders.map((x) => h('p', {}, `${x.donor.name} (${x.donor.bloodGroup}) · `, h('a', { href: 'tel:' + x.donor.phone }, x.donor.phone)))),
      h('div', { class: 'actions' },
        open && !r.mine && (r.responded ? badge('You offered to donate', 'success', 'check')
          : run('I can donate', async () => toast((await api(`/requests/${r._id}/respond`, { method: 'POST' })).message, 'ok'), '', 'heart')),
        h('a', { class: 'btn sm ghost', href: 'tel:' + r.contactPhone }, icon('phone', 'sm'), r.contactPhone),
        r.hasDocument && h('button', { class: 'btn sm ghost', onclick: guard(() => openDoc(r._id)) }, icon('file', 'sm'), 'Document'),
        open && canManage && run('Mark fulfilled', () => api(`/requests/${r._id}/status`, { method: 'PATCH', json: { status: 'fulfilled' } }), 'success', 'check'),
        open && canManage && run('Cancel', ask('Cancel this request?', 'Donors who offered help will be told it is cancelled.', 'Cancel request', () => api(`/requests/${r._id}/status`, { method: 'PATCH', json: { status: 'cancelled' } })), 'ghost'),
        admin && !r.verified && run('Verify', () => api(`/requests/${r._id}/verify`, { method: 'PATCH' }), 'secondary', 'shield'),
        canManage && run('Delete', ask('Delete this request?', 'This removes it and its document for good.', 'Delete', () => api(`/requests/${r._id}`, { method: 'DELETE' })), 'ghost'))));
}

async function homeView() {
  const m = state.me, now = Date.now();
  const [near, mine] = await Promise.all([api(`/requests?compatible=true&city=${encodeURIComponent(m.city)}`), api('/requests/mine')]);
  const next = m.lastDonation ? new Date(new Date(m.lastDonation).getTime() + 90 * 864e5) : null;
  const waiting = next && next.getTime() > now;
  const status = !m.isAvailable ? ['warning', 'You are paused', 'Alerts are off. Turn availability on in your profile when you can donate.']
    : waiting ? ['warning', 'Resting after your last donation', `You can donate again from ${next.toLocaleDateString([], { dateStyle: 'long' })}.`]
    : ['success', 'You are ready to donate', 'You will be alerted when a compatible patient in your city needs blood.'];
  const myOpen = mine.requests.filter((r) => r.status === 'open');
  const stat = (ic, n, label, href) => h('a', { class: 'card stat', href }, h('span', { class: 'ico' }, icon(ic)), h('div', {}, h('b', {}, n), h('span', { class: 'muted small' }, label)));
  return h('div', { class: 'stack-lg' },
    pageHead(`Hello, ${m.name.split(' ')[0]}`, `${m.bloodGroup} donor in ${m.city}`, h('a', { class: 'btn', href: '#/new' }, icon('plus'), 'Ask for blood')),
    h('div', { class: 'alert ' + status[0] }, icon(status[0] === 'success' ? 'check' : 'clock'), h('div', {}, h('b', {}, status[1]), h('p', { class: 'small' }, status[2]))),
    h('div', { class: 'grid' },
      stat('drop', near.requests.length, 'Open requests you can help', '#/feed'),
      stat('heart', myOpen.length, 'Your open requests', '#/mine'),
      stat('bell', state.unread, 'Unread alerts', '#/alerts')),
    h('div', { class: 'stack' }, h('div', { class: 'row between' }, h('h2', {}, `Needed in ${m.city}`), h('a', { href: '#/feed' }, 'See all requests')),
      near.requests.length ? near.requests.slice(0, 3).map(requestCard)
        : emptyState('check', 'Nobody nearby needs your blood group', 'We will alert you the moment someone does.')));
}

async function feedView() {
  const q = new URLSearchParams(sessionStorage.getItem('filters') || '');
  const set = (k, v) => { v ? q.set(k, v) : q.delete(k); sessionStorage.setItem('filters', q.toString()); render(); };
  const { requests } = await api('/requests?' + q.toString());
  const chip = (g, label) => h('button', { class: `badge ${(q.get('bloodGroup') || '') === g ? 'critical' : ''}`, style: 'border:0;cursor:pointer;font-size:.9rem;padding:.35rem .8rem', 'aria-pressed': String((q.get('bloodGroup') || '') === g), onclick: () => set('bloodGroup', g) }, label);
  return h('div', { class: 'stack-lg' },
    pageHead('Requests', 'Open requests, most urgent first.', h('a', { class: 'btn', href: '#/new' }, icon('plus'), 'Ask for blood')),
    card(h('div', { class: 'card-body stack' },
      h('div', { class: 'row' }, chip('', 'All'), GROUPS.map((g) => chip(g, g))),
      h('div', { class: 'row between' },
        h('div', { style: 'flex:1;min-width:180px' }, input('city', { placeholder: 'Filter by city', value: q.get('city') || '', 'aria-label': 'City', onchange: (e) => set('city', e.target.value.trim()) })),
        h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked: q.get('compatible') === 'true', onchange: (e) => set('compatible', e.target.checked ? 'true' : '') }), h('span', { class: 'track' }), `Only where my ${state.me.bloodGroup} blood can help`)))),
    requests.length ? h('div', { class: 'stack' }, requests.map(requestCard))
      : emptyState('list', 'No open requests match', 'Try a different blood group or clear the city filter.', h('button', { class: 'btn ghost', onclick: () => { sessionStorage.removeItem('filters'); render(); } }, 'Clear filters')));
}

async function newView() {
  const m = state.me;
  const form = h('form', { class: 'stack-lg', onsubmit: guard(async (e) => {
    const out = await api('/requests', { method: 'POST', form: new FormData(e.target) });
    toast(`Request posted. ${out.alerted} compatible donor${out.alerted === 1 ? '' : 's'} alerted.`, 'ok'); location.hash = '#/mine';
  }) },
    cardSection('Who needs blood?', 'Donors see these details.', groupPicker('bloodGroup', null, 'Blood group needed'),
      h('div', { class: 'grid' }, field('Patient name', input('patientName', { required: true })), field('Units needed', input('units', { type: 'number', min: 1, max: 20, value: 1, required: true })))),
    cardSection('How urgent is it?', null, radioCards('urgency', 'Urgency', [['critical', 'Critical', 'Within hours'], ['urgent', 'Urgent', 'Within a day'], ['planned', 'Planned', 'A few days']], 'urgent'),
      field('Needed by (optional)', input('neededBy', { type: 'datetime-local' }))),
    cardSection('Where should donors go?', null,
      h('div', { class: 'grid' }, field('Hospital', input('hospital', { required: true })), field('City', input('city', { value: m.city, required: true }), 'Only donors in this city are alerted.')),
      field('Contact phone', input('contactPhone', { type: 'tel', value: m.phone, required: true })),
      field('Note for donors (optional)', h('textarea', { name: 'note', rows: 3, maxlength: 500 })),
      field('Doctor\'s note or requisition (optional)', input('document', { type: 'file', accept: 'image/jpeg,image/png,image/webp,application/pdf' }), 'JPG, PNG, WebP or PDF, up to 5 MB. Only you, admins and donors who respond can open it.')),
    h('div', { class: 'row' }, h('button', { class: 'btn lg' }, icon('bell'), 'Post request and alert donors'), h('a', { class: 'btn ghost lg', href: '#/feed' }, 'Cancel')));
  return h('div', {}, pageHead('Ask for blood', 'Compatible donors in your city are alerted as soon as you post.'), form);
}

async function mineView() {
  const { requests } = await api('/requests/mine');
  return h('div', { class: 'stack-lg' }, pageHead('My requests', 'Track who has offered to help.', h('a', { class: 'btn', href: '#/new' }, icon('plus'), 'New request')),
    requests.length ? h('div', { class: 'stack' }, requests.map(requestCard))
      : emptyState('heart', 'You have not asked for blood', 'If someone you know needs blood, post a request and we will alert donors.', h('a', { class: 'btn', href: '#/new' }, 'Ask for blood')));
}

/* ================= alerts ================= */
async function alertsView() {
  const { notifications, unread } = await api('/notifications');
  state.unread = unread; chrome();
  const canPush = 'Notification' in window && Notification.permission === 'default';
  const ic = { emergency: 'drop', response: 'heart', status: 'clock', system: 'bell' };
  return h('div', { class: 'stack-lg' },
    pageHead('Alerts', unread ? `${unread} unread` : 'You are all caught up.',
      canPush && h('button', { class: 'btn ghost', onclick: () => Notification.requestPermission().then(render) }, 'Enable device alerts'),
      unread > 0 && h('button', { class: 'btn secondary', onclick: guard(async () => { await api('/notifications/read-all', { method: 'PATCH' }); render(); }) }, icon('check'), 'Mark all as read')),
    notifications.length ? h('div', { class: 'stack' }, notifications.map((n) => h('div', { class: `card item ${n.type} ${n.read ? '' : 'unread'}` },
      h('span', { class: 'ico' }, icon(ic[n.type] || 'bell')),
      h('div', { style: 'flex:1;min-width:0' }, h('b', {}, n.title), h('p', { class: 'small' }, n.message), h('p', { class: 'hint' }, ago(n.createdAt))),
      h('div', { class: 'stack' },
        n.type === 'emergency' && h('a', { class: 'btn sm', href: '#/feed' }, 'View'),
        !n.read && h('button', { class: 'btn sm ghost', onclick: guard(async () => { await api(`/notifications/${n._id}/read`, { method: 'PATCH' }); render(); }) }, 'Mark read')))))
      : emptyState('bell', 'No alerts yet', 'You will be notified when a compatible patient in your city needs blood.'));
}

/* ================= profile ================= */
async function profileView() {
  const u = state.me;
  const form = h('form', { class: 'stack-lg', onsubmit: guard(async (e) => {
    const fd = new FormData(e.target); fd.set('isAvailable', e.target.isAvailable.checked);
    state.me = (await api('/auth/me', { method: 'PUT', form: fd })).user; toast('Profile saved.', 'ok'); render();
  }) },
    card(h('div', { class: 'card-body row' }, avatar(u, 'lg'), h('div', {}, h('h3', {}, u.name), h('p', { class: 'muted' }, u.email), h('div', { class: 'row', style: 'margin-top:.4rem' }, badge(u.bloodGroup, 'critical', 'drop'), u.role === 'admin' && badge('Admin', 'info', 'shield'))))),
    cardSection('Donor status', 'Controls whether you receive emergency alerts.',
      switchEl('isAvailable', 'I am available to donate and want emergency alerts', u.isAvailable),
      field('Last donation date', input('lastDonation', { type: 'date', value: u.lastDonation ? u.lastDonation.slice(0, 10) : '' }), 'You are skipped for alerts for 90 days after a donation.')),
    cardSection('Personal details', null, groupPicker('bloodGroup', u.bloodGroup),
      h('div', { class: 'grid' }, field('Name', input('name', { value: u.name, required: true })), field('Phone', input('phone', { value: u.phone, required: true })), field('City', input('city', { value: u.city, required: true }))),
      field('New profile photo', input('avatar', { type: 'file', accept: 'image/jpeg,image/png,image/webp' }))),
    h('div', {}, h('button', { class: 'btn lg' }, 'Save changes')));
  return h('div', {}, pageHead('Profile'), form);
}

/* ================= admin ================= */
async function adminView() {
  const [stats, { users }] = await Promise.all([api('/admin/stats'), api('/admin/users')]);
  const stat = (ic, n, l) => h('div', { class: 'card stat' }, h('span', { class: 'ico' }, icon(ic)), h('div', {}, h('b', {}, n), h('span', { class: 'muted small' }, l)));
  return h('div', { class: 'stack-lg' }, pageHead('Admin', 'Platform overview and moderation.'),
    h('div', { class: 'grid' }, stat('users', stats.users, 'Users'), stat('heart', stats.donors, 'Available donors'), stat('drop', stats.open, 'Open requests'), stat('shield', stats.unverified, 'Awaiting verification'), stat('check', stats.fulfilled, 'Fulfilled')),
    h('form', { onsubmit: guard(async (e) => { toast((await api('/admin/broadcast', { method: 'POST', json: Object.fromEntries(new FormData(e.target)) })).message, 'ok'); e.target.reset(); }) },
      cardSection('Broadcast to everyone', 'Appears in every user\'s alerts.', field('Title', input('title', { required: true })), field('Message', h('textarea', { name: 'message', rows: 2, required: true })), h('div', {}, h('button', { class: 'btn secondary' }, 'Send to everyone')))),
    card(h('div', { class: 'card-head' }, h('h3', {}, 'Users')), h('div', { class: 'scroll' }, h('table', {},
      h('thead', {}, h('tr', {}, ['Name', 'Email', 'Group', 'City', 'Role', ''].map((t) => h('th', {}, t)))),
      h('tbody', {}, users.map((x) => h('tr', {}, h('td', {}, x.name), h('td', {}, x.email), h('td', {}, badge(x.bloodGroup)), h('td', {}, x.city), h('td', {}, badge(x.role, x.role === 'admin' ? 'info' : '')),
        h('td', {}, x._id !== state.me._id && h('button', { class: 'btn sm ghost', onclick: guard(async () => { if (await confirmDialog('Remove ' + x.name + '?', 'Their account and alerts will be deleted.', 'Remove')) { await api('/admin/users/' + x._id, { method: 'DELETE' }); render(); } }) }, 'Remove')))))))));
}

boot();
