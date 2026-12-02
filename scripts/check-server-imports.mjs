// Vercel runs api/ and server/ as native ES modules: every relative import must end in .js.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const bad = [];
const walk = (d) => readdirSync(d).forEach((f) => {
  const p = join(d, f);
  if (statSync(p).isDirectory()) return walk(p);
  if (!p.endsWith(".ts")) return;
  readFileSync(p, "utf8").split("\n").forEach((l, i) => {
    const m = l.match(/from\s+["'](\.{1,2}\/[^"']+)["']/);
    if (m && !m[1].endsWith(".js")) bad.push(`${p}:${i + 1} ${m[1]}`);
  });
});
["api", "server"].forEach(walk);
if (bad.length) { console.error("Relative imports without .js:\n" + bad.join("\n")); process.exit(1); }
