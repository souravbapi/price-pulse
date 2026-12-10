let handler = null;

module.exports = (req, res) => {
  try {
    if (!handler) {
      handler = require('../server');
    }
    return handler(req, res);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: err.message, stack: err.stack }));
  }
};
