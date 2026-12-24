// Weeks that must never change by accident: 18 hashes, six statute books on three towns, two weeks each, as the town lived them on
// 24 December before mends came in (w4-mend). A change that is meant: say so in the report, then  node tests/town/same.test.mjs --write
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { forkTown } from '../../game/sim/engine.js';
import { breeders, lawsOf, quiet } from '../law/proof.mjs';

const FILE = new URL('./same.json', import.meta.url), BOOKS = {
  'no law': [], 'the old bounty': ['bounty surrender rat amt=2c'], 'a cat and a bucket in every house': ['require own cat amt=1i#household', 'require own bucket amt=1i#household'],
  'no ale, no breeding': ['ban sell ale', 'ban breed rat pen=fine:10'], 'prices and hours': ['cap sell bread amt=1c', 'ban noise h=20-0 pen=fine:100', 'cap buy wood amt=1i/day'],
  'geese, reports and rents': ['bounty surrender goose amt=6c', 'bounty report amt=5s', 'cap rent house amt=12c'] };
const all = () => Object.fromEntries(Object.entries(BOOKS).map(([name, book]) => [name, [1, 2, 3].map((seed) => {
  const t = forkTown((name === 'the old bounty' ? breeders : quiet)(seed)); t.enact(book.flatMap((s, i) => lawsOf(s, `L${i + 1}`, t).laws)); return t.run(2).hash(); })]));
if (process.argv.includes('--write')) writeFileSync(FILE, `${JSON.stringify(all(), null, 1)}\n`);
else test('18 weeks without the new laws are the weeks they were', () => assert.deepEqual(all(), JSON.parse(readFileSync(FILE, 'utf8'))));
