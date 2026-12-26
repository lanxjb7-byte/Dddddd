function createEvent(req) {
  const headers = req.headers || {};
  const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
  return { httpMethod: req.method || "GET", headers, body };
}

const handler = require("../netlify/functions/deployment").handler;

module.exports = async function deploymentHandler(req, res) {
  try {
    const result = await handler(createEvent(req));
    for (const [name, value] of Object.entries(result.headers || {})) {
      if (value !== undefined && value !== null) res.setHeader(name, value);
    }
    res.status(result.statusCode || 200);
    if (result.statusCode === 204 || !result.body) return res.end();
    return res.send(result.body);
  } catch (error) {
    console.error("Deployment Vercel adapter error:", error);
    return res.status(500).json({ error: "Terjadi kesalahan pada API deployment." });
  }
};
