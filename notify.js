const Notification = require('../models/Notification');

// userId -> open Server-Sent-Events connections (one user can have several tabs)
const clients = new Map();

function addClient(uid, res) {
  if (!clients.has(uid)) clients.set(uid, new Set());
  clients.get(uid).add(res);
}
function removeClient(uid, res) {
  const set = clients.get(uid);
  if (!set) return;
  set.delete(res);
  if (!set.size) clients.delete(uid);
}

// Saves a notification for each user and pushes it live to anyone online.
async function notify(userIds, { type, title, message, request }) {
  if (!userIds.length) return;
  const docs = await Notification.insertMany(
    userIds.map((user) => ({ user, type, title, message, request }))
  );
  for (const d of docs) {
    const set = clients.get(String(d.user));
    if (set) set.forEach((res) => res.write(`event: notification\ndata: ${JSON.stringify(d)}\n\n`));
  }
}

module.exports = { addClient, removeClient, notify };
