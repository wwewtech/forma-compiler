import { compileAndRun } from "../src/compiler/index.ts";
import { HARD_PROGRAMS } from "../src/compiler/hard-programs.ts";

let ok = 0, failed = [];
for (const p of HARD_PROGRAMS) {
  try {
    const out = compileAndRun(p.code, p.defaultInputs);
    const errs = out.allErrors.map(e => `${e.phase}:${e.message}`);
    if (errs.length) failed.push({ id: p.id, title: p.title, errors: errs.slice(0, 2) });
    else ok++;
  } catch (e) {
    failed.push({ id: p.id, title: p.title, errors: [`crash: ${String(e).slice(0, 100)}`] });
  }
}
console.log(`прошли: ${ok}/${HARD_PROGRAMS.length}`);
for (const f of failed) console.log(`\n  ${f.id}\n    ${f.title}\n    ${f.errors.join("\n    ")}`);
