import { PROGRAM_PRESETS } from "../src/compiler/presets.ts";
console.log("всего программ:", PROGRAM_PRESETS.length);
const hard = PROGRAM_PRESETS.filter(p => p.id.startsWith("hard-"));
console.log("сложных:", hard.length);
const ids = new Set(PROGRAM_PRESETS.map(p => p.id));
console.log("id уникальны:", ids.size === PROGRAM_PRESETS.length);
for (const p of hard.slice(0, 3)) console.log("  ", p.id, "|", p.title);
