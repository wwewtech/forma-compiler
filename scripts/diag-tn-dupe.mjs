import { formatTnMachineRepresentation } from '../src/compiler/tables';
const r = formatTnMachineRepresentation({ lexeme: '101B', kind: 'bin', dataType: 'int', value: 5 });
console.log('lexeme:', JSON.stringify(r.lexemeInParens));
console.log('проблема: лексема уже выводится как entry.lexeme, и ещё раз в скобках');
console.log('решение: убрать отдельный вывод entry.lexeme, оставить только скобки');
