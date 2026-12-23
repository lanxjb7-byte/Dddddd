const handler=require("../netlify/functions/deployment").handler;
module.exports=async function(req,res){const event={httpMethod:req.method,headers:req.headers,body:typeof req.body==="string"?req.body:JSON.stringify(req.body||{})};const out=await handler(event);for(const [k,v] of Object.entries(out.headers||{}))res.setHeader(k,v);res.status(out.statusCode||200);res.send(out.body||"");};
