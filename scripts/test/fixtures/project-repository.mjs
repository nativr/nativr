// Loaded only by the CLI test child. Serve a flat, temporary source repository without a socket.
import { readFile } from "node:fs/promises";

globalThis.fetch = async (input) => {
  const url = new URL(input instanceof Request ? input.url : input);
  const file = /^\/src\/contrib\/([\w.-]+)$/u.exec(url.pathname)?.[1];
  if (url.origin !== "https://packages.example.test" || !file || file === "." || file === "..")
    throw new Error("Unexpected repository request.");
  return new Response(await readFile(file));
};
