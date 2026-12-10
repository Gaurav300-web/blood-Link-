const router = require('express').Router();
const fs = require('fs');
const path = require('path');
const BloodRequest = require('../models/BloodRequest');
const User = require('../models/User');
const { protect, requireRole } = require('../middleware/auth');
const { document } = require('../middleware/upload');
const { notify } = require('../utils/notify');
const { GROUPS, DONORS_FOR, isEligible, eligibleSince } = require('../utils/blood');

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cityRegex = (c) => new RegExp('^' + esc(c.trim()) + '$', 'i');
const isAdmin = (u) => u.role === 'admin';

// Shape a request for a specific viewer. Only the owner and admins see who responded.
function view(r, user) {
  const o = r.toObject();
  const owner = String(o.requester._id || o.requester) === String(user._id);
  o.mine = owner;
  o.hasDocument = !!o.document;
  o.responderCount = o.responders.length;
  o.responders = o.responders.filter((x) => x.donor);   // donors whose accounts were deleted
  o.responderCount = o.responders.length;
  o.responded = o.responders.some((x) => String(x.donor._id || x.donor) === String(user._id));
  if (!owner && !isAdmin(user)) delete o.responders;
  delete o.document;
  return o;
}
const populate = (q) => q.populate('requester', 'name').populate('responders.donor', 'name phone bloodGroup');

// Create an emergency request and alert every compatible, eligible donor in the same city
router.post('/', protect, document.single('document'), async (req, res) => {
  const b = req.body;
  const dropFile = () => req.file && fs.unlink(req.file.path, () => {});
  if (!b.patientName || !b.bloodGroup || !b.units || !b.hospital || !b.city || !b.contactPhone) {
    dropFile(); return res.status(400).json({ message: 'Fill in patient, blood group, units, hospital, city and phone.' });
  }
  if (!GROUPS.includes(b.bloodGroup)) { dropFile(); return res.status(400).json({ message: 'Choose a valid blood group.' }); }

  const reqDoc = await BloodRequest.create({
    requester: req.user._id,
    patientName: b.patientName, bloodGroup: b.bloodGroup, units: Number(b.units),
    hospital: b.hospital, city: b.city, contactPhone: b.contactPhone,
    urgency: ['critical', 'urgent', 'planned'].includes(b.urgency) ? b.urgency : 'urgent',
    neededBy: b.neededBy || undefined, note: b.note,
    document: req.file?.filename || ''
  });

  const donors = await User.find({
    _id: { $ne: req.user._id },
    bloodGroup: { $in: DONORS_FOR[b.bloodGroup] },
    city: cityRegex(b.city),
    isAvailable: true,
    $or: [{ lastDonation: null }, { lastDonation: { $lte: eligibleSince() } }]
  }).select('_id');

  await notify(donors.map((d) => d._id), {
    type: 'emergency',
    title: `${b.urgency === 'critical' ? 'CRITICAL: ' : ''}${b.bloodGroup} blood needed in ${b.city}`,
    message: `${b.units} unit(s) for ${b.patientName} at ${b.hospital}. You are a compatible donor.`,
    request: reqDoc._id
  });
  res.status(201).json({ request: view(await populate(BloodRequest.findById(reqDoc._id)), req.user), alerted: donors.length });
});

// Browse requests. Defaults to open ones, most urgent first.
router.get('/', protect, async (req, res) => {
  const { bloodGroup, city, status = 'open', compatible } = req.query;
  const q = { status };
  if (bloodGroup && GROUPS.includes(bloodGroup)) q.bloodGroup = bloodGroup;
  if (city) q.city = cityRegex(city);
  if (compatible === 'true') q.bloodGroup = { $in: GROUPS.filter((g) => DONORS_FOR[g].includes(req.user.bloodGroup)) };
  const list = await populate(BloodRequest.find(q).sort({ createdAt: -1 }).limit(100));
  const rank = { critical: 0, urgent: 1, planned: 2 };
  list.sort((a, b) => rank[a.urgency] - rank[b.urgency]);
  res.json({ requests: list.map((r) => view(r, req.user)) });
});

