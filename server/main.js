import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdirSync,writeFileSync,rmSync,statSync,createReadStream} from 'node:fs';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {timingSafeEqual} from 'node:crypto';
import {Readable} from 'node:stream';
import api from './api.js';
import {csv} from './newsletter.js';
import {inbox} from './inbox.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const web=join(root,'public');
const types={'.html':'text/html; charset=utf-8','.txt':'text/plain; charset=utf-8','.png':'image/png','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.ttf':'font/ttf'};
const assets=new Map(readdirSync(web).filter(name=>types[extname(name)]).map(name=>['/'+name,join(web,name)]));
const upload=/^(student-work|student-letters)\/[a-f0-9-]{36}\.(pdf|jpg|png)$/;
function store(base){
 if(base===web||base.startsWith(web+'/'))throw Error('Choose a private data folder outside public');
 const files=join(base,'uploads');
 for(const dir of ['student-work','student-letters'])mkdirSync(join(files,dir),{recursive:true,mode:0o700});
 const db=new DatabaseSync(join(base,'jvanah.sqlite'));
 db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS migrations (name TEXT PRIMARY KEY)');
 for(const f of readdirSync(join(root,'migrations')).filter(f=>f.endsWith('.sql')).sort()){
  if(db.prepare('SELECT 1 FROM migrations WHERE name=?').get(f))continue;
  db.exec('BEGIN IMMEDIATE');
  try{db.exec(readFileSync(join(root,'migrations',f),'utf8'));db.prepare('INSERT INTO migrations VALUES (?)').run(f);db.exec('COMMIT')}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 function privatePath(key){if(!upload.test(key))throw Error('Invalid upload');return join(files,key)}
 const BUCKET={
  async put(key,data){writeFileSync(privatePath(key),new Uint8Array(data),{mode:0o600,flag:'wx'})},
  async delete(key){rmSync(privatePath(key),{force:true})}
 };
 const DB={prepare(sql){
  const stmt=db.prepare(sql);
  return {all:()=>({results:stmt.all()}),bind:(...args)=>({first:()=>stmt.get(...args),run:()=>({success:true,meta:stmt.run(...args)})})};
 }};
 return {db,DB,BUCKET,privatePath};
}
function serve(req,res,file,privateFile=false){
 let size;
 try{size=statSync(file).size}catch{res.writeHead(404);return res.end()}
 res.setHeader('content-type',privateFile?'application/octet-stream':types[extname(file)]);
 if(privateFile)res.setHeader('Content-Disposition','attachment; filename="'+file.split('/').pop()+'"');
 res.setHeader('Accept-Ranges','bytes');
 let start=0,end=size-1;
 const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
 if(range){
  start=Number(range[1]);end=range[2]?Math.min(end,Number(range[2])):end;
  if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+size});return res.end()}
  res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
 }
 res.setHeader('Content-Length',end-start+1);
 if(req.method==='HEAD')return res.end();
 const stream=createReadStream(file,{start,end});
 stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
}
export function application({data,secret='',origin=''}){
 const {db,DB,BUCKET,privatePath}=store(resolve(data));
 const expected=Buffer.from('Basic '+Buffer.from('admin:'+secret).toString('base64'));
 const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Cache-Control','private, no-store');
  const stop=(status,text='')=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8'});res.end(text)};
  const html=text=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(text)};
  try{
   if(!req.url.startsWith('/')||req.url.startsWith('//'))return stop(400);
   const url=new URL(req.url,'http://localhost'),path=url.pathname,read=['HEAD','GET'].includes(req.method);
   if(path==='/health')return stop(200,'OK');
   const manager=path==='/admin'||path.startsWith('/admin/');
   if(manager){
    if(secret.length<20)return stop(404);
    const got=Buffer.from(req.headers.authorization||'');
    if(got.length!==expected.length||!timingSafeEqual(got,expected)){
     res.setHeader('WWW-Authenticate','Basic realm="JVANAH private", charset="UTF-8"');return stop(401,'Sign in to continue.');
    }
    res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'");
    if(read){
     if(path==='/admin'||path==='/admin/')return html(inbox(db,url.searchParams));
     if(path==='/admin/newsletter.csv'){
      res.setHeader('Content-Type','text/csv; charset=utf-8');
      res.setHeader('Content-Disposition','attachment; filename="JVANAH-subscribers.csv"');
      return res.end(csv(db));
     }
     if(path==='/admin/gallery')return html(readFileSync(join(web,'index.html'),'utf8').replace('<head>','<head><base href="/">').replaceAll("fetch('/api/print-options'","fetch('/admin/api/print-options'"));
     if(path.startsWith('/admin/files/')){
      const key=path.slice('/admin/files/'.length);
      return upload.test(key)?serve(req,res,privatePath(key),true):stop(404);
     }
    }
    if(path!=='/admin/api/print-options'&&!/^\/admin\/unsubscribe\/[a-f0-9-]{36}$/.test(path))return stop(404);
   }
   if(!manager&&read&&(path==='/'||assets.has(path))){
    res.setHeader('Cache-Control','no-cache');
    return serve(req,res,assets.get(path==='/'?'/index.html':path));
   }
   if(!manager&&!path.startsWith('/api/'))return stop(404);
   const host=req.headers.host||'';
   const site=origin||((/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)?'http':'https')+'://'+host);
   if(!read&&req.headers.origin!==site)return stop(403);
   if(manager&&path.startsWith('/admin/unsubscribe/')){
    if(req.method!=='POST')return stop(405);
    db.prepare('DELETE FROM newsletter_subscribers WHERE id=?').run(path.split('/').pop());
    res.writeHead(303,{Location:'/admin/?tab=newsletter_subscribers'});return res.end();
   }
   const apiPath=manager?'/api/print-options':path;
   const limit=['/api/student','/api/letters'].includes(apiPath)?16*1024*1024:12000;
   let body;
   if(!read){
    if(Number(req.headers['content-length'])>limit)return stop(413);
    const chunks=[];let total=0;
    for await(const chunk of req){total+=chunk.length;if(total>limit)return stop(413);chunks.push(chunk)}
    body=Buffer.concat(chunks);
   }
   const headers={'content-type':req.headers['content-type']||'',origin:site};
   const result=await api.fetch(new Request(site+apiPath,{method:req.method,headers,body}),{manager,DB,BUCKET});
   res.writeHead(result.status,Object.fromEntries(result.headers));
   if(!result.body||req.method==='HEAD')return res.end();
   Readable.fromWeb(result.body).pipe(res);
  }catch{if(res.headersSent)res.destroy();else stop(500,'Request could not be completed.')}
 });
 server.on('close',()=>db.close());
 return server;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 process.umask(0o077);
 const port=Number(process.env.PORT||3000),host=process.env.HOST||'0.0.0.0';
 const secret=process.env.ADMIN_PASSWORD||'';
 if(secret.length<20)console.warn('Admin disabled. Set ADMIN_PASSWORD to 20 or more random characters.');
 const origin=process.env.SITE_URL?new URL(process.env.SITE_URL).origin:'';
 const app=application({data:process.env.DATA_DIR||join(root,'data'),secret,origin});
 app.listen(port,host,()=>console.log('JVANAH listening on port '+port));
 process.on('SIGTERM',()=>app.close());
}
