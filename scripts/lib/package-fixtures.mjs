// Test fixtures are bytes. Only the entrypoint selected by the test runner is decoded as R.
export function selectTestFixtures(files) {
  return files
    .filter((file) => file.path.startsWith("tests/") && !/\.Rout\.save$/iu.test(file.path))
    .map((file) => ({ path: file.path.slice(6), data: file.data }));
}

// Apply the same path and size checks to the native working directory and the virtual one.
// Check the complete set first so a conflicting later name never partially mounts a suite.
export function validatePackageFixtures(files) {
  if (files.length > 10_000) throw new Error("Too many package fixture files.");
  const paths = new Set();
  const directories = new Map();
  const keyFor = (name) => (process.platform === "win32" ? name.toLowerCase() : name);
  let totalBytes = 0;
  for (const file of files) {
    const parts = typeof file.path === "string" ? file.path.split("/") : [];
    if (
      !parts.length ||
      parts.length > 32 ||
      parts.some(
        (part) =>
          !part ||
          part === "." ||
          part === ".." ||
          /[\\:\p{Cc}<>"|?*]|[. ]$/u.test(part) ||
          /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/iu.test(part),
      ) ||
      !(file.data instanceof Uint8Array)
    )
      throw new Error("Package fixtures require canonical relative paths and byte data.");
    const key = keyFor(file.path);
    if (paths.has(key) || directories.has(key))
      throw new Error(`Duplicate or conflicting fixture path: ${file.path}`);
    let directory = "";
    for (const part of parts.slice(0, -1)) {
      directory = directory ? directory + "/" + part : part;
      const parent = keyFor(directory);
      if (paths.has(parent) || (directories.has(parent) && directories.get(parent) !== directory))
        throw new Error(`Conflicting fixture path: ${file.path}`);
      directories.set(parent, directory);
    }
    paths.add(key);
    totalBytes += file.data.byteLength;
    if (totalBytes > 256 * 1024 * 1024) throw new Error("Package fixture files exceed 256 MiB.");
  }
  return directories.values();
}

/** Prepare a fresh NativR session without placing temporary bindings in the R workspace. */
export async function preparePackageDirectory(runtime, files) {
  const directories = validatePackageFixtures(files);
  await runtime.eval(
    'dir.create(file.path(tempdir(), "package-check"), recursive = TRUE); setwd(file.path(tempdir(), "package-check")); invisible(NULL)',
  );
  for (const directory of directories) {
    if (!(await runtime.call("dir.create", directory)))
      throw new Error(`Cannot create fixture directory '${directory}'.`);
  }
  for (const file of files) {
    // Preserve subarray bounds and do not transfer or detach the original fixture buffer.
    await runtime.call(
      "writeBin",
      { __nativr__: "raw", bytes: Uint8Array.from(file.data) },
      file.path,
    );
    const copied = await runtime.call("readBin", file.path, "raw", file.data.byteLength + 1);
    if (copied?.__nativr__ !== "raw" || !Buffer.from(copied.bytes).equals(file.data))
      throw new Error(`Fixture '${file.path}' failed byte verification.`);
  }
}
