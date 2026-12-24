import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const files = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && f.name !== "sw.js")
  .map((f) => (f.parentPath + "/" + f.name).replaceAll("\\", "/").slice(4));
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync("dist" + f));
const worker = readFileSync("scripts/worker.js", "utf8");
writeFileSync(
  "dist/sw.js",
  "const assets=" +
    JSON.stringify(files) +
    ', version="gymprogress-' +
    hash.update(worker).digest("hex").slice(0, 16) +
    '";\n' +
    worker,
);
