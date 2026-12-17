/** Cache the same-origin application shell only after an explicit user request. */
export function setupOffline(button: HTMLButtonElement, status: HTMLElement): void {
  if (import.meta.env.DEV || !navigator.serviceWorker || !globalThis.isSecureContext) {
    button.disabled = true;
    status.textContent = "Offline setup needs a secure production build.";
    return;
  }
  const ready = () => {
    status.textContent = "App saved. Reopen the same project file offline.";
    button.textContent = "Update offline app";
  };
  if (navigator.serviceWorker.controller?.scriptURL.includes("/offline.js?build=")) ready();
  button.addEventListener("click", () => {
    button.disabled = true;
    status.textContent = "Saving app assets…";
    void save()
      .then(ready, () => {
        status.textContent = "Could not save the app. Check your connection and available storage.";
      })
      .finally(() => {
        button.disabled = false;
      });
  });
}

async function save(): Promise<void> {
  const response = await fetch("./offline-assets.json", { cache: "no-store" });
  if (!response.ok) throw new Error("Offline manifest unavailable.");
  const manifest = await response.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", manifest));
  const build = Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const url = new URL("./offline.js?build=" + build, location.href);
  const registration = await navigator.serviceWorker.register(url);
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  if (!worker || worker.scriptURL !== url.href) throw new Error("Unexpected offline worker.");
  await new Promise<void>((resolve, reject) => {
    const changed = () => {
      if (worker.state === "activated") resolve();
      else if (worker.state === "redundant") reject(new Error("Offline setup failed."));
      else return;
      worker.removeEventListener("statechange", changed);
    };
    worker.addEventListener("statechange", changed);
    changed();
  });
}
