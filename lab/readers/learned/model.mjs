// Candidate readings, their features, and the two small log-linear models that judge them.
import { validateRule } from '../../../proto/compiler/rules.mjs';
import { parse, clauses, vals } from './parse.mjs';

const uniq = a => [...new Set(a)];
const VICE = new Set('noise steal smuggle fight insult gossip hoard beg loiter gamble dump breed evict'.split(' '));                 // nobody orders these
const PET = /^(cat|dog|gull|pig|chicken|goat|horse|animal|rat)$/;
const NOOBJ = new Set('noise gamble gather enter leave loiter beg marry fight gossip sleep attend earn pray petition music insult'.split(' '));
const C = (p, c) => p.cues.includes(c);

// The usual deed when a law names a thing or place but no verb.
function usual(d, o, p) {
  const at = p.at.length, out = [];
  for (const [w, a] of [['musician', 'music'], ['teacher', 'teach'], ['beggar', 'beg'], ['fisher', 'fish']]) if (!o && p.who.some(x => x.v === w)) out.push(a);
  if (p.who.some(w => w.v === 'thief')) out.push('steal'); if (p.who.some(w => w.v === 'smuggler') || C(p, 'pen') && p.who.some(w => w.v === 'smuggler')) out.push('smuggle'); if (C(p, 'stay')) out.push('leave'); if (C(p, 'person') && !o) out.push('gather', 'enter'); if (d === 'require' && !o && p.who.some(w => w.v === 'guard')) out.push('work');
  if (!o) { if (d === 'ban' || d === 'schedule' || d === 'license') out.push(at ? 'enter' : 'noise', 'open'); if (d === 'tax') out.push('earn', 'enter'); if (d === 'require') out.push('attend', 'work'); if (d === 'floor' || d === 'cap') out.push('hire', 'earn', 'rent'); if (d === 'bounty') out.push('report'); return out; }
  if (o === 'house' && (d === 'cap' || d === 'floor')) out.push('rent');
  if (PET.test(o)) { out.push(d === 'bounty' ? 'kill' : 'own'); if (o === 'rat' && d === 'require') out.push('kill'); }
  else if (o === 'rubbish') out.push(d === 'ban' ? 'dump' : 'clean'); else if (o === 'hat') out.push('wear'); else if (o === 'weapon') out.push('carry', 'own'); else if (o === 'lamp' || o === 'candle') out.push('light'); else if (o === 'street') out.push('clean');
  else if (o === 'boat') { if (d === 'ban') out.push('leave'); if (d !== 'ban' || at) out.push('moor'); }
  if (o === 'ale' || o === 'wine') out.push('drink');
  if (d === 'subsidise') out.push('buy'); if (d !== 'require') out.push('sell'); if ((d === 'cap' || d === 'ban') && !PET.test(o)) out.push('own'); if (d === 'require') out.push('give', 'make', 'own');
  return uniq(out).slice(0, 6);
}
function kinds(p) {
  const k = new Set(), has = c => C(p, c);
  if (has('lic')) k.add('license'); if (has('tax') && has('noamt') && !has('neg')) k.add('tax'); if ((has('fixit') || has('reward') || has('dead')) && has('noamt')) k.add('bounty'); if (has('putout') || has('dayoff') || has('mayexc') || has('keptin')) k.add('ban'); if (has('notax')) k.delete('tax'); if (has('tax') || has('pays') && !has('startpay') && (has('coin') || has('pct'))) k.add('tax');
  if (!has('noamt')) { if (has('max') || has('morepos') || has('lesspos') || has('onlyw') || has('neg') && !has('min') || has('verbless') && has('item') || has('price') || has('rent') || has('imper') || has('may')) k.add('cap'); if (has('min') || has('wage') || has('lesspos') || has('must')) k.add('floor'); if (has('item')) k.add('ration');
    if (has('coin')) { if (has('reward') || has('gets') || has('each') || has('dead') || has('townpays') || has('startpay') || has('whoever')) k.add('bounty'); }
    if (has('gets') || has('give') || has('townpays') || has('startpay') || has('free') || has('pct')) k.add('subsidise'); }
  if (has('free') || has('gets') && has('noamt') || has('forall') && !has('neg') || has('handout') || has('townpays') && has('noamt')) k.add('free');
  if (has('neg') || has('banw') || has('nobody') || has('close') || has('stay') || has('quiet') || has('onlyw') || has('pen')) k.add('ban');
  if (!has('nobody') && !has('startno') && !has('subjno') && (has('must') || has('imper') || has('stay') || !k.size || has('b_alien') || !has('neg') && !has('banw'))) k.add('require');
  return [...k];
}

