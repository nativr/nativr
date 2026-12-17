import { writeSync } from "node:fs";

writeSync(1, "owned π output");
writeSync(2, "owned diagnostic");
process.exitCode = Number(process.argv[2]);
