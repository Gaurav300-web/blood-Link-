const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { avatar } = require('../middleware/upload');
const { GROUPS } = require('../utils/blood');

const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const removeFile = (name) => name && fs.unlink(path.join(__dirname, '..', 'uploads/avatars', name), () => {});
const publicUser = (u) => ({
  _id: u._id, name: u.name, email: u.email, phone: u.phone, bloodGroup: u.bloodGroup,
  city: u.city, role: u.role, isAvailable: u.isAvailable, lastDonation: u.lastDonation,
  avatar: u.avatar ? '/uploads/avatars/' + u.avatar : ''
});

router.post('/register', avatar.single('avatar'), async (req, res) => {
  const { name, email, password, phone, bloodGroup, city } = req.body;
  const fail = (code, message) => { removeFile(req.file?.filename); return res.status(code).json({ message }); };
  if (!name || !email || !password || !phone || !bloodGroup || !city) return fail(400, 'Fill in every field.');
  if (!GROUPS.includes(bloodGroup)) return fail(400, 'Choose a valid blood group.');
  if (password.length < 8) return fail(400, 'Password must be at least 8 characters.');
  if (await User.findOne({ email: email.toLowerCase() })) return fail(409, 'An account with this email already exists.');

  const user = await User.create({
    name, email, phone, bloodGroup, city,
    password: await bcrypt.hash(password, 12),
    role: 'user',                                  // admins are never self-assigned
    avatar: req.file?.filename || ''
  });
  res.status(201).json({ token: sign(user), user: publicUser(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email || '').toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(String(password || ''), user.password)))
    return res.status(401).json({ message: 'Email or password is incorrect.' });
  res.json({ token: sign(user), user: publicUser(user) });
});

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

router.put('/me', protect, avatar.single('avatar'), async (req, res) => {
  const u = req.user;
  const { name, phone, city, bloodGroup, isAvailable, lastDonation } = req.body;
  if (bloodGroup && !GROUPS.includes(bloodGroup)) { removeFile(req.file?.filename); return res.status(400).json({ message: 'Choose a valid blood group.' }); }
  if (name) u.name = name;
  if (phone) u.phone = phone;
  if (city) u.city = city;
  if (bloodGroup) u.bloodGroup = bloodGroup;
  if (isAvailable !== undefined) u.isAvailable = isAvailable === 'true' || isAvailable === true;
  if (lastDonation !== undefined) u.lastDonation = lastDonation ? new Date(lastDonation) : null;
  if (req.file) { removeFile(u.avatar); u.avatar = req.file.filename; }
  await u.save();
  res.json({ user: publicUser(u) });
});

module.exports = router;
