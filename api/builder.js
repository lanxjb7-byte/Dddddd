function createEvent(req) {
  const headers = req.headers || {};
  const body = typeof req.body === "string"
    ? req.body
    : JSON.stringify(req.body || {});
  return {
    httpMethod: req.method || "GET",
    headers,
    body
  };
}

function sendResult(res, result) {
  const headers = result.headers || {};
  for (const [name, value] of Object.entries(headers)) {
    if (value !== undefined && value !== null) res.setHeader(name, value);
  }
  res.status(result.statusCode || 200);
  if (result.statusCode === 204 || !result.body) return res.end();
  return res.send(result.body);
}

const handler = require("../netlify/functions/builder").handler;

module.exports = async function vercelHandler(req, res) {
  try {
    const result = await handler(createEvent(req));
    return sendResult(res, result);
  } catch (error) {
    console.error("builder Vercel adapter error:", error);
    return res.status(500).json({ error: "Terjadi kesalahan pada API builder." });
  }
};
