const assert = require('node:assert/strict');
(async()=>{
 const base='http://127.0.0.1:3000';
 const post=body=>fetch(base+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body)});
 assert.equal((await fetch(base)).status,200);
 const valid=await post({messages:[{role:'user',content:'Summarize my data'}],fileName:'sample.csv',fileContent:'month,revenue\nJan,100'});
 assert.equal(valid.status,503);
 assert.match((await valid.json()).error,/API key/);
 for(const body of ['{',null,{}, {messages:[]},{messages:[{role:'system',content:'invalid'}]},{messages:[{role:'user',content:17}]},{messages:[{role:'user',content:'hello'}],fileContent:42}]){
  const res=await post(body);
  assert.equal(res.status,400,'Invalid input: '+JSON.stringify(body));
 }
 console.log('PASS: production server without credentials, missing-key handling and malformed request checks');
})().catch(e=>{console.error(e);process.exitCode=1});
