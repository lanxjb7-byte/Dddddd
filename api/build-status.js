function createEvent(req) {
  const url = new URL(req.url, "https://codexacademy.my.id");
  return { httpMethod: req.method || "GET", headers: req.headers || {}, queryStringParameters: Object.fromEntries(url.searchParams.entries()) };
}
function sendResult(res, result) {
  for (const [name, value] of Object.entries(result.headers || {})) if (value != null) res.setHeader(name, value);
  res.status(result.statusCode || 200);
  return res.send(result.body || "");
}
const handler = require("../netlify/functions/build-status").handler;
module.exports = async function(req, res) {
  try { return sendResult(res, await handler(createEvent(req))); }
  catch (error) { console.error("build-status adapter:", error); return res.status(500).json({error:"Status build gagal dimuat."}); }
};
