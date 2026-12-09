import http from "node:http";
http.createServer((req,res)=>{
 const auth=req.headers.authorization;
 const headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Authorization, Content-Type","Access-Control-Allow-Methods":"GET, OPTIONS"};
 if(req.method==="OPTIONS"){res.writeHead(204,headers);return res.end();}
 if(req.url!=="/api/v1/auth/me"){res.writeHead(404,headers);return res.end("{}");}
 const role=auth==="Bearer crypto-ci-active"?"user":auth==="Bearer crypto-ci-admin"?"admin":null;
 if(!role&&auth!=="Bearer crypto-ci-paused"){res.writeHead(401,headers);return res.end("{}");}
 res.writeHead(200,headers);res.end(JSON.stringify({id:"fixture-crypto-user",email:"fixture@example.test",role:role??"user",status:role?"active":"paused"}));
}).listen(3102,"127.0.0.1");
