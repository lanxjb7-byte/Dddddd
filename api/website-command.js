function createEvent(req) {
  const headers = req.headers || {};
  const body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  return { httpMethod: req.method || 'GET', headers, body };
}

function sendResult(res, result) {
  for (const [name, value] of Object.entries(result.headers || {})) {
    if (value !== undefined && value !== null) res.setHeader(name, value);
  }
  res.status(result.statusCode || 200);
  if (result.statusCode === 204 || !result.body) return res.end();
  return res.send(result.body);
}

const handler = require('../netlify/functions/website-command').handler;

module.exports = async function websiteCommandHandler(req, res) {
  try {
    return sendResult(res, await handler(createEvent(req)));
  } catch (error) {
    console.error('website-command Vercel adapter error:', error);
    return res.status(500).json({ error: 'Terjadi kesalahan pada website command API.' });
  }
};
