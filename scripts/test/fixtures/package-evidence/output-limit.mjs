import { writeFileSync, writeSync } from "node:fs";

writeFileSync(process.argv[2], String(process.pid));
writeSync(1, "x".repeat(4096));
setInterval(() => {}, 1000);
