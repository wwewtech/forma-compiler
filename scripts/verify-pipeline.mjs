import { tokenize } from '../src/compiler/lexer';
import { compileAndRun } from '../src/compiler';

// Состояние cs: можно ли наблюдать снаружи?
console.log('=== ЕСТЬ ЛИ СОСТОЯНИЕ cs В РЕЗУЛЬТАТЕ ===');
const r = tokenize('program var');
console.log('ключи LexerResult:', Object.keys(r));

// Остановка конвейера
console.log('\n=== КОНВЕЙЕР ПРИ ОШИБКЕ ЛА ===');
const c = compileAndRun('program var dim a int begin a as 1 @ end.', []);
console.log('всего ошибок:', c.allErrors.length);
console.log('лексер ошибок:', c.lexer.errors.length, 'токенов:', c.lexer.tokens.length);
console.log('parser.parseTree:', c.parser.parseTree === null ? 'null' : 'есть');
console.log('parser.errors:', c.parser.errors.length);
console.log('semantic.errors:', c.semantic.errors.length);
console.log('poliz:', c.poliz === null ? 'null (этап не выполнялся)' : 'есть');
console.log('interpreter:', c.interpreter === null ? 'null' : 'есть');

console.log('\n=== КОНВЕЙЕР ПРИ ОШИБКЕ СиА ===');
const c2 = compileAndRun('program var dim a int begin a as ; end.', []);
console.log('ошибок:', c2.allErrors.map(e => e.code));
console.log('poliz:', c2.poliz === null ? 'null' : 'есть');

console.log('\n=== КОНВЕЙЕР ПРИ ОШИБКЕ СеА ===');
const c3 = compileAndRun('program var dim a int begin b as 1 end.', []);
console.log('ошибок:', c3.allErrors.map(e => e.code));
console.log('poliz:', c3.poliz === null ? 'null' : 'есть');
console.log('интерпретатор выполнился:', c3.interpreter !== null);