// All readings of one clause: [{ rules, f: features, guess, lost }]
export function candidates(p) {
  if (C(p, 'nocurfew')) return [];
  const out = [], seen = new Set();
  const coin = p.amts.filter(a => a.unit === 'coin' || a.unit === 'pct');
  const acts0 = uniq(p.act.map(a => a.v)), objs0 = uniq(p.obj.map(o => o.v)), whos = uniq(p.who.map(w => w.v)), ats = uniq(p.at.map(a => a.v));
  const actPos = Object.fromEntries(p.act.map(a => [a.v, a.i]).reverse()), objPos = Object.fromEntries(p.obj.map(o => [o.v, o.i]).reverse());
  const firstAct = p.act.length ? Math.min(...p.act.map(a => a.i)) : 99, verbAt = p.mod >= 0 ? p.mod : p.tk.findIndex(t => /^(no|not|never|ban|stop|nobody|forbidden|illegal)$/.test(t.w));
  const main = p.act.filter(a => a.i > verbAt).sort((a, b) => a.i - b.i)[0]?.v ?? acts0[0];
  const mainI = p.act.filter(a => a.i > verbAt).sort((a, b) => a.i - b.i)[0]?.i ?? firstAct;
  const subj = uniq(p.who.filter(w => !/^(by|to|from|with)$/.test(w.pre) && !(/^(by|to|from|with)$/.test(w.pv2) && /^(the|a|any|his|their)$/.test(w.pre)) && (w.i < mainI || p.mod >= 0 && w.i < p.mod)).map(w => w.v)), rest = whos.filter(w => !subj.includes(w));
  const buyers = uniq(p.who.filter(w => /^to$/.test(w.pre) || /^to$/.test(w.pv2)).map(w => w.v));
  const sellerOf = uniq(p.who.filter(w => /^by$/.test(w.pre) || /^by$/.test(w.pv2)).map(w => w.v));
  const whoOpts = [[], subj, whos, buyers, sellerOf, rest].map(l => l.slice(0, 6)).filter((l, i, A) => A.findIndex(m => m.join() === l.join()) === i);
  const onlyAts = uniq(p.at.filter(a => { for (let j = a.i - 1; j >= Math.max(0, a.i - 6); j--) { if (/^(not|never|and)$/.test(p.tk[j].w)) return false; if (p.tk[j].w === 'only') return true; } return p.tk[a.i + 1]?.w === 'only'; }).map(a => a.v));
  const atOpts = [[], ats.slice(0, 5)].filter((l, i, A) => i === 0 || l.length);
  if (ats.length > 1) for (const a of ats.slice(0, 3)) atOpts.push([a]);
  if (whos.length > 1) for (const w of whos.slice(0, 3)) if (!whoOpts.some(l => l.join() === w)) whoOpts.push([w]);
  const actList = d => { const l = uniq((whos.includes('child') && acts0.includes('hire') ? ['work'] : []).concat(acts0.filter(a => !(a === 'hire' && whos.includes('child'))).map(a => a === 'close' ? 'open' : a === 'stay' ? 'leave' : a))); if (acts0.includes('close') && ats.some(a => /^(hill|beach|square|street|lighthouse|granary|docks|harbour|mill|church|well)$/.test(a))) l.push('enter'); for (const o of objs0.length ? objs0.slice(0, 3) : [null]) for (const u of usual(d, o, p)) if (!l.includes(u)) l.push(u); return l; };
  const NEG = /^(no|not|nobody|never|none|neither|nor|ban|banned|forbidden|illegal|stop|outlawed|abolish|crime|offence|unlawful)$/, MUST = /^(must|shall|should|has|have|need|needs)$/;
  const cue = (re, i, back = 7) => { for (let j = i - 1; j >= 0 && j >= i - back; j--) { if (/^[.;:]$/.test(p.tk[j].w)) return false; if (re.test(p.tk[j].w)) return true; } return false; };
  const adj = L => { const l = L.filter(x => x.i >= 0).sort((a, b) => a.i - b.i); return l.length > 1 && l.slice(1).every((q, i) => q.i - l[i].i <= 4 && p.tk.slice(l[i].i + 1, q.i).every(t => /^(and|or|nor|,|not|no|in|at|on|the|a|any|to|for|their|<\w+>)$/.test(t.w)) && p.tk.slice(l[i].i + 1, q.i).some(t => /^(and|or|nor|,)$/.test(t.w))); };
  const realActs = p.act.filter(x => x.v !== 'own' || acts0.length === 1 || !/^ha/.test(p.tk[x.i]?.w)), adjA = adj(realActs), adjO = adj(p.obj) && objs0.length > 1, adjW = adj(p.who) && whos.length > 1, adjL = adj(p.at) && ats.length > 1;
  const delivered = new Set(p.at.filter(a => /^(to|into)$/.test(a.pre)).map(a => a.v));
  const stay = C(p, 'stay'), out_ = p.act.some(a => a.v === 'leave' && /out/.test(p.tk[a.i].w));

  const push = (rules, f, guess = []) => {
    for (const r of rules) if (validateRule(r).length) return;
    const k = JSON.stringify(rules); if (seen.has(k)) return; seen.add(k); out.push({ rules, f, guess });
  };
  for (const d0 of kinds(p)) for (const act of [...(d0 === 'ration' || d0 === 'subsidise' || d0 === 'free' ? [null] : []), ...actList(d0)]) {
    let d = d0; const free = d0 === 'free'; if (free) d = act === null ? 'subsidise' : 'cap';
    if (free && act !== null && act !== 'sell') { if (C(p, 'townpays') && acts0.includes(act) && act !== 'give') d = 'subsidise'; else continue; }
    if (act === null && !objs0.length && d !== 'subsidise') continue;
    const oOpts = act && NOOBJ.has(act) ? [null] : [...objs0.slice(0, 4), null];
    if (act && !objs0.length) { if (act === 'hoard') oOpts.unshift('goods', 'food'); else if (act === 'dump') oOpts.unshift('rubbish'); else if (act === 'import' || act === 'export') oOpts.unshift('goods'); else if (act === 'sell' || act === 'buy') oOpts.unshift('goods'); else if (act === 'give') oOpts.push('goods'); else if (act === 'clean' && ats.includes('street')) oOpts.unshift('street'); else if (act === 'light') oOpts.push('lamp'); else if (act === 'make' && whos.includes('baker')) oOpts.unshift('bread'); else if (act === 'rent' || act === 'build') oOpts.push('house'); }
    if (act === 'rent' && !objs0.includes('house') && objs0.length === 0) oOpts.push('house');
    for (const obj of uniq(oOpts)) for (const who of whoOpts) for (const at0 of atOpts) {
      let at = at0; const r = { do: d }, guess = [], f = [];
      if (act) r.act = act; if (obj) r.obj = obj;
      const sea = act === 'leave' && (objs0.includes('boat') || p.sea) && !stay; if (act === 'leave' && obj) continue;
      const shut = act === 'leave' && (stay || out_ || sea); if (shut) at = sea ? ['harbour'] : ['home'];
      if (d === 'tax' && (act === 'kill' || act === 'hire') || d === 'require' && VICE.has(act) || (d === 'cap' || d === 'floor') && (act === 'steal' || act === 'smuggle')) continue;
      if (d === 'bounty' && at.some(x => delivered.has(x)) || p.pen?.kind === 'seize' && at.some(x => delivered.has(x)) && act !== 'enter') continue;
      let amt = null;
      const need = { tax: ['coin', 'pct'], bounty: ['coin'], cap: act === 'rent' || act === 'sell' || act === 'earn' ? ['coin', 'item'] : ['item', 'hour', 'person', 'coin', 'pct'], floor: ['coin', 'item', 'hour', 'person'], subsidise: ['coin', 'pct', 'item'], ration: ['item'], require: ['item', 'hour', 'coin'], license: ['coin'] }[d];
      if (who.some(w => w === 'thief' || w === 'smuggler') && (act === 'report' || act === 'evict')) continue;
      const fine = d === 'tax' && VICE.has(act) && !p.pen && p.amts.find(a => a.unit === 'coin');
      if (free && d === 'cap') amt = { n: 0, unit: 'coin' }; else if (free && act) amt = { n: 100, unit: 'pct' };
      else if (need) { for (const u of need) { const a = p.amts.find(a => a.unit === u && !validateRule({ ...r, amt: a }).length); if (a) { amt = a; break; } } }
      if (!amt && d === 'subsidise' && obj && !act) { amt = { n: 1, unit: 'item', ...(p.per && { per: p.per }) }; if (!p.one) guess.push('how much each one gets'); }
      if (!amt && d === 'tax') { amt = { n: 10, unit: 'pct' }; guess.push('the size of the tax'); }
      if (!amt && d === 'bounty') { amt = { n: 2, unit: 'coin' }; guess.push('the size of the reward'); }
      const perone = !amt && p.per && d === 'require' && act && !p.amts.length ? { n: 1, unit: 'item', per: p.per } : null;
      if (fine) { r.do = 'ban'; r.pen = { kind: 'fine', n: fine.n }; f.push('finefortax', 'finefortax|' + act); } else if (amt) { r.amt = { ...amt }; if (d === 'ration' && !r.amt.per) continue; }
      if (who.length) r.who = who; if (at.length) r.at = at;
      if (p.if) r.if = p.if.slice(0, 3);
      if (p.when) { if (C(p, 'onlyw') && d === 'ban' && !C(p, 'neg') && !onlyAts.length) (r.unless ??= []).push({ when: p.when }); else r.when = p.when; }
      if (p.unless.length) r.unless = [...(r.unless ?? []), ...p.unless].slice(0, 4);
      if (d === 'bounty' && !r.if) { const q = p.amts.find(a => a.unit === 'item' && a.n > 1); if (q) { r.if = [{ k: 'qty', op: 'gte', n: q.n }]; f.push('qtyif'); } }
      if (p.pen) r.pen = p.pen; if (p.weeks) r.weeks = p.weeks;
      // features
      const o = f, a = act ?? '-', src = act === null ? 'null' : acts0.includes(act) ? 'tok' : (act === 'open' && acts0.includes('close') || act === 'leave' && stay) ? 'tok' : 'def';
      o.push('d:' + d); for (const c of p.cues) o.push(`d:${d}|${c}`);
      o.push('src:' + src, `src:${src}|${d}`, `da:${d}|${a}`, 'a:' + a); if (src === 'def') o.push(acts0.length ? 'def+other' : 'defonly', `def|${a}|${obj ? 'o' : '-'}`);
      const ix = act && actPos[act] !== undefined ? actPos[act] : obj && objPos[obj] !== undefined ? objPos[obj] : -1;
      if (ix >= 0 && ix < p.tk.length) { const ng = cue(NEG, ix), mu = cue(MUST, ix), af = p.tk.slice(ix + 1, ix + 7).some(t => /^(banned|forbidden|illegal|not|crime|offence|stops?|outlawed)$/.test(t.w)); o.push(`pol:${ng ? 'n' : ''}${mu ? 'm' : ''}${af ? 'a' : ''}|${d}`); }
      if (act && act === main) o.push('mainverb'); else if (main && act !== null) o.push('notmain', 'skip:' + main);
      const un = acts0.filter(x => x !== act && x !== 'own' && !(x === 'close' && act === 'open') && !(x === 'stay' && act === 'leave')); o.push(`unact:${Math.min(un.length, 3)}`);
      for (const c of p.cues) if (c === 'price' || c === 'wage' || c === 'rent' || c === 'stay' || c === 'close' || c === 'gets' || c === 'dead' || c === 'quiet' || c === 'out') o.push(`a:${a}|${c}`);
      o.push(obj ? 'obj' : 'noobj', `${obj ? 'obj' : 'noobj'}|${a}`); const uo = objs0.filter(x => x !== obj && !(x === 'house' && act === 'rent')); o.push(`unobj:${Math.min(uo.length, 3)}`); if (!obj && objs0.length) o.push('dropobj', 'dropobj|' + a);
      if (obj && objs0.length) { if (obj === objs0[0]) o.push('obj1'); if (act && objPos[obj] > (actPos[act] ?? 99)) { o.push('objafter'); if (!p.obj.some(q => q.i > actPos[act] && q.i < objPos[obj])) o.push('objnext'); } if (p.obj.find(q => q.v === obj)?.pre.match(/^(for|with|from|to|by)$/)) o.push('objprep'); } else if (obj) o.push('objinv', 'objinv|' + a);
      const uw = whos.filter(x => !who.includes(x)), us = subj.filter(x => !who.includes(x)); o.push(`unwho:${Math.min(uw.length, 2)}`, `unsubj:${Math.min(us.length, 2)}`); if (us.length) o.push('dropsubj|' + d, 'dropsubj|' + a);
      if (who.length) { o.push(who.every(x => subj.includes(x)) ? 'whosubj' : 'whoother'); if (!who.every(x => subj.includes(x))) o.push(`whoother|${a}`, `whoother|${d}`); if (who === buyers || who.join() === buyers.join()) o.push('buyer|' + a); if (who.length > 1) o.push('whomany'); } else if (whos.length) o.push('dropwho|' + a, 'dropwho|' + d);
      if (!shut) { const ua = ats.filter(x => !at.includes(x)); o.push(`unat:${Math.min(ua.length, 2)}`); if (ua.length) { o.push('dropat|' + d); for (const x of ua) o.push('dropat:' + x, `dropat|${a}`); } if (at.some(x => delivered.has(x))) o.push('atto', 'atto|' + d, 'atto|' + a); if (at.length) for (const x of at) o.push(`at|${a}`, 'at:' + x + '|' + d); } else o.push('shut');
      if (amt) o.push(`u:${amt.unit}|${d}`, `u:${amt.unit}|${a}`, `u:${amt.unit}|${d}|${a}`); else if (p.amts.length) o.push('dropamt', 'dropamt|' + d); if (p.amts.length > 1) o.push('manyamt');
      const g = guess.slice(); if (d === 'subsidise' && !act && !p.amts.length) o.push('giftguess');
      const half = (adjA && uniq(realActs.map(a => a.v)).length > 1 ? 'A' : '') + (adjO ? 'O' : ''); const lists = []; if (adjW && who.length === 1) lists.push('half:who'); if (adjL && at.length === 1 && !shut) lists.push('half:at'); o.push(...lists);
      for (const w of p.words) o.push(`w:${w}|${d}`, `w:${w}|${a}`);
      const base = JSON.parse(JSON.stringify(r)); push([r], half ? [...o, 'half:' + half] : o, g);
      if (perone) push([{ ...structuredClone(base), amt: perone }], [...o, 'perone', p.one ? 'perone|a' : 'perone|none'], g);
      if (act === 'sell' && buyers.length && !who.some(w => buyers.includes(w)) && at === at0) push([{ ...structuredClone(base), act: 'buy', who: buyers }], [...o, 'flipbuy', 'flipbuy|' + d], g);
      // "only bakers may sell bread", "sell fish only at the market"
      if (C(p, 'onlyw') && d === 'ban' && (who.length || at.length || p.if)) {
        if (who.length) { const q = structuredClone(base); delete q.who; (q.unless ??= []).push({ who }); push([q], [...o, 'onlywho', C(p, 'onlylead') ? 'onlywho|lead' : 'onlywho|mid'], g); }
        if (at.length && !shut) { const q = structuredClone(base); delete q.at; (q.unless ??= []).push({ at }); push([q], [...o, 'onlyat', C(p, 'onlylead') ? 'onlyat|lead' : 'onlyat|mid', onlyAts.length ? (at.join() === onlyAts.join() ? 'onlyat|prec' : 'onlyat|notprec') : 'onlyat|x'], g); }
      }
      if (d === 'ban' && C(p, 'mayexc') && p.unless.length < 3) { const q = structuredClone(base); delete q.unless; for (const u of p.unless) Object.assign(q, u); push([q], [...o, 'invert'], g); }
      if (d === 'ban' && act === 'own' && PET.test(obj ?? '') && C(p, 'keptin')) { const q = structuredClone(base), h = q.at ?? ['home']; delete q.at; (q.unless ??= []).push({ at: h }); push([q], [...o, 'petin'], g); }
      // one law, several deeds or several things
      if (who === whoOpts[Math.min(1, whoOpts.length - 1)] || who.length === whos.length) {
        const real = uniq(p.act.filter(x => x.v !== 'own' || acts0.length === 1 || !/^ha/.test(p.tk[x.i].w)).map(x => x.v)).filter(x => x !== 'close' && x !== 'stay');
        if (act === real[0] && real.length > 1 && real.length < 5) push(real.map(x => { const q = { ...structuredClone(base), act: x }; if (NOOBJ.has(x)) delete q.obj; return q; }), [...o, 'xact', 'xact|' + d, adjA ? 'xact|adj' : 'xact|far'], g);
        if (obj === objs0[0] && objs0.length > 1 && objs0.length < 5) push(objs0.map(x => ({ ...structuredClone(base), obj: x })), [...o, 'xobj', 'xobj|' + d, adjO ? 'xobj|adj' : 'xobj|far'], g);
      }
      if (d === 'cap' && amt?.unit === 'coin' && act === 'sell' && !C(p, 'max') && !C(p, 'morepos')) push([base, { ...structuredClone(base), do: 'floor' }], [...o, 'fixedprice'], g);
    }
  }
  const coinA = p.amts.find(a => a.unit === 'coin');
  if (coinA && whos.some(w => w === 'smuggler' || w === 'thief') && (acts0.includes('report') || C(p, 'gets') || C(p, 'reward'))) push([{ do: 'ban', act: whos.includes('smuggler') ? 'smuggle' : 'steal', reward: coinA.n }], ['informer', ...p.cues.map(c => 'informer|' + c)]);
  if (C(p, 'wage') && !p.amts.length && !C(p, 'nobody') && !C(p, 'neg') && !whos.includes('child')) {
    const e = p.pen ? { pen: p.pen } : {}, f = ['payday', p.when?.days ? 'payday|days' : 'payday|-', p.per === 'day' ? 'payday|per' : 'payday|x', ...p.cues.map(c => 'payday|' + c)];
    push([{ do: 'floor', act: 'hire', amt: { n: 1, unit: 'coin', ...(p.per && { per: p.per }) }, ...e }], [...f, 'paywage'], ['how much they must be paid']);
    if (p.when?.days) push([{ do: 'require', act: 'give', obj: 'coin', who: ['employer'], when: { days: p.when.days }, ...e }], [...f, 'paycoin'], []);
  }
  return out;
}