router.get('/mine', protect, async (req, res) => {
  const list = await populate(BloodRequest.find({ requester: req.user._id }).sort({ createdAt: -1 }));
  res.json({ requests: list.map((r) => view(r, req.user)) });
});

// Private document: owner, admins and donors who responded
router.get('/:id/document', protect, async (req, res) => {
  const r = await BloodRequest.findById(req.params.id);
  if (!r || !r.document) return res.status(404).json({ message: 'No document attached.' });
  const allowed = isAdmin(req.user) || String(r.requester) === String(req.user._id) ||
    r.responders.some((x) => String(x.donor) === String(req.user._id));
  if (!allowed) return res.status(403).json({ message: 'Respond to this request to view its document.' });
  res.sendFile(path.join(__dirname, '..', 'private_uploads', r.document));
});

// A donor offers to help
router.post('/:id/respond', protect, async (req, res) => {
  const r = await BloodRequest.findById(req.params.id);
  if (!r || r.status !== 'open') return res.status(404).json({ message: 'This request is no longer open.' });
  if (String(r.requester) === String(req.user._id)) return res.status(400).json({ message: 'You cannot respond to your own request.' });
  if (!DONORS_FOR[r.bloodGroup].includes(req.user.bloodGroup))
    return res.status(400).json({ message: `Your blood group (${req.user.bloodGroup}) cannot donate to ${r.bloodGroup}.` });
  if (!isEligible(req.user))
    return res.status(400).json({ message: 'You are marked unavailable or donated within the last 90 days.' });
  if (r.responders.some((x) => String(x.donor) === String(req.user._id)))
    return res.status(409).json({ message: 'You have already responded.' });

  r.responders.push({ donor: req.user._id });
  await r.save();
  await notify([r.requester], {
    type: 'response',
    title: `${req.user.name} can donate`,
    message: `${req.user.bloodGroup} donor from ${req.user.city}. Call ${req.user.phone}.`,
    request: r._id
  });
  res.json({ message: 'Thank you. The requester has been told and will contact you.' });
});

// Owner (or admin) closes the request
router.patch('/:id/status', protect, async (req, res) => {
  const { status } = req.body;
  if (!['fulfilled', 'cancelled'].includes(status)) return res.status(400).json({ message: 'Status must be fulfilled or cancelled.' });
  const r = await BloodRequest.findById(req.params.id);
  if (!r) return res.status(404).json({ message: 'Request not found.' });
  if (String(r.requester) !== String(req.user._id) && !isAdmin(req.user)) return res.status(403).json({ message: 'Only the requester can close this request.' });
  r.status = status;
  await r.save();
  await notify(r.responders.map((x) => x.donor), {
    type: 'status',
    title: `Request ${status}`,
    message: `The ${r.bloodGroup} request at ${r.hospital} was marked ${status}. Thank you for responding.`,
    request: r._id
  });
  res.json({ message: `Marked as ${status}.` });
});

// Admin confirms the request is genuine
router.patch('/:id/verify', protect, requireRole('admin'), async (req, res) => {
  const r = await BloodRequest.findByIdAndUpdate(req.params.id, { verified: true }, { new: true });
  if (!r) return res.status(404).json({ message: 'Request not found.' });
  await notify([r.requester], { type: 'system', title: 'Request verified', message: `Your ${r.bloodGroup} request at ${r.hospital} now shows a verified badge.`, request: r._id });
  res.json({ message: 'Request verified.' });
});

router.delete('/:id', protect, async (req, res) => {
  const r = await BloodRequest.findById(req.params.id);
  if (!r) return res.status(404).json({ message: 'Request not found.' });
  if (String(r.requester) !== String(req.user._id) && !isAdmin(req.user)) return res.status(403).json({ message: 'You cannot delete this request.' });
  if (r.document) fs.unlink(path.join(__dirname, '..', 'private_uploads', r.document), () => {});
  await r.deleteOne();
  res.json({ message: 'Request deleted.' });
});

module.exports = router;
