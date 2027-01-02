import {subscribe} from './newsletter.js';
const printNames=['Sunlight','Reading in blue','Layers','Dust and light'];
const authorizedPrinter=(_,env)=>env.manager===true;
async function prices(request,env){
 const respond=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
 const manage=authorizedPrinter(request,env);
 try{
  if(request.method==='GET'){
   const {results}=await env.DB.prepare('SELECT photo,options,revision FROM print_catalog').all();
   return respond({manage,photos:results.filter(r=>!env.names||env.names.has(r.photo)).map(r=>({...r,options:JSON.parse(r.options)}))});
  }
  if(request.method!=='PUT')return reply(405);
  if(!manage||request.headers.get('Origin')!==new URL(request.url).origin)return reply(403);
  if(request.headers.get('Content-Type')!=='application/json')return reply(415);
  if(Number(request.headers.get('Content-Length'))>4096)return reply(413);
  let body;
  try{body=await request.json()}catch{return reply(400)}
  const {photo,options,revision}=body||{};
  if(!Number.isInteger(photo)||photo<1||(env.names?!env.names.has(photo):photo>4)||!Number.isSafeInteger(revision)||revision<0||
     !Array.isArray(options)||options.length>10||options.some(o=>typeof o?.size!=='string'||!o.size.trim()||o.size.length>40||
       /[<>\u0000-\u001f]/.test(o.size)||!Number.isInteger(o.price)||o.price<1||o.price>999999)||
     new Set(options.map(o=>o.size.trim().toLowerCase())).size!==options.length)return reply(422);
  const clean=options.map(o=>({size:o.size.trim(),price:o.price}));
  const result=revision===0?
    await env.DB.prepare('INSERT INTO print_catalog (photo,options,revision) VALUES (?,?,1) ON CONFLICT(photo) DO NOTHING').bind(photo,JSON.stringify(clean)).run():
    await env.DB.prepare('UPDATE print_catalog SET options=?,revision=revision+1 WHERE photo=? AND revision=?').bind(JSON.stringify(clean),photo,revision).run();
  if(!result.success)return reply(503);
  if(!result.meta.changes)return reply(409);
  return respond({photo,options:clean,revision:revision+1});
 }catch{return reply(503)}
}
const reply = (status) => Response.json({received:status === 201},{status,headers:{'Cache-Control':'no-store'}});
const digits = s=>s.replace(/[۰-۹٠-٩]/g,c=>String(c.charCodeAt(0)%16));
async function register(request,env,contact=false){
  if(request.method!=='POST')return reply(405);
  if(request.headers.get('Origin') && request.headers.get('Origin')!==new URL(request.url).origin)return reply(403);
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return reply(415);
  if(Number(request.headers.get('content-length'))>12000)return reply(413);
  let data;
  try {
    const raw=await request.text();
    if(raw.length>12000)return reply(413);
    data=JSON.parse(raw);
  }catch{return reply(400)}
  if(!data||typeof data!=='object'||Array.isArray(data))return reply(400);
  if(contact){
    const values=['Full name','Email','Topic','Message'].map(k=>typeof data[k]==='string'?data[k].trim():'');
    if(values.some((v,i)=>!v||v.length>[120,254,100,4000][i])||
       !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values[1])||
       !["General enquiry", "Educational programs", "Volunteering", "Events and activities", "Partnerships and collaborations", "Donations and sponsorship", "Media and press","Student print request"].includes(values[2])||
       typeof data.id!=='string'||!/^[a-f0-9-]{36}$/i.test(data.id))return reply(422);
    try{
      if(values[2]==='Student print request'&&data.photo!==undefined){
        if(!Number.isInteger(data.photo)||data.photo<1||(env.names?!env.names.has(data.photo):data.photo>4))return reply(422);
        const row=await env.DB.prepare('SELECT options,revision FROM print_catalog WHERE photo=?').bind(data.photo).first();
        const choices=JSON.parse(row?.options||'[]');
        if(data.option!==-1&&((row?.revision||0)!==data.revision||!Number.isInteger(data.option)||!choices[data.option]))return reply(409);
        const choice=choices[data.option];
        values[3]='Print 0'+data.photo+' — '+(env.names?.get(data.photo)??printNames[data.photo-1])+'\n'+(choice?choice.size+' · '+choice.price+' SEK':'Quote requested')+'\n'+values[3];
      }
      const result=await env.DB.prepare('INSERT INTO contact_messages (id,full_name,email,topic,message) VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(data.id,...values).run();
      return reply(result.success?201:503);
    }catch{return reply(503)}
  }
  const fields=['First name','Last name','Email address','Preferred contact','Country code','Mobile number','Country','City','First language','Area of interest','Skills and availability','Teaching experience'];
  const values=fields.map(k=>typeof data[k]==='string'?data[k].trim():'');
  const limits=[60,60,150,10,6,26,2,80,80,100,550,60];
  if(values.some((v,i)=>v.length>limits[i]||(!v&&![4,5,6,7,10].includes(i))))return reply(422);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values[2])||!['Email','WhatsApp'].includes(values[3]))return reply(422);
  if(!['Teaching and mentoring','Events and community engagement','Technology and digital support','Translation and communication','Fundraising and administration','Other'].includes(values[9]))return reply(422);
  if(!['Yes, as a qualified teacher','Yes, as a tutor','Other experience','No'].includes(values[11]))return reply(422);
  if(values[3]==='WhatsApp'){
    values[4]=digits(values[4]);values[5]=digits(values[5]).replace(/[\s().-]/g,'');
    if(!/^\+?[1-9]\d{0,2}$/.test(values[4])||!/^\d{5,14}$/.test(values[5]))return reply(422);
  }
  if(typeof data.id!=='string'||!/^([a-f0-9-]{36})$/i.test(data.id))return reply(422);
  try{
    const result=await env.DB.prepare('INSERT INTO volunteer_registrations (id,first_name,last_name,email,preferred_contact,phone_code,phone,country,city,first_language,area,availability,teaching_experience) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(data.id,...values).run();
    return reply(result.success?201:503);
  }catch{return reply(503)}
}
const courseOptions=["Photography and visual storytelling", "Creative and practical skills", "English · Beginner", "English · Intermediate", "English · Advanced", "German · Basic", "Swedish · Basic"];
async function student(request,env,letter=false){
  if(request.method!=='POST')return reply(405);
  const origin=request.headers.get('Origin');
  if(origin&&origin!==new URL(request.url).origin)return reply(403);
  if(!request.headers.get('content-type')?.startsWith('multipart/form-data;'))return reply(415);
  if(Number(request.headers.get('content-length'))>16*1024*1024)return reply(413);
  let form;
  try{form=await request.formData()}catch{return reply(400)}
  const read=k=>typeof form.get(k)==='string'?form.get(k).trim():'';
  const id=read('id');
  if(!/^[a-f0-9-]{36}$/i.test(id))return reply(422);
  let fields,sql;
  if(letter){
    const message=read('message');
    if(message.length>4000)return reply(422);
    fields=[id,message,read('permission')==='yes'?1:0];
    sql='INSERT INTO student_letters (id,message,anonymous_gallery_consent,file_keys) VALUES (?,?,?,?) ON CONFLICT(id) DO NOTHING';
  }else{
    fields=['id','course','first','last','phone','email','about'].map(read);
    sql='INSERT INTO student_registrations (id,course,first_name,last_name,phone,email,about,file_keys) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING';
  const [,course,,,phone,email]=fields;
  if(fields.some((v,i)=>!v||v.length>[36,100,80,80,30,254,1200][i])||
    !(env.courses||courseOptions).includes(course)||
    !/^\+?\d{7,15}$/.test(digits(phone).replace(/[\s().-]/g,''))||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return reply(422);
  }
  const attachments=form.getAll('files').filter(f=>typeof f==='string'?f.length>0:f.name||f.size);
  if(letter&&!fields[1]&&!attachments.length)return reply(422);
  if(attachments.length>3)return reply(413);
  const uploads=[];
  for(const file of attachments){
    if(typeof file==='string'||!file.size||file.size>5242880)return reply(413);
    const ext=file.name.split('.').pop().toLowerCase().replace(/^jpeg$/,'jpg');
    const magic=new Map([['jpg',[255,216,255]],['png',[137,80,78,71,13,10,26,10]],['pdf',[37,80,68,70,45]]]).get(ext);
    const head=new Uint8Array(await file.slice(0,8).arrayBuffer());
    if(!magic||!magic.every((b,i)=>head[i]===b))return reply(415);
    uploads.push({file,key:(letter?'student-letters/':'student-work/')+crypto.randomUUID()+'.'+ext});
  }
  const keys=[];
  async function cleanup(){await Promise.allSettled(keys.map(k=>env.BUCKET.delete(k)))}
  try{
    for(const {file,key} of uploads){
      await env.BUCKET.put(key,await file.arrayBuffer(),{httpMetadata:{contentType:'application/octet-stream',contentDisposition:'attachment'}});
      keys.push(key);
    }
    const result=await env.DB.prepare(sql).bind(...fields,JSON.stringify(keys)).run();
    if(!result.success||result.meta?.changes===0)await cleanup();
    return reply(result.success?201:503);
  }catch{await cleanup();return reply(503)}
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(path==='/api/print-options')return prices(request,env);
    if(path==='/api/letters')return student(request,env,true);
    if(path==='/api/student')return student(request,env);
    if(path==='/api/newsletter')return subscribe(request,env);
    if(path==='/api/contact')return register(request,env,true);
    if(path==='/api/volunteer')return register(request,env);
    return reply(404);
  }
};
