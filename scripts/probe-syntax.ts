import { compileAndRun } from "../src/compiler/index.ts";
// Проверяем, какой синтаксис циклов понимает парсер
const tests = {
  "for с begin": "program var\n  dim i int\nbegin\n  for i as 1 to 3 do begin\n    write(i)\n  end\nend.",
  "for без begin": "program var\n  dim i int\nbegin\n  for i as 1 to 3 do\n    write(i)\nend.",
  "while с begin": "program var\n  dim i int\nbegin\n  i as 0;\n  while i < 3 do begin\n    write(i);\n    i as i + 1\n  end\nend.",
  "while без begin": "program var\n  dim i int\nbegin\n  i as 0;\n  while i < 3 do\n    i as i + 1;\n  write(i)\nend.",
  "hex FFF": "program var\n  dim h int\nbegin\n  h as 0FFF;\n  write(h)\nend.",
  "hex 0x": "program var\n  dim h int\nbegin\n  h as 1A;\n  write(h)\nend.",
};
for (const [name, code] of Object.entries(tests)) {
  const out = compileAndRun(code, []);
  const errs = out.allErrors.map(e => `${e.phase}:${e.message.slice(0, 60)}`);
  console.log(`${name.padEnd(16)} ${errs.length ? "ОШИБКА: " + errs[0] : "ok"}`);
}
