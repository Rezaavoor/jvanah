import {seed,render} from './render.js';
import {randomUUID} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
const assets=new Set(readdirSync(new URL('../public/',import.meta.url)).filter(s=>/\.(jpeg|png|webp)$/.test(s)));
const sections=['contact_messages','volunteer_registrations','student_registrations','student_letters','newsletter_subscribers'];
const states=['New','Reviewed','In progress','Archived'];
const ensure=(ok,msg='Check your entries and try again.',status=422)=>{if(!ok)throw Object.assign(new Error(msg),{http:status})};
function valid(db,m){
 const str=(s,max=16000)=>ensure(typeof s==='string'&&s.length<=max&&!s.includes('\0'));
 const required=(s,max)=>{str(s,max);ensure(s.trim(),'Fill in the required fields.')};
 const tri=(x,max,empty=false)=>{ensure(Array.isArray(x)&&x.length===3);x.forEach(v=>str(v,max));if(!empty)required(x[0],max)};
 const array=(x,n)=>ensure(Array.isArray(x)&&x.length===n);
 const image=x=>ensure(assets.has(x)||(/^media\/[a-f0-9-]{36}$/.test(x)&&db.prepare('SELECT 1 FROM media WHERE id=?').get(x.slice(6))),'Choose an uploaded image.');
 array(m.highlights,3);m.highlights.forEach(image);
 array(m.featured,2);m.featured.forEach(x=>ensure(x===null||Number.isSafeInteger(x)));
 image(m.hero);image(m.logo);if(m.leaf!=='')image(m.leaf);str(m.alt,500);
 ensure(['cover','contain'].includes(m.fit)&&Number.isInteger(m.position)&&m.position>=0&&m.position<=100);
 const s=m.settings;
 ensure(typeof s.popup==='boolean');
 required(s.email,150);required(s.phone,35);
 ensure(/^[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s.email),'Enter a valid contact email.');
 ensure(/^\+?[0-9 ()-]{6,35}$/.test(s.phone),'Check the phone number.');
 for(const k of ['donation','instagram','facebook','linkedin']){
  required(s[k],600);ensure(URL.canParse(s[k])&&new URL(s[k]).protocol==='https:'&&!new URL(s[k]).username,'Use full HTTPS links.');
 }
 for(const [id,blocks] of Object.entries(seed.texts)){
  array(m.texts[id],blocks.length);m.texts[id].forEach(t=>tri(t,16000,true));
 }
 const ids=new Set();
 for(const k of ['team','photos','articles','events','courses']){
  ensure(Array.isArray(m[k])&&m[k].length<=500);
  for(const a of m[k]){
   ensure(!ids.has(a.id),'Duplicate item.');ids.add(a.id);
   const old=seed[k].find(o=>o.id===a.id);
   if(k==='photos'){
    ensure(Number.isSafeInteger(a.id)&&a.id>0&&(old||db.prepare('SELECT 1 FROM photo_sequence WHERE id=?').get(a.id)));
    str(a.alt,500);
   }else ensure(old||(typeof a.id==='string'&&new RegExp('^'+({team:'bio',events:'event',articles:'post',courses:'course'})[k]+'-[a-f0-9-]{36}$').test(a.id)));
   if(k!=='courses'&&(k!=='articles'||a.img!==''))image(a.img);
   if(k==='team'){required(a.name,100);tri(a.role,200);tri(a.body,16000,true)}
   else tri(a.title,k==='courses'?100:250);
   if(k==='articles'||k==='events'){
    tri(a.date,150,true);
    if(k==='events'&&old){
     array(a.parts,old.parts.length);a.parts.forEach(t=>tri(t,16000,true));
     array(a.pictures,old.pictures.length);a.pictures.forEach(image);
    }else tri(a.body,16000);
   }
  }
 }
 ensure(m.courses.length&&new Set(m.courses.map(a=>a.title[0].toLowerCase().trim())).size===m.courses.length,'Keep at least one course and use unique names.');
}
function inbox(db,url){
 const union=sections.map((key,i)=>{
 const kind=["CASE topic WHEN 'Student print request' THEN 6 WHEN 'Partnerships and collaborations' THEN 5 ELSE 1 END",2,3,4,7][i];
 const name=['full_name',"first_name||' '||last_name","first_name||' '||last_name","'Student letter'",'full_name'][i];
 const subtitle=['topic','area','course',"substr(message,1,65)",'email'][i];
 return "SELECT '"+key+"' AS section,t.id,t.submitted_at,"+kind+" AS kind,"+name+" AS name,"+subtitle+" AS subject,"+(i===3?"''":"email")+" AS email,coalesce(f.status,'New') AS status FROM "+key+" t LEFT JOIN followup f ON f.section='"+key+"' AND f.ref=t.id";
 }).join(' UNION ALL ');
 const {searchParams:q}=url,kind=Number(q.get('kind'))||0,page=Math.max(0,parseInt(q.get('page'))||0);
 const conditions=kind===1?'kind<>7':kind?'kind='+Number(kind):'kind<>7';
 const from=' FROM ('+union+')';
 const counts=db.prepare("SELECT kind,COUNT(*) AS total,SUM(status='New') AS fresh"+from+" GROUP BY kind").all();
 const filter=" WHERE "+conditions+" AND (?='' OR status=?) AND instr(lower(name||' '||subject||' '||email),lower(?))>0";
 const status=q.get('status')||'',args=[status,status,q.get('q')||''];
 const rows=db.prepare('SELECT *'+from+filter+' ORDER BY submitted_at DESC,id DESC LIMIT 26 OFFSET ?').all(...args,page*25);
 return {counts,rows};
}
export function manager(db){
 db.prepare('INSERT OR IGNORE INTO site_state(id,version,live) VALUES(1,0,?)').run(JSON.stringify(seed));
 const state=()=>db.prepare('SELECT * FROM site_state WHERE id=1').get();
 let current,cache,visible;
 function refresh(){
  current=JSON.parse(state().live);cache=render(current);
  visible=new Set([...cache.matchAll(/src="\/media\/([a-f0-9-]{36})"/g)].map(m=>m[1]));
 }
 refresh();
 const summary=()=>{const r=state();return {version:r.version,pending:!!r.draft,model:JSON.parse(r.draft||r.live),history:db.prepare('SELECT id,created FROM editions ORDER BY id DESC').all()}};
 const record=(key,id)=>{
  ensure(sections.includes(key));const row=db.prepare('SELECT * FROM '+key+' WHERE id=?').get(id);ensure(row,'No longer available.',404);
  return {...row,...db.prepare('SELECT status,note FROM followup WHERE section=? AND ref=?').get(key,id)};
 };
 function save(body){
  if(body.action==='review'){
   const {section,id,status,note}=body;record(section,id);
   ensure(states.includes(status)&&typeof note==='string'&&note.length<=4000);
   db.prepare('INSERT OR REPLACE INTO followup VALUES (?,?,?,?)').run(section,id,status,note);
   return {ok:true};
  }
  const r=state();ensure(body.version===r.version,'Another editor saved changes. Reload before continuing.',409);
  const {action}=body;
  ensure(['save','publish','discard','restore'].includes(action));
  db.exec('BEGIN IMMEDIATE');
  try{
   let next=null;
   if(action==='save'){
    const model=body.model;
    if(Array.isArray(model?.photos))for(const p of model.photos)if(p?.id===null)p.id=db.prepare('INSERT INTO photo_sequence DEFAULT VALUES').run().lastInsertRowid;
    try{valid(db,model);render(model,true)}catch(e){if(e.http)throw e;ensure(false)}
    next=JSON.stringify(model);
   }
   if(action==='restore'){
    next=db.prepare('SELECT published FROM editions WHERE id=?').get(body.id)?.published;
    ensure(next,'This version is no longer available.');
   }
   let live=r.live;
   if(action==='publish'){
    ensure(r.draft,'Nothing to publish.');
    db.prepare('INSERT INTO editions(published) VALUES(?)').run(r.live);
    db.exec('DELETE FROM editions WHERE id NOT IN (SELECT id FROM editions ORDER BY id DESC LIMIT 12)');
    live=r.draft;
   }
   db.prepare('UPDATE site_state SET version=version+1,live=?,draft=? WHERE id=1').run(live,next);
   db.exec('COMMIT');
   if(action==='publish')refresh();
   return summary();
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return {
  site:()=>cache,preview:()=>render(summary().model,true),
  courses:()=>current.courses.map(x=>x.title[0]),
  names:()=>new Map(current.photos.map(x=>[x.id,x.title[0]])),
  media:(id,privateView)=>privateView||visible.has(id)?db.prepare('SELECT bytes,kind FROM media WHERE id=?').get(id):null,
  get(url){
   const q=url.searchParams;
   if(q.has('images'))return db.prepare('SELECT id FROM media ORDER BY rowid DESC LIMIT 100').all();
   if(q.has('section'))return record(q.get('section'),q.get('id'));
   return q.has('kind')?inbox(db,url):summary();
  },
  post(data,type){
   if(type==='image/jpeg'||type==='image/png'){
    ensure(data.length>20&&data.length<=6000000&&(type==='image/png'?data.subarray(0,8).toString('hex')==='89504e470d0a1a0a':data.subarray(0,3).toString('hex')==='ffd8ff'),'Choose a JPG or PNG up to 6 MB.');
    const id=randomUUID();db.prepare('INSERT INTO media VALUES(?,?,?)').run(id,data,type);return {img:'media/'+id};
   }
   ensure(type==='application/json');
   let body;try{body=JSON.parse(data)}catch{ensure(false)}
   ensure(body&&typeof body==='object');return save(body);
  }
 };
}
