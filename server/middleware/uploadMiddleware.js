const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './public/uploads/');
  },
  filename: function (req, file, cb) {
    cb(null, 'file-' + Date.now() + path.extname(file.originalname));
  }
});

function checkFileType(file, cb) {
  const allowedMimeTypes = [
    'image/jpeg', 
    'image/jpg',
    'image/png', 
    'image/gif', 
    'image/webp',
    'application/pdf', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];

  if (allowedMimeTypes.includes(file.mimetype)) {
    return cb(null, true);
  } else {
    cb(new Error('Strict Security: Only JPG, JPEG, PNG, GIF, WEBP, PDF, and DOCX files are allowed. EXEs and scripts are blocked.'));
  }
}

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // Strict 10MB Limit
  fileFilter: function (req, file, cb) {
    checkFileType(file, cb);
  }
});

module.exports = upload;
