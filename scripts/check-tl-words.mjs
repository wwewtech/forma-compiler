import { TW_TABLE, TL_TABLE } from '../src/compiler/tables';
const wordDelims = TL_TABLE.filter(d => /^[a-z]+$/i.test(d));
console.log(`TL_TABLE всего: ${TL_TABLE.length}`);
console.log(`алфавитные в TL_TABLE: ${wordDelims.length} — ${JSON.stringify(wordDelims)}`);
console.log('');
console.log(`TW_TABLE: ${TW_TABLE.length} — ${JSON.stringify([...TW_TABLE])}`);
console.log('');
const hlWords = new Set([...TW_TABLE, ...wordDelims]);
console.log(`ИТОГО слов для подсветки: ${hlWords.size}`);
console.log(`  = TW ${TW_TABLE.length} + алфавитные TL ${wordDelims.length}`);
console.log('');

// Проверяем: покрывает ли это текущие 23 слова подсветки
const current = ['program','var','dim','begin','end','if','then','else','for','to','do','while','read','write','as','and','or','not','int','float','bool','true','false'];
const newSet = [...hlWords];
const onlyNew = newSet.filter(w => !current.includes(w));
const onlyCurrent = current.filter(w => !newSet.includes(w));
console.log(`текущий набор подсветки: ${current.length} слов`);
console.log(`новый набор (TW + алфавитные TL): ${newSet.length} слов`);
console.log(`в новом, но не в текущем: ${JSON.stringify(onlyNew)}`);
console.log(`в текущем, но не в новом: ${JSON.stringify(onlyCurrent)}`);
console.log('');
console.log(newSet.length === current.length && onlyNew.length === 0 && onlyCurrent.length === 0
  ? 'НАБОРЫ ИДЕНТИЧНЫ — замена безопасна'
  : 'НАБОРЫ РАЗЛИЧАЮТСЯ');
