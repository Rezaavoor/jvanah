import {randomUUID} from 'node:crypto';

export async function subscribe(request,env){
 const reply=status=>Response.json({received:status===201},{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return reply(405);
 if(request.headers.get('origin')!==new URL(request.url).origin)return reply(403);
 if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply(415);
 let body;
 try{body=await request.json()}catch{return reply(400)}
 if(typeof body?.name!=='string'||typeof body.email!=='string')return reply(400);
 const name=body.name.trim(),email=body.email.trim().toLowerCase();
 const [local,domain,...extra]=email.split('@');
 if(!name||name.length>150||/[\p{Cc}\u2028\u2029]/u.test(name)||
    email.length>150||!local||local.length>64||extra.length||!domain?.includes('.')||
    !/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/.test(local)||/^\.|\.\.|\.$/.test(local)||
    !domain.split('.').every(x=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(x)))return reply(400);
 try{
  const result=await env.DB.prepare('INSERT INTO newsletter_subscribers (id,full_name,email) VALUES (?,?,?) ON CONFLICT(email) DO NOTHING').bind(randomUUID(),name,email).run();
  return reply(result.success?201:503);
 }catch{return reply(503)}
}

function cell(value){
 const safe=/^[\s\p{Cf}]*[=+@\-＝＋＠－]/u.test(value)?"'"+value:value;
 return '"'+safe.replaceAll('"','""')+'"';
}
export function csv(db){
 const rows=db.prepare('SELECT full_name,email,submitted_at FROM newsletter_subscribers ORDER BY submitted_at DESC,rowid DESC').all();
 return '\uFEFFFull name,Email,Subscribed (UTC)\r\n'+rows.map(r=>[r.full_name,r.email,r.submitted_at].map(cell).join(',')+'\r\n').join('');
}
