const Log = require('../models/Log');

// Fire-and-forget audit log writer. Failures here should never break the main request.
const writeLog = async ({ userId = null, action, description = '', req = null }) => {
  try {
    const ipAddress = req ? (req.headers['x-forwarded-for'] || req.socket.remoteAddress) : '';
    await Log.create({ user: userId, action, description, ipAddress });
  } catch (err) {
    console.error('Failed to write audit log:', err.message);
  }
};

module.exports = writeLog;
