import { PROGRAM_PRESETS } from '../src/compiler/presets';
console.log(`PROGRAM_PRESETS всего: ${PROGRAM_PRESETS.length}`);
const byCat = {};
for (const p of PROGRAM_PRESETS) { byCat[p.category] = (byCat[p.category] ?? 0) + 1; }
console.log(`по категориям: ${JSON.stringify(byCat)}`);
console.log('');
console.log('id начинающиеся с valid-:', PROGRAM_PRESETS.filter(p => p.id.startsWith('valid-')).length);
console.log('id начинающиеся с err-:', PROGRAM_PRESETS.filter(p => p.id.startsWith('err-')).length);
console.log('id равный minimal-derivation:', PROGRAM_PRESETS.filter(p => p.id === 'minimal-derivation').length);
console.log('id начинающиеся с hard-:', PROGRAM_PRESETS.filter(p => p.id.startsWith('hard-')).length);
