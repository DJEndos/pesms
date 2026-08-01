const multer = require('multer');

// Catches errors thrown anywhere in the request pipeline and returns a consistent JSON shape
const errorHandler = (err, req, res, next) => {
  console.error(err);

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ success: false, message: 'File is too large. Maximum size is 50MB.' });
    }
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err.message && err.message.includes('Unsupported file type')) {
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({ success: false, message: messages.join(', ') });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(409).json({ success: false, message: `That ${field} is already registered.` });
  }

  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Something went wrong on the server.',
  });
};

module.exports = errorHandler;
