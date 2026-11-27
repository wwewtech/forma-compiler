import { compileAndRun } from "../src/compiler/index.ts";
// Проверяем HEX с суффиксом H и вложенные конструкции через ;
const tests = {
  "hex FFFH": "program var\n  dim h int\nbegin\n  h as FFFH;\n  write(h)\nend.",
  "hex 1AH": "program var\n  dim h int\nbegin\n  h as 1AH;\n  write(h)\nend.",
  "вложенные for через ;": "program var\n  dim i, j int\nbegin\n  for i as 1 to 2 do\n    for j as 1 to 2 do\n      write(i * j)\nend.",
  "while внутри for": "program var\n  dim i, k int\nbegin\n  for i as 1 to 2 do\n    while k < 2 do\n      k as k + 1;\n  write(k)\nend.",
  "if с begin внутри": "program var\n  dim x int\nbegin\n  x as 1;\n  if x > 0 then begin\n    x as 2;\n    write(x)\n  end\nend.",
  "if then без begin": "program var\n  dim x int\nbegin\n  x as 1;\n  if x > 0 then\n    write(x)\n  else\n    write(0)\nend.",
};
for (const [name, code] of Object.entries(tests)) {
  const out = compileAndRun(code, []);
  const errs = out.allErrors.map(e => `${e.phase}:${e.message.slice(0, 70)}`);
  console.log(`${name.padEnd(22)} ${errs.length ? "ОШИБКА: " + errs[0] : "ok"}`);
}
