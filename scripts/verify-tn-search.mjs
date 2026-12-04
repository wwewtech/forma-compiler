/** Строгая проверка п.16: машинное представление TN и алгоритм поиска. */
import { tokenize } from '../src/compiler/lexer';
import { TW_TABLE, TL_TABLE, TW_SORTED_INDEX, TL_SORTED_INDEX, lookTW, lookTL } from '../src/compiler/tables';

const line = (t) => console.log(`\n${'='.repeat(66)}\n${t}\n${'='.repeat(66)}`);

// ═══ 1. Что есть в NumberEntry ═══
line('1. СОСТАВ ЗАПИСИ TN (NumberEntry)');
{
  const r = tokenize('program var dim a int dim f float begin a as 101B; a as 17O; a as 42; a as 1AH; f as 2.5 end.');
  console.log('записей в TN:', r.tn.length);
  console.log('поля одной записи:', Object.keys(r.tn[0]));
  console.log('полный дамп:');
  r.tn.forEach((e) => console.log('  ' + JSON.stringify(e)));
  const hasMachine = r.tn.some((e) => 'bits' in e || 'hex' in e || 'binary' in e || 'machine' in e);
  console.log('\nесть ли поле машинного представления:', hasMachine ? 'ДА' : 'НЕТ');
  console.log('toString(16) для значения:', r.tn.map((e) => `${e.lexeme} -> 0x${e.value.toString(16)}`).join(', '));
}

// ═══ 2. Поиск: бинарный или линейный ═══
line('2. ПОИСК В TW/TL: алгоритм');
{
  console.log('TW_SORTED_INDEX отсортирован:',
    TW_SORTED_INDEX.every((e, i, a) => i === 0 || a[i - 1].key <= e.key) ? 'ДА' : 'НЕТ');
  console.log('TL_SORTED_INDEX отсортирован:',
    TL_SORTED_INDEX.every((e, i, a) => i === 0 || a[i - 1].key <= e.key) ? 'ДА' : 'НЕТ');
  console.log('\nTW_SORTED_INDEX порядок:', TW_SORTED_INDEX.map((e) => `${e.key}(${e.code})`).join(' '));
  console.log('\nисходный TW_TABLE порядок отличается от индекса:',
    TW_TABLE.map((w, i) => `${w}(${i + 1})`).join(' ') !== TW_SORTED_INDEX.map((e) => `${e.key}(${e.code})`).join(' ') ? 'ДА' : 'НЕТ');

  // Считаем число сравнений: оборачиваем массив в Proxy
  console.log('\n=== ЗАМЕР ЧИСЛА СРАВНЕНИЙ ===');
  const countComparisons = (idx, target) => {
    let n = 0;
    const proxy = new Proxy(idx, {
      get(obj, prop) {
        if (prop === 'length') return obj.length;
        const v = obj[prop];
        if (typeof prop === 'string' && /^\d+$/.test(prop)) {
          return new Proxy(v, {
            get(o, p) {
              if (p === 'key') n++;
              return o[p];
            },
          });
        }
        return v;
      },
    });
    // повторяем логику binarySearchCode из tables.ts
    let lo = 0, hi = proxy.length - 1, found = 0;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const midKey = proxy[mid].key;
      if (midKey === target) { found = proxy[mid].code; break; }
      if (midKey < target) lo = mid + 1; else hi = mid - 1;
    }
    return { found, n };
  };

  for (const w of ['true', 'false', 'program', 'write', 'int']) {
    const { found, n } = countComparisons(TW_SORTED_INDEX, w);
    console.log(`  TW «${w}»: код ${found}, сравнений ${n}`);
  }
  for (const d of ['as', '\n', ',', 'not']) {
    const { found, n } = countComparisons(TL_SORTED_INDEX, d);
    console.log(`  TL «${JSON.stringify(d)}»: код ${found}, сравнений ${n}`);
  }

  console.log('\nдля сравнения — сколько было бы при линейном переборе:');
  console.log(`  TW: от 1 до ${TW_TABLE.length} сравнений (в среднем ${((TW_TABLE.length + 1) / 2).toFixed(1)})`);
  console.log(`  TL: от 1 до ${TL_TABLE.length} сравнений (в среднем ${((TL_TABLE.length + 1) / 2).toFixed(1)})`);
  console.log(`  log2(${TW_TABLE.length}) = ${Math.log2(TW_TABLE.length).toFixed(2)}, log2(${TL_TABLE.length}) = ${Math.log2(TL_TABLE.length).toFixed(2)}`);
}

// ═══ 3. Метод объекта Map: есть ли хеш-таблица ═══
line('3. ХЕШ-ТАБЛИЦЫ В ЛЕКСЕРЕ');
{
  const fs = await import('node:fs');
  const text = fs.readFileSync('src/compiler/lexer.ts', 'utf8');
  const maps = [...text.matchAll(/new Map<[^>]+>\(\)/g)].map((m) => m[0]);
  console.log('Map в lexer.ts:', JSON.stringify([...new Set(maps)]));
  console.log('назначение: tnMap (дедупликация TN), tiMap (дедупликация TI)');
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    if (l.includes('tnMap.get') || l.includes('tiMap.get') || l.includes('new Map')) {
      console.log(`  L${i + 1}: ${l.trim()}`);
    }
  });
}
