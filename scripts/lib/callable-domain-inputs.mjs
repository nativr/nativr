import { readFile } from "node:fs/promises";
import path from "node:path";

const sourcePaths = {
  profiles: "compatibility/profiles.json",
  capabilities: "docs/compatibility-manifest.json",
  foundation: "conformance/cases/foundation.json",
  oracleV2: "conformance/cases/oracle-v2.json",
  domains: "compatibility/semantic-domains.json",
  annotations: "compatibility/callable-domain-annotations.json",
};

/** Bind the combined reference and exact UTF-8 bytes of the other inputs. */
export async function readCallableDomainSources(root, surface) {
  return {
    surface: JSON.stringify(surface),
    ...Object.fromEntries(
      await Promise.all(
        Object.entries(sourcePaths).map(async ([key, file]) => [
          key,
          await readFile(path.join(root, file), "utf8"),
        ]),
      ),
    ),
  };
}
