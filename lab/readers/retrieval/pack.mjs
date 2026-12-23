// Writes data.mjs: the example bank as ready-made features. node pack.mjs
import fs from 'node:fs';
import { packBank } from './core.mjs';
import { bankLines } from './bank.mjs';
const d = packBank(bankLines()); fs.writeFileSync(new URL('./data.mjs', import.meta.url), '// Built by pack.mjs from bank.txt and templates.txt.\nexport default ' + JSON.stringify(d) + ';\n'); console.log(d.n, 'examples', d.rows.split('\n').length, 'distinct');
