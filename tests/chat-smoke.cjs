const assert = require('node:assert/strict');
(async()=>{
 const base='http://127.0.0.1:'+(process.env.PORT || '3000');
 const post=body=>fetch(base+'/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:typeof body==='string'?body:JSON.stringify(body)});
 const page=await fetch(base);
 assert.equal(page.status,200);
 assert.ok((await page.text()).includes("Local analysis"), "Start the test server without ANTHROPIC_API_KEY");
 const valid=await post({messages:[{role:'user',content:'Summarize my data'}],fileName:'sample.csv',fileContent:'month,revenue\nJan,100'});
 assert.equal(valid.status,503);
 assert.match((await valid.json()).error,/API key/);
 assert.equal((await post({messages:[{role:'assistant',content:'no question'}]})).status,400);
 assert.equal((await post({messages:[{role:'user',content:'  '}]})).status,400);
 assert.equal((await fetch(base+'/api/chat',{method:'POST',body:'{}'})).status,415);
 assert.equal((await fetch(base+'/api/analyze',{method:'PUT',headers:{'content-type':'application/json'},body:'{}'})).status,400);
 for(const body of ['{',null,{}, {messages:[]},{messages:[{role:'system',content:'invalid'}]},{messages:[{role:'user',content:17}]},{messages:[{role:'user',content:'hello'}],fileContent:42}]){
  const res=await post(body);
  assert.equal(res.status,400,'Invalid input: '+JSON.stringify(body));
 }
 const sendFile=async(route,blob,name)=>{
  const fd=new FormData();
  if(blob) fd.append('file',blob,name);
  return fetch(base+route,{method:'POST',body:fd});
 };
 assert.equal((await sendFile('/api/upload',null)).status,400);
 const chunked = new ReadableStream({
  start(controller) {
   const block = new Uint8Array(1024 * 1024);
   for(let i=0;i<11;i++) controller.enqueue(block);
   controller.close();
  }
 });
 const oversized = await fetch(base+'/api/upload',{
  method:'POST',headers:{'content-type':'multipart/form-data; boundary=test'},
  body:chunked,duplex:'half'
 });
 assert.equal(oversized.status,413);
 assert.equal((await sendFile('/api/upload',new Blob(['x']),'bad.txt')).status,400);
 const csv=await sendFile('/api/upload',new Blob(['month,revenue\nJan,100']),'sample.csv');
 assert.equal(csv.status,200);
 assert.equal((await csv.json()).fileType,'csv');
 const put=await fetch(base+'/api/analyze',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({fileName:'sample.csv',fileContent:'month,revenue\nJan,100'})});
 assert.equal(put.status,503);
 // Generate a minimal valid text PDF with byte offsets and an xref table.
 const stream='BT /F1 12 Tf 72 720 Td (Revenue 100) Tj ET';
 const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'];
 let pdf='%PDF-1.4\n';const offsets=[0];
 for(let i=0;i<objs.length;i++){offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+objs[i]+'\nendobj\n'}
 const xref=Buffer.byteLength(pdf);
 pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 for(const route of ['/api/analyze','/api/upload']){
  const bad=await sendFile(route,new Blob(['not a PDF']),'invalid.pdf');
  assert.equal(bad.status,422);
  assert.deepEqual(await bad.json(),{error:'Cannot extract text from this PDF'});
  assert.equal((await sendFile(route,new Blob([new Uint8Array(10*1024*1024+1)]),'large.pdf')).status,413);
  const res=await sendFile(route,new Blob([pdf],{type:'application/pdf'}),'sample.pdf');
  const data=await res.json();
  assert.equal(res.status,200,JSON.stringify(data));
  assert.match(data.text,/Revenue 100/);
 }
 console.log('PASS: CSV upload, PDF parsing, summary validation');
 console.log('PASS: production server without credentials, missing-key handling and malformed request checks');
})().catch(e=>{console.error(e);process.exitCode=1});
