// leave-one-out on the library: every law read with itself removed
import fs from 'fs';import {Reader} from './offline.mjs';import {fromShort,sameLaw,canon,validateReply} from './rules.mjs';
const L=fs.readFileSync('proto/compiler/library.txt','utf8').trim().split('\n');const R=new Reader(L);
const n={sure_ok:0,sure_bad:0,offer_ok:0,offer_bad:0,decline:0};const v=process.argv[2];
L.forEach((l,i)=>{const[t,s]=l.split(' | ');const r=R.read(t,{skip:i});const vv=validateReply(r.reply);if(!vv.ok)console.log('INVALID',t,vv.errors);
 const ok=r.reply.rules.length&&sameLaw(r.reply.rules,fromShort(s));const k=r.band==='decline'?'decline':r.band+(ok?'_ok':'_bad');n[k]++;
 if(v&&!ok)console.log(`${k} ${r.conf.toFixed(2)} | ${t} | want ${s} | got ${JSON.stringify(r.reply.rules)} | from ${r.near?.text}`)});
console.log(n);
const N=fs.readFileSync('proto/compiler/nonsense.txt','utf8').trim().split('\n');const c={};for(const t of N){const r=R.read(t);c[r.band]=(c[r.band]||0)+1;if(v&&r.band!='decline')console.log('NEG',r.band,r.conf.toFixed(2),t,JSON.stringify(r.reply.rules))}console.log('nonsense',c);
