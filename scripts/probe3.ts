import { compileAndRun } from "../src/compiler/index.ts";
for (const v of ["FFH", "ABCH", "1AH", "FFFH", "7FH", "0ABCH"]) {
  const code = `program var\n  dim h int\nbegin\n  h as ${v};\n  write(h)\nend.`;
  const out = compileAndRun(code, []);
  const errs = out.allErrors.map(e => `${e.phase}: ${e.message.slice(0,50)}`);
  console.log(`${v.padEnd(8)} ${errs.length ? "ОШИБКА: " + errs[0] : "ok"}`);
}
