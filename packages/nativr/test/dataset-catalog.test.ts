import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";

import { createR } from "../src/index.js";

it("loads the exact public object set for each bundled dataset topic", async () => {
  const audit = JSON.parse(
    await readFile(
      new URL("../../../compatibility/gnu-r/linux-audit.json", import.meta.url),
      "utf8",
    ),
  ) as { datasets: { name: string; topic: string }[] };
  const runtime = await createR({
    execution: "inline",
    assets: {
      treeSitterRuntimeWasm: new URL("../../parser/assets/web-tree-sitter.wasm", import.meta.url),
      rGrammarWasm: new URL("../../parser/assets/tree-sitter-r.wasm", import.meta.url),
    },
  });
  try {
    const labels = (await runtime.eval('data(package = "datasets")$results[, "Item"]')) as string[];
    const topics = new Map<string, string[]>();
    for (const label of labels) {
      const entry = audit.datasets.find(
        ({ name, topic }) => label === (name === topic ? name : `${name} (${topic})`),
      );
      if (!entry) throw new Error("Unexpected dataset label " + label);
      const names = topics.get(entry.topic) ?? [];
      topics.set(entry.topic, [...names, entry.name]);
    }
    expect(topics.size).toBeGreaterThan(0);
    for (const [topic, names] of topics) {
      const expected = audit.datasets
        .filter((entry) => entry.topic === topic)
        .map((entry) => entry.name)
        .sort();
      expect(names.sort(), topic).toEqual(expected);
      // Each evaluation has its own step budget and a fresh loading target.
      const loaded = await runtime.eval(`
        local({
          target <- new.env()
          data(list = ${JSON.stringify(topic)}, package = "datasets", envir = target)
          ls(target, all.names = TRUE)
        })
      `);
      expect(Array.isArray(loaded) ? (loaded as string[]).slice().sort() : [loaded], topic).toEqual(
        expected,
      );
    }
  } finally {
    await runtime.dispose();
  }
}, 60000);