const hash = k => { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
export const dot = (W, f) => { let s = 0; for (const k of f) s += W[k] ?? 0; return s; };
export function rank(p, W) {
  const c = candidates(p); if (!c.length) return c;
  let mx = -1e9; for (const x of c) { x.s = dot(W, x.f); if (x.s > mx) mx = x.s; }
  let z = 0; for (const x of c) z += x.p = Math.exp(x.s - mx); for (const x of c) x.p /= z;
  return c.sort((a, b) => b.s - a.s);
}

// Whole-law readings: the law as one clause, one clause of several, or all the clauses that make sense.
export function readings(text, W) {
  const { whole, parts, cut } = clauses(text); const pw = parse(whole), rw = rank(pw, W), out = [];
  pw.cut = cut; const add = (cs, how, used) => { for (const c of cs) out.push({ ...c, how, used }); };
  add(rw.slice(0, 5), 'whole', [pw]);
  let ps = [pw];
  if (parts.length > 1) {
    let par = null; ps = parts.slice(0, 7).map(t => { const p = parse(t, par); if (p.who.length || p.obj.length) par = p; return p; });
    const rs = ps.map(p => rank(p, W));
    rs.forEach((r, i) => add(r.slice(0, 3), i ? 'later' : 'first', [ps[i]]));
    const good = rs.map((r, i) => [r[0], ps[i]]).filter(([c]) => c && c.f.some(k => k === 'src:tok' || k === 'src:null') && c.s > 0);
    if (good.length > 1 && good.length < 5) { const rules = []; for (const [c] of good) for (const r of c.rules) if (!rules.some(q => JSON.stringify(q) === JSON.stringify(r))) rules.push(r); if (rules.length <= 4) out.push({ rules, f: good.flatMap(g => g[0].f), s: good.reduce((a, g) => a + g[0].s, 0) / good.length, p: Math.min(...good.map(g => g[0].p)), guess: good.flatMap(g => g[0].guess), how: 'all', used: good.map(g => g[1]) }); }
  }
  for (const o of out) o.v = judge(o, pw, ps, out);
  return { pw, ps, out };
}
// Content words of a clause that the rules do not account for. Also what the clerk strikes through.
const PLAIN = /^(have|has|having|had|caught|catch|dead|found|make|made|work|works|trade|<\w+>)$/;
export function leftover(rules, p) {
  const v = new Set(); for (const r of rules) { for (const s of [r, ...(r.unless ?? [])]) { s.who?.forEach(x => v.add('who' + x)); s.at?.forEach(x => v.add('at' + x)); for (const c of s.if ?? []) if (c.obj) v.add('obj' + c.obj); } if (r.act) v.add('act' + r.act); if (r.obj) v.add('obj' + r.obj); if (r.act === 'open') v.add('actclose'); if (r.act === 'leave' || r.at?.includes('home')) v.add('actstay').add('actleave'); if (r.act === 'rent') v.add('objhouse'); if (r.act === 'hire') v.add('whoworker').add('whoemployer'); if (r.act === 'light') v.add('objcandle').add('objlamp'); if (r.pen) v.add('actown'); }
  const out = []; for (const t of p.tk) { if (t.unk) { out.push(t.w); continue; } if (!t.tags.length || PLAIN.test(t.w) || t.tags.some(([a, b]) => b === 'everyone' || v.has(a + b))) continue; out.push(t.w); }
  return out;
}
const buck = (n, m) => Math.min(n, m);
// Evidence on whether a reading is fair. Everything that was heard but not used counts against it.
function judge(o, pw, ps, all) {
  const v = {}, set = (k, x = 1) => { if (x) v[k] = (v[k] ?? 0) + x; }, r = o.rules[0], u = o.used, sum = k => u.reduce((a, p) => a + (p[k]?.length ?? 0), 0);
  const F = new Set(o.f), n = Math.max(3, pw.tk.length);
  set('bias'); set('how:' + o.how); set('p', o.p); set('s', Math.max(-3, Math.min(6, o.s)) / 3); set('nr:' + Math.min(o.rules.length, 3)); set('do:' + r.do); set('src:' + (F.has('src:tok') ? 'tok' : F.has('src:null') ? 'null' : 'def')); set(`do:${r.do}|` + (F.has('src:tok') ? 'tok' : 'def'));
  if (F.has('mainverb')) set('mainverb'); for (const k of ['objinv', 'dropobj', 'dropamt', 'manyamt', 'giftguess', 'invert', 'petin', 'payday', 'qtyif', 'half:A', 'half:O', 'half:AO', 'half:who', 'half:at', 'xact|far', 'xobj|far', 'atto', 'xact', 'xobj', 'onlywho', 'onlyat', 'fixedprice', 'def+other', 'objprep', 'whoother']) if (F.has(k)) set(k);
  for (const k of ['unact', 'unobj', 'unwho', 'unsubj', 'unat']) for (let i = 1; i < 4; i++) if (F.has(`${k}:${i}`)) set(k, i);
  const unk = u.reduce((a, p) => a + p.unk.length, 0), outUnk = Math.max(0, pw.unk.length - unk);
  set('unk', buck(unk, 4)); set('unk0', unk === 0); set('unkfrac', unk / n); set('outunk', buck(outUnk, 6) / 2); set('len', Math.min(n, 60) / 20); set('long', n > 25);
  // an unknown word in the place of the main verb, the thing or the subject
  for (const p of u) { const vi = p.mod >= 0 ? p.mod : p.tk.findIndex(t => /^(no|not|never|ban|stop|nobody|every)$/.test(t.w)); const nx = p.tk.slice(vi + 1).find(t => !/^(not|be|to|been|only|all|always|the|a|an|any|their|his|<\w+>)$/.test(t.w));
    if (nx?.unk) set('unkverb'); if (nx?.tags.some(t => t[0] === 'bad') && !nx.tags.some(t => t[0] === 'act')) set('badverb');
    if (vi > 0 && p.tk.slice(0, vi).some(t => t.unk)) set('unksubj'); if (vi > 0 && p.tk.slice(0, vi).some(t => t.tags.some(x => x[1] === 'alien'))) set('aliensubj');
    set('lostexc', p.lostExc); set('excleft', buck(p.excLeft ?? 0, 3)); set('exc', p.unless.length > 0); set('soft', p.soft.length); set('cut', p.cut?.length ?? 0); set('guess', p.guess.length); set('big', !!p.big); set('inh', !!p.inh); set('inhO', !!p.inhO); set('if', !!p.if);
    if (/\b(if|when|where|until|once|before|after|provided|so that|as long as|because)\b/.test(p.s)) set('subord'); if (/\b(than|as)\b/.test(p.s) && !p.amts.length) set('than'); }
  const lf = u.flatMap(p => leftover(o.rules, p)), la = o.how === 'whole' ? lf : leftover(o.rules, pw), cont = pw.tk.filter(t => t.unk || t.tags.length).length || 1;
  set('left0', !lf.length); set('left1', lf.length === 1); set('left', buck(lf.length, 5) / 2); set('leftall', buck(la.length, 8) / 3); set('leftfrac', la.length / cont); set('clean', !la.length && !u.some(p => p.guess.length || p.lostExc || p.excLeft || p.odd || p.soft.length)); set('cleanwhole', !la.length && o.how === 'whole' && F.has('src:tok') && !pw.odd && !pw.lostExc && !pw.excLeft);
  const kinds = new Set(u.flatMap(p => p.bad.map(b => b.v))), all_ = new Set(pw.bad.map(b => b.v)); for (const k of all_) set((kinds.has(k) ? 'bad:' : 'outbad:') + k); set('nbad', buck(sum('bad'), 4));
  for (const c of ['wage', 'price', 'rent', 'free', 'gets', 'nothave', 'excess', 'close', 'stay', 'may', 'imper', 'neg', 'must', 'banw', 'pen']) if (pw.cues.includes(c)) set('c:' + c);
  const other = all.find(x => x !== o && JSON.stringify(x.rules) === JSON.stringify(o.rules)); set('agree', !!other);
  const unused = ps.filter(q => !u.includes(q) && o.how !== 'whole'); set('dropnum', unused.some(q => q.amts.length)); set('dropmodal', buck(unused.filter(q => q.mod >= 0).length, 2)); set('dropexc', unused.some(q => q.unless.length || q.when)); set('odd', buck(u.reduce((a, q) => a + (q.odd ?? 0), 0), 2));
  if (o.how === 'whole' && ps.length > 1) { set('cross'); set('crosswhen', ps.filter(q => q.when).length > 1); set('crossamt', ps.filter(q => q.amts.length).length > 1); set('crossact', ps.filter(q => q.act.length).length > 1); }
  if (ps.length > 1) set('parts', buck(ps.length - u.length, 4));
  set(`act:${r.act ?? '-'}`); for (const w of pw.words) set('W:' + w);
  return v;
}
export const vdot = (B, v) => { let s = 0; for (const k in v) s += (B[k] ?? 0) * v[k]; return s; };
export const sig = x => 1 / (1 + Math.exp(-x));
