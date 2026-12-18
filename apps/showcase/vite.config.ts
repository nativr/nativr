import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

interface StatusFile {
  readonly targetRVersion: string;
  readonly nativrVersion: string;
  readonly semanticProfileVersion: string;
  readonly evidence: {
    readonly checkedInConformanceCases: number;
    readonly recursiveOracleV2Cases: number;
  };
  readonly nameInventory: {
    readonly gnuRNameOverlaps: number;
    readonly referenceCoreCallableNames: number;
  };
  readonly packageCorpus: { readonly total: number };
}

// The status block reports the checked-in compatibility ledger of the commit being built.
const status = JSON.parse(
  readFileSync(new URL("../../compatibility/status.json", import.meta.url), "utf8"),
) as StatusFile;
const siteStatus = {
  rVersion: status.targetRVersion,
  version: status.nativrVersion,
  profile: status.semanticProfileVersion,
  cases: status.evidence.checkedInConformanceCases,
  oracleCases: status.evidence.recursiveOracleV2Cases,
  names: status.nameInventory.gnuRNameOverlaps,
  referenceNames: status.nameInventory.referenceCoreCallableNames,
  packages: status.packageCorpus.total,
};

// Built pages carry a strict policy: no inline script or style, no third-party origins, and Wasm
// compilation only for the runtime's own modules. The dev server injects inline styles, so it is
// added to production builds only.
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

const strictPolicy: Plugin = {
  name: "nativr-showcase-csp",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: contentSecurityPolicy },
      injectTo: "head-prepend",
    },
  ],
};

export default defineConfig({
  base: "./",
  plugins: [strictPolicy],
  define: { __NATIVR_SITE_STATUS__: JSON.stringify(siteStatus) },
  server: { host: "127.0.0.1", port: 4174, strictPort: true },
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
  build: { target: "es2022", sourcemap: true },
});
