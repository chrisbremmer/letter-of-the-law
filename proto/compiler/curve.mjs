import fs from 'fs';import zlib from 'zlib';import {Reader} from './offline.mjs';import {grade} from './score.mjs';import {fromShort,sameLaw} from './rules.mjs';
const L=fs.readFileSync('proto/compiler/library.txt','utf8').trim().split('\n');let s=7;const rnd=()=>(s=(s*48271)%2147483647)/2147483647;
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const T=g=>({fair:g.filter(x=>x.g.startsWith('fair')).length,decl:g.filter(x=>x.g==='decline ok').length,missed:g.filter(x=>x.g==='decline, readable').length,sureWrong:g.filter(x=>/^(wrong|part).*sure/.test(x.g)).length});
for(const [name,mod] of [['full',R=>R],['library only (no cue-built rules)',R=>{R.built=()=>[];return R}],['cues only (library gives no rules)',R=>{R.fill=()=>({rule:{},lost:[],cost:9});return R}]]){
 for(const n of name==='full'?[20,40,80,160,326]:[326]){const reps=n===326?1:12,acc={};let hq=0,hr=0,sw=0;
  for(let k=0;k<reps;k++){const sh=n===326?L:shuf(L),R=mod(new Reader(sh.slice(0,n)));const t=T(grade(R));for(const x in t)acc[x]=(acc[x]??0)+t[x]/reps;
   const held=n===326?L.map((l,i)=>[l,i]):sh.slice(n,n+100).map(l=>[l,-1]);for(const[l,i]of held){const[tx,sr]=l.split(' | ');const r=R.read(tx,{skip:i});hq++;const ok=r.reply.rules.length&&sameLaw(r.reply.rules,fromShort(sr));if(ok)hr++;else if(r.band==='sure')sw++}}
  console.log(name,n,'TEST/60',Object.fromEntries(Object.entries(acc).map(([k,v])=>[k,+v.toFixed(1)])),'HELD-OUT LIBRARY exact',(100*hr/hq).toFixed(0)+'%','sure but wrong',(100*sw/hq).toFixed(0)+'%')}}
const R=new Reader(L);const near=grade(R).map(({t})=>[t.id,R.search(R.one(t.law,-1).p,-1)[0][0]]).filter(x=>x[1]>.8);console.log('tests with a very close library law (likeness >.8):',near.map(x=>x[0]+':'+x[1].toFixed(2)).join(' '));
for(const f of ['library.txt','offline.mjs','rules.mjs','prompt.mjs']){const b=fs.readFileSync('proto/compiler/'+f);console.log(f,b.length,'gz',zlib.gzipSync(b,{level:9}).length)}
const gz=n=>zlib.gzipSync(shuf(L).slice(0,n).join('\n'),{level:9}).length;console.log('gz by size',[80,160,326].map(n=>[n,gz(n)]));
