import {application} from '../server/main.js';
import {mkdtempSync,rmSync,readFileSync,readdirSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {Script} from 'node:vm';
const data=mkdtempSync(resolve('.test-')), secret=randomUUID();
const auth={Authorization:'Basic '+Buffer.from('admin:'+secret).toString('base64')};
let app,base;
async function start(){
 app=application({data,secret});
 app.listen(0,'127.0.0.1');
 await once(app,'listening');
 base='http://127.0.0.1:'+app.address().port;
}
const call=(path,headers={},method='GET',body)=>fetch(base+path,{method,headers:{origin:base,...headers},body});
const stop=()=>new Promise(resolve=>app.close(resolve));
const json={'content-type':'application/json'};
try {
 await start();
 const html=await (await call('/')).text();
 assert(html.includes('data-photo="1"'));
 for(const m of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Script(m[1]);
 for(const m of html.matchAll(/(?:src|href)="([^"]+)"/g)){
  if(m[1].startsWith('#'))assert(html.includes('id="'+m[1].slice(1)+'"'),m[1]);
  else if(!m[1].includes(':'))assert(readdirSync('public').includes(m[1]),m[1]);
 }
 assert(!html.includes('Shop student prints'));
 assert(html.includes('Discover their work')&&html.includes('homepage.jpeg'));
 for(const f of readdirSync('public')){
  if(f==='index.html'){assert.equal(await (await call('/index.html')).text(),html);continue}
  const res=await call('/'+f);
  assert.equal(res.status,200,f);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()),readFileSync('public/'+f));
 }
 const video=await call('/german-class.mp4',{Range:'bytes=0-31'});
 assert.equal(video.status,206);assert.equal((await video.arrayBuffer()).byteLength,32);
 assert.equal((await call('/admin')).status,401);
 assert.equal((await call('/admin/gallery',auth)).status,200);
 assert.equal((await call('/data/jvanah.sqlite')).status,404);
 assert.equal((await call('/server/main.js')).status,404);
 assert(!html.includes('subject=JVANAH%20newsletter'));
 const endpoint='/api/newsletter',exportPath='/admin/newsletter.csv';
 const submit=(name,email,extra={})=>call(endpoint,{...json,...extra},'POST',JSON.stringify({name,email}));
 assert.equal((await call(endpoint)).status,405);
 assert.equal((await submit('Test','no@domain')).status,400);
 assert.equal((await submit('  ','test@example.org')).status,400);
 assert.equal((await submit('Test','test@example.org',{origin:'https://example.org'})).status,403);
 assert.equal((await call(exportPath)).status,401);
 let handler,reset=false,offline=true;
 const button={},status={},form={
  querySelector:(key)=>key==='button'?button:{value:key==='#newsletter-name'?'=Test, "نام" <b>':'Abc@example.org'},
  addEventListener:(type,fn)=>{handler=fn},reportValidity:()=>true,reset:()=>{reset=true}
 };
 const script=html.slice(html.indexOf('const signup='),html.indexOf('})();</script>',html.indexOf('const signup=')));
 const receipts=[];
 new Script(script).runInNewContext({window:{jvReceipt:type=>receipts.push(type)},document:{querySelector:()=>form,getElementById:()=>status,documentElement:{lang:'en'}},AbortSignal,
  fetch:(path,opts)=>{if(offline)throw Error();return call(path,opts.headers,opts.method,opts.body)}});
 await handler({preventDefault(){}});
 assert(!reset&&!button.disabled&&status.textContent.includes('try again'));
 assert.deepEqual(receipts,[]);
 offline=false;
 await handler({preventDefault(){}});
 assert.deepEqual(receipts,['newsletter']);
 assert(reset&&!button.disabled&&status.textContent.includes('Thank you'));
 assert.equal((await submit('Duplicate','ABC@example.org')).status,201);
 await stop();await start();
 const list=await (await call('/admin/?tab=newsletter_subscribers',auth)).text();
 assert(list.includes('abc@example.org')&&list.includes('&lt;b&gt;')&&!list.includes('Duplicate'));
 const csvResponse=await call(exportPath,auth);
 assert.match(csvResponse.headers.get('content-disposition'),/attachment/);
 const exported=await csvResponse.text();
 assert.equal(exported.trim().split('\r\n').length,2);
 assert(exported.includes('"\'=Test, ""نام"" <b>"')&&exported.includes('abc@example.org'));
 const remove=list.match(/action="(\/admin\/unsubscribe\/[^"]+)"/)[1];
 assert.equal((await call(remove,{},'POST')).status,401);
 assert.equal((await call(remove,{...auth,origin:'https://example.org'},'POST')).status,403);
 assert.equal((await call(remove,auth,'POST')).status,200);
 assert(!(await (await call(exportPath,auth)).text()).includes('abc@example.org'));
 console.log('Newsletter submission, retry, duplicate, privacy, restart, CSV and removal checks passed.');
 const update=JSON.stringify({photo:2,options:[{size:'A4',price:300}],revision:0});
 assert.equal((await call('/api/print-options',json,'PUT',update)).status,403);
 assert.equal((await call('/admin/api/print-options',{...auth,...json},'PUT',update)).status,200);
 assert.equal((await call('/admin/api/print-options',{...auth,...json,origin:'https://example.com'},'PUT',update)).status,403);
 const contact={id:randomUUID(),'Full name':'Test',Topic:'Student print request',Email:'buyer@example.com',Message:'Test <message>',photo:2,option:0,revision:1};
 assert.equal((await call('/api/contact',json,'POST',JSON.stringify(contact))).status,201);
 const msg=new FormData();msg.set('id',randomUUID());msg.set('message','سلام');msg.append('files',new Blob(['%PDF-1.4 test']),'test.pdf');
 assert.equal((await call('/api/letters',{},'POST',msg)).status,201);
 await stop();await start();
 const dashboard=await (await call('/admin/?tab=contact_messages',auth)).text();
 assert(dashboard.includes('300 SEK')&&dashboard.includes('&lt;message&gt;'));
 const letters=await (await call('/admin/?tab=student_letters',auth)).text();
 const file=letters.match(/href="(\/admin\/files\/[^"]+)"/)[1];
 assert(letters.includes('سلام'));
 assert.equal((await call(file)).status,401);
 assert.equal(await (await call(file,auth)).text(),'%PDF-1.4 test');
 const prices=await (await call('/api/print-options')).json();
 assert.equal(prices.manage,false);assert.equal(prices.photos[0].options[0].price,300);
 console.log('Site assets, video, navigation, restricted inbox, files, pricing and restart persistence passed.');
}finally{
 if(app?.listening)await stop();
 rmSync(data,{recursive:true,force:true});
}
