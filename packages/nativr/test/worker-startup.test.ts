import { PROTOCOL_VERSION, type WorkerRequest } from "@nativr/protocol";
import { afterEach, expect, it, vi } from "vitest";

import { createR } from "../src/index.js";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// A stalled asset fetch never sends ready. Allow the first Worker to start for recovery tests.
function stallStartup(firstReady: boolean) {
  vi.useFakeTimers();
  const workers: TestWorker[] = [];
  class TestWorker extends EventTarget {
    readonly terminate = vi.fn();
    readonly requests: string[] = [];

    public constructor() {
      super();
      workers.push(this);
    }

    public postMessage(request: WorkerRequest) {
      this.requests.push(request.kind);
      if (
        firstReady &&
        this === workers[0] &&
        (request.kind === "init" || request.kind === "dispose")
      ) {
        const data = {
          protocolVersion: PROTOCOL_VERSION,
          id: request.id,
          kind: "success",
          payload: { kind: request.kind === "init" ? "ready" : "void" },
        };
        this.dispatchEvent(new MessageEvent("message", { data }));
      }
    }
  }
  vi.stubGlobal("Worker", TestWorker);
  return workers;
}

it("terminates a stalled initial Worker exactly once without attempting a restart", async () => {
  const workers = stallStartup(false);
  const failed = expect(createR({ timeoutMs: 20 })).rejects.toMatchObject({ code: "NRL4006" });
  await vi.advanceTimersByTimeAsync(20);
  await failed;
  expect(workers).toHaveLength(1);
  expect(workers[0]?.terminate).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it("cancels the request timer when postMessage throws", async () => {
  const workers = stallStartup(true);
  const r = await createR({ timeoutMs: 20 });
  const worker = workers[0];
  if (!worker) throw new Error("Missing Worker");
  vi.spyOn(worker, "postMessage").mockImplementationOnce(() => {
    throw new DOMException("Cannot clone input", "DataCloneError");
  });
  await expect(r.eval("42")).rejects.toThrow("Cannot clone input");
  await vi.advanceTimersByTimeAsync(50);
  expect(workers).toHaveLength(1);
  expect(vi.getTimerCount()).toBe(0);
  await r.dispose();
  expect(worker.terminate).toHaveBeenCalledTimes(1);
});

it("shares one replacement between concurrent interrupts", async () => {
  const workers = stallStartup(true);
  const r = await createR({ timeoutMs: 20 });
  const interrupted = Promise.allSettled([r.interrupt(), r.interrupt()]);
  await vi.advanceTimersByTimeAsync(25);
  expect((await interrupted).map((result) => result.status)).toEqual(["rejected", "rejected"]);
  expect(workers).toHaveLength(2);
  expect(workers[0]?.terminate).toHaveBeenCalledTimes(1);
  expect(workers[1]?.terminate).toHaveBeenCalledTimes(1);
  await r.dispose();
});

it.each(["interrupt", "timeout"])("closes a stalled replacement after %s", async (reason) => {
  const workers = stallStartup(true);
  const r = await createR({ timeoutMs: 20 });
  const failed = expect(
    reason === "interrupt" ? r.interrupt() : r.eval("42"),
  ).rejects.toMatchObject({
    code: "NRL4006",
  });
  await vi.advanceTimersByTimeAsync(50);
  await failed;
  expect(workers).toHaveLength(2);
  expect(workers[1]?.terminate).toHaveBeenCalledTimes(1);
  expect(() => r.reset()).toThrow(/disposed/);
  await r.dispose();
  expect(workers[1]?.requests).toEqual(["init"]);
  expect(vi.getTimerCount()).toBe(0);
});
