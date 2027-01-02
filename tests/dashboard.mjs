import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {seed} from '../server/render.js';
import assert from 'node:assert/strict';
const script=readFileSync('server/admin.html','utf8').split('<script>')[1].split('</script>')[0];
const elements=new Map();
function node(id){
 if(!elements.has(id))elements.set(id,{innerHTML:'',value:'',files:[],dataset:{},addEventListener(){},showModal(){this.open=true},close(){this.open=false},querySelectorAll(){return []}});
 return elements.get(id)
}
let state={model:seed,version:0,pending:false,history:[]};
const context={document:{body:{classList:{remove(){}}},getElementById:node,addEventListener(){}},window:{addEventListener(){},scrollTo(){}},structuredClone,URLSearchParams,Blob,crypto,clearTimeout,setTimeout:()=>0,assert,
 fetch:async(path,init)=>{
 if(init?.body){const {model}=JSON.parse(init.body);state={...state,model,pending:true}}
 return Response.json(path.includes('?kind=')?{counts:[],rows:[]}:state)
 }};
await runInNewContext(script.trim().slice(0,script.lastIndexOf('(async()=>{state=')-script.length)+';'+`(async()=>{
 state=await request();model=state.model;
 for(let i=0;i<tabs.length;i++){
  await go(i);assert($('screen').innerHTML.length>25);
 }
 for(const k of Object.keys(groups)){edit(k,-1);closeBox();edit(k,0);closeBox()}
 for(const k of Object.keys(names)){textPage(k);closeBox()}
 branding();closeBox();highlights();closeBox();home();
 $('line0').value='Test heading';$('intro0').value='Test text';$('fit').value='cover';$('pos').value='40';
 await $('apply').onclick();assert.equal(model.texts.home[0][0],'Test heading');assert(state.pending);
})()`,context)
console.log('Dashboard navigation, editor rendering and draft action passed.');
