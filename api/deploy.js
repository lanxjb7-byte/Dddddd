
function createEvent(req) {
  const body = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});
  return { httpMethod:req.method||"GET", headers:req.headers||{}, body };
}
function sendResult(res,result){
  for(const [k,v] of Object.entries(result.headers||{})) if(v!=null)res.setHeader(k,v);
  res.status(result.statusCode||200);
  if(result.statusCode===204||!result.body)return res.end();
  return res.send(result.body);
}
const handler=require("../netlify/functions/deploy").handler;
module.exports=async function(req,res){
  try{return sendResult(res,await handler(createEvent(req)));}
  catch(error){console.error("deploy adapter error:",error);return res.status(500).json({error:"Terjadi kesalahan pada deployment API."});}
};
