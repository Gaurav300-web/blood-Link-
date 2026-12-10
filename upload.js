const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const makeStorage = (dir) => multer.diskStorage({
  destination: path.join(__dirname, '..', dir),
  filename: (req, file, cb) =>
    cb(null, crypto.randomBytes(16).toString('hex') + path.extname(file.originalname).toLowerCase())
});

// Profile photos: images only, 2 MB, publicly served
const avatar = multer({
  storage: makeStorage('uploads/avatars'),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /^image\/(jpeg|png|webp)$/.test(file.mimetype) ? cb(null, true) : cb(new Error('Photo must be a JPG, PNG or WebP image.'))
});

// Doctor's note / hospital requisition: image or PDF, 5 MB, private (served only through an authorised route)
const document = multer({
  storage: makeStorage('private_uploads'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.mimetype) ? cb(null, true) : cb(new Error('Document must be a JPG, PNG, WebP or PDF file.'))
});

module.exports = { avatar, document };
