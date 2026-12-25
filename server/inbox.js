const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sections={contact_messages:'Messages & print requests',student_registrations:'Students',volunteer_registrations:'Volunteers',student_letters:'Letters',newsletter_subscribers:'Newsletter subscribers'};
export function inbox(db,params){
 const key=Object.hasOwn(sections,params.get('tab'))?params.get('tab'):'contact_messages';
 const page=Math.max(0,Math.min(100000,parseInt(params.get('page'),10)||0));
 const rows=db.prepare('SELECT * FROM '+key+' ORDER BY submitted_at DESC, rowid DESC LIMIT 26 OFFSET ?').all(page*25);
 const link=n=>'?tab='+key+'&amp;page='+n;
 return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>JVANAH · Inbox</title>
 <style>body{background:#fcf9f2;color:#164332;font:16px/1.55 system-ui;max-width:820px;margin:3rem auto;padding:0 6%;overflow-wrap:anywhere}h1,h2{font-family:Georgia,serif;font-weight:400}a{color:inherit;text-underline-offset:4px}nav{display:flex;gap:12px 24px;flex-wrap:wrap}details{border-top:1px solid #bec9bb;padding:1em 0}summary{cursor:pointer}dt{font-weight:600;text-transform:capitalize}dd{white-space:pre-wrap;margin:0 0 .7em}small{display:block;color:#546256}</style>
 <h1>JVANAH · Private inbox</h1><nav>${Object.entries(sections).map(([k,name])=>'<a href="?tab='+k+'">'+esc(name)+'</a>').join('')}<a href="/admin/gallery#impact">Manage prints</a></nav>
 <h2>${esc(sections[key])}</h2>
 ${key==='newsletter_subscribers'?'<p><a href="/admin/newsletter.csv">Export all subscribers (CSV)</a></p>':''}
 <small>Times in UTC. Treat uploads as untrusted. Keep personal details private.</small>
 ${!rows.length?'<p>No submissions on this page.</p>':''}
 ${rows.slice(0,25).map(r=>'<details><summary>'+esc(r.full_name&&key==='newsletter_subscribers'?r.full_name+' · '+r.email:r.topic||r.course||r.area||'Student letter')+' · '+esc(r.submitted_at)+'</summary><dl>'+Object.entries(r).filter(([k])=>k!=='id'&&k!=='file_keys').map(([k,v])=>'<dt>'+esc(k.replaceAll('_',' '))+'</dt><dd dir="auto">'+(k==='anonymous_gallery_consent'?(v?'Yes, after review':'No. Private only.'):esc(v))+'</dd>').join('')+'</dl>'+JSON.parse(r.file_keys||'[]').map((file,i)=>'<p><a href="/admin/files/'+file.split('/').map(encodeURIComponent).join('/')+'">Download attachment '+(i+1)+'</a></p>').join('')+(key==='newsletter_subscribers'?'<form method="post" action="/admin/unsubscribe/'+esc(r.id)+'" onsubmit="return confirm(&quot;Remove this subscriber?&quot;)"><button>Remove subscriber</button></form>':'')+'</details>').join('')}
 <nav>${page?'<a href="'+link(page-1)+'">Newer</a>':''}${rows.length>25?'<a href="'+link(page+1)+'">Older</a>':''}</nav></html>`;
}
