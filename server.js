require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const bcrypt = require('bcryptjs');
const User = require('./models/User');

if (!process.env.JWT_SECRET || !process.env.MONGO_URI) {
  console.error('Missing JWT_SECRET or MONGO_URI. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '100kb' }));

// Public: profile photos and the front end. Prescriptions are NOT here; they are served by an authorised route.
app.use('/uploads/avatars', express.static(path.join(__dirname, 'uploads/avatars')));
// React front end: built by `npm run build` into client/dist. Falls back to the old plain-JS app in public/ if it has not been built.
const clientDist = path.join(__dirname, 'client/dist');
app.use(express.static(require('fs').existsSync(clientDist) ? clientDist : path.join(__dirname, 'public')));

app.use('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, max: 20, message: { message: 'Too many attempts. Try again in 15 minutes.' } }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/requests', require('./routes/requests'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/admin', require('./routes/admin'));

// Central error handler (Express 5 forwards async errors here automatically)
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'That file is too large.' });
  if (err.name === 'MulterError' || /must be a/.test(err.message)) return res.status(400).json({ message: err.message });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id.' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
});
process.on('unhandledRejection', (e) => console.error('Unhandled rejection:', e));

async function seedAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return;
  if (await User.findOne({ email: ADMIN_EMAIL.toLowerCase() })) return;
  await User.create({
    name: 'Administrator', email: ADMIN_EMAIL, password: await bcrypt.hash(ADMIN_PASSWORD, 12),
    phone: '0000000000', bloodGroup: 'O+', city: 'HQ', role: 'admin', isAvailable: false
  });
  console.log('Admin account created:', ADMIN_EMAIL);
}

mongoose.connect(process.env.MONGO_URI).then(async () => {
  await seedAdmin();
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Lifeline running at http://localhost:${port}`));
}).catch((e) => { console.error('MongoDB connection failed:', e.message); process.exit(1); });
