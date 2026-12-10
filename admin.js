const router = require('express').Router();
const User = require('../models/User');
const BloodRequest = require('../models/BloodRequest');
const Notification = require('../models/Notification');
const { protect, requireRole } = require('../middleware/auth');
const { notify } = require('../utils/notify');

router.use(protect, requireRole('admin'));

router.get('/stats', async (req, res) => {
  const [users, donors, open, fulfilled, unverified] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ isAvailable: true }),
    BloodRequest.countDocuments({ status: 'open' }),
    BloodRequest.countDocuments({ status: 'fulfilled' }),
    BloodRequest.countDocuments({ status: 'open', verified: false })
  ]);
  res.json({ users, donors, open, fulfilled, unverified });
});

router.get('/users', async (req, res) => {
  res.json({ users: await User.find().sort({ createdAt: -1 }).limit(200) });
});

router.delete('/users/:id', async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot delete your own account.' });
  await User.findByIdAndDelete(req.params.id);
  await Notification.deleteMany({ user: req.params.id });
  res.json({ message: 'User removed.' });
});

// Broadcast a message to every user
router.post('/broadcast', async (req, res) => {
  const { title, message } = req.body;
  if (!title || !message) return res.status(400).json({ message: 'Add a title and a message.' });
  const ids = (await User.find().select('_id')).map((u) => u._id);
  await notify(ids, { type: 'system', title, message });
  res.json({ message: `Sent to ${ids.length} users.` });
});

module.exports = router;
