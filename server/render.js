import {readFileSync} from 'node:fs';
const base=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
const triples=/(?:<bdi [^>]*data-jv-display="[^"]+"[^>]*>[^<]*<\/bdi>){3}/g;
const unpack=s=>[...s.matchAll(/<bdi [^>]+>([^<]*)<\/bdi>/g)].map(m=>m[1].replaceAll('&amp;','&').replaceAll('&#39;',"'").replaceAll('&quot;','"'));
const groups=s=>[...s.matchAll(triples)].map(m=>unpack(m[0]));
export const esc=s=>String(s??'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[x]));
const tr=v=>['en','sv','fa'].map((l,i)=>'<bdi class="jv-translation" data-jv-display="'+l+'" lang="'+(i===2?'fa-AF':l)+'">'+esc(v[i]||v[0])+'</bdi>').join('');
const src=s=>s.match(/<img [^>]*src="([^"]+)"/)?.[1];
const pages=[...base.matchAll(/<main [^>]*id="([^"]+)"[^>]*>[\s\S]*?<\/main>/g)];
const page=id=>pages.find(m=>m[1]===id)[0];
const arts=page('updates').match(/<article>[\s\S]*?<\/article>/g);
const events=page('updates').match(/<a class="evitem"[^]*?<\/a>/g);
const team=page('about').match(/<article>[^]*?<\/article>/g);
const photos=page('impact').split('id="student-prints">')[1].split('</figure></div>')[0].concat('</figure>').match(/<figure>[^]*?<\/figure>/g);
const bio=a=>a.match(/href="#(bio-[^"]+)"/)[1];
const eventId=a=>a.match(/href="#([^"]+)"/)[1];
const ids=['home','about','work','impact','volunteer','partner','contact-page','updates','policy'];
const settings={email:'info@jvanah.se',phone:'+46 72 039 85 68',donation:'https://gofund.me/414a536b',instagram:'https://www.instagram.com/jvanah.se/',facebook:'https://www.facebook.com/profile.php?id=61567206747694',linkedin:'https://www.linkedin.com/company/jvanah/',popup:true};
const hideCollections=s=>[team,arts,events,photos].reduce((x,a,i)=>x.replace(a.join(''),'<!--collection'+i+'-->'),s);
const textBlocks=Object.fromEntries(ids.map(id=>[id,groups(hideCollections(page(id)))]));
textBlocks.welcome=groups(base.split('<dialog id="welcome"')[1].split('</dialog>')[0]);
const options=page('work').split('id="st-course"')[1].split('</select>')[0];
export const seed={
 settings,highlights:['stockholm-0.webp','stockholm-2.webp','stockholm-3.webp'],featured:[1,3],hero:'homepage.jpeg',alt:base.match(/class="portrait-main"[^>]+alt="([^"]+)"/)[1],logo:'logo.png',leaf:'',position:50,fit:'contain',texts:textBlocks,
 photos:photos.map((a,i)=>({id:i+1,img:src(a),alt:a.match(/alt="([^"]+)"/)[1],title:groups(a)[0]})),
 team:team.map(a=>({id:bio(a),img:src(a),name:a.match(/<h3>(.*?)<\/h3>/)[1],role:groups(a)[0],body:groups(page(bio(a))).at(-1)})),
 articles:arts.map((a,i)=>{const [date,title,body]=groups(a);return {id:'post-'+i,img:'',date,title,body}}),
 events:events.map(a=>{const [date,title]=groups(a),id=eventId(a);return {id,img:src(a),date,title,parts:groups(page(id)).slice(1),pictures:[...page(id).matchAll(/<img [^>]*src="(?!logo.png)([^"]+)"/g)].map(m=>m[1])}}),
 courses:[...options.matchAll(/<option value="([^"]+)"[^>]*>(.*?)<\/option>/g)].map((m,i)=>({id:'course-'+i,title:[m[1],...['sv','fa'].map(l=>m[0].match(new RegExp('data-jv-opt-'+l+'="([^"]+)"'))?.[1]||m[1])]}))
};
const change=(s,arr)=>{let i=0;return s.replace(triples,raw=>{const item=arr[i++];return item?tr(item):raw})};
const back=(id,label,cls,target)=>'<main id="'+id+'" class="detail-panel '+cls+' jv-page-view" aria-label="'+esc(label)+'" data-jv-view="'+id+'" tabindex="-1"><nav class="v63-back-nav"><a class="v63-back textlink" data-jv-back="true" data-fallback="#'+target+'" href="#'+target+'">‹ '+tr(['Back','Tillbaka','بازگشت'])+'</a></nav>';
export function render(model,preview=false){
 const u=x=>x.startsWith('media/')?(preview?'/admin/':'/')+x:x;
 const img=(x,alt='')=>'<img alt="'+esc(alt)+'" loading="lazy" src="'+esc(u(x))+'">';
 const p=arr=>'<p style="white-space:pre-line">'+tr(arr)+'</p>';
 const set=model.settings;
 let s=hideCollections(base);
 const replacements=[model.team.map(member=>{
  const {name,id,role,img:photo}=member;
  return '<article><div class="media portrait real">'+img(photo,name)+'</div><h3>'+esc(name)+'</h3><p class="team-role">'+tr(role)+'</p><a class="bio-link" href="#'+id+'">'+tr(groups(team[0]).at(-1))+'</a></article>';
 }),model.articles.map(a=>'<article>'+(a.img?img(a.img,a.title[0]):'')+'<small>'+tr(a.date)+'</small><h3>'+tr(a.title)+'</h3>'+p(a.body)+'</article>'),
 model.events.map(a=>'<a class="evitem" href="#'+a.id+'"><div class="evpic">'+img(a.img,a.title[0])+'</div><small>'+tr(a.date)+'</small><h3>'+tr(a.title)+'</h3><span class="evlink">'+tr(groups(events[0]).at(-1))+' →</span></a>'),
 model.photos.map((a,i)=>photos[0].replace('<figure>','<figure data-photo="'+a.id+'">').replace(/<img [^>]*>/,()=>img(a.img,a.alt)).replaceAll('print-name1','print-name'+a.id).replace('>01<','>'+String(i+1).padStart(2,'0')+'<').replace(triples,(m,offset)=>offset<photos[0].indexOf('class="prices44"')?tr(a.title):m))];
 s=s.replace(/<main [^>]*id="([^"]+)"[^>]*>[\s\S]*?<\/main>/g,(raw,id)=>{
 if(id.startsWith('bio-')||id.startsWith('event-'))return '';
 if(!model.texts[id])return raw;
 return change(raw,model.texts[id]).replace(/<!--collection(\d)-->/g,(_,n)=>replacements[n].join(''));
 });
 const spotlight=model.featured.map(id=>model.photos.find(x=>x.id===id)).filter(Boolean);
 s=s.replace(/<div class="v55-feature-pic">[^]*?<\/figure><\/div>/,m=>{
  if(!spotlight.length)return '';
  let n=0;
  return m.replace(/<img [^>]+>/g,()=>{const item=spotlight[n++];return item?img(item.img,item.alt):''});
 }).replace(/<div class="prints37">[^]*?<\/div>/,()=>'<div class="prints37">'+model.highlights.map(x=>img(x,'Student exhibition')).join('')+'</div>');
 const profiles=model.team.map(a=>back(a.id,a.name,'biography-page','about-team')+'<section class="section biography-content"><div class="media portrait real">'+img(a.img,a.name)+'</div><h2>'+esc(a.name)+'</h2><p class="team-role">'+tr(a.role)+'</p>'+p(a.body)+'</section></main>');
 const stories=model.events.map(a=>{
  const original=seed.events.find(x=>x.id===a.id);
  if(original){
   let i=0;
   const detail=change(page(a.id),[groups(page(a.id))[0],...a.parts]);
   return detail.replace(/<p class="article-date">.*?<\/p>/,()=>'<p class="article-date">'+tr(a.date)+'</p>').replace(/<img [^>]*src="(?!logo.png)([^"]+)"[^>]*>/g,(m,path)=>m.replace(path,u(a.pictures[i++])));
  }
  return back(a.id,a.title[0],'v50-event-page','updates')+'<article class="v50-article"><h1>'+tr(a.title)+'</h1><p class="article-date">'+tr(a.date)+'</p>'+img(a.img,a.title[0])+p(a.body)+'</article></main>'
 });
 s=s.replace('</main>',()=>'</main>'+profiles.join('')+stories.join(''));
 if(!model.events.some(x=>x.id==='event-exhibition'))s=s.replaceAll('href="#event-exhibition"','href="#updates"');
 s=s.replace(/<dialog id="welcome"[^]*?<\/dialog>/,m=>change(m,model.texts.welcome));
 if(preview)s=s.replace("try{if(sessionStorage.getItem('jv-welcome-58'))return}catch{}","").replace("try{sessionStorage.setItem('jv-welcome-58','shown')}catch{}","");
 if(!set.popup)s=s.replace(/ dialog\.showModal\(\);\n (?=try\{sessionStorage|\n)/,' return;\n ');
 s=s.replace(/(<select id="st-course"[^>]*><option[^>]*>[^<]*<\/option>)[^]*?<\/select>/,(_,start)=>start+model.courses.map(({title:t})=>'<option value="'+esc(t[0])+'" data-jv-opt-en="'+esc(t[0])+'" data-jv-opt-sv="'+esc(t[1]||t[0])+'" data-jv-opt-fa="'+esc(t[2]||t[0])+'">'+esc(t[0])+'</option>').join('')+'</select>');
 s=s.replaceAll('src="homepage.jpeg"','src="'+u(model.hero)+'"').replace(/(class="portrait-main"[^>]*alt=")[^"]*"/,(_,prefix)=>prefix+esc(model.alt)+'"');
 s=s.replace(/<img [^>]*src="logo.png"[^>]*>/g,m=>m.replace('logo.png',u(model.logo)));
 if(model.leaf)s=s.replace(/(<a class="brand" [^>]+>)<img [^>]*>/,(_,a)=>a+img(model.leaf,'JVANAH'));
 if(model.leaf)s=s.replace(/(<span class="program-leaf"[^>]*>)<img [^>]*>/g,(_,op)=>op+img(model.leaf));
 const style='<style>#news article img{display:block;width:100%;max-height:460px;object-fit:contain;margin:1rem auto}#home .v56-hero .v56-banner .portrait-frame img.portrait-main{object-fit:'+model.fit+';object-position:50% '+model.position+'%}'+(model.logo!==seed.logo||model.leaf?'.program-leaf img,body:not([data-jv-page]:not([data-jv-page="home"]))>.site-header .brand img{inset:0!important;transform:none!important;object-fit:contain!important;width:100%!important;height:100%!important}':'')+'</style>';
 s=s.replace('</head>',style+'</head>');
 for(const key of ['donation','instagram','facebook','linkedin'])s=s.replaceAll('href="'+settings[key]+'"',()=>'href="'+esc(set[key])+'"');
 s=s.replaceAll('tel:+46720398568','tel:'+set.phone.replace(/[^+0-9]/g,'')).replaceAll(settings.phone,()=>set.phone).replaceAll(settings.email,()=>set.email);
 return s;
}
export function absoluteAssets(s){
 return s.replace(/src="([a-z0-9.-]+\.(?:jpeg|png|mp4|webp))"/gi,'src="/$1"').replace(/url\(([a-z0-9_.-]+\.ttf)\)/gi,'url(/$1)');
}

