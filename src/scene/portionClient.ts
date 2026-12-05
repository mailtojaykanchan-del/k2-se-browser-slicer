import type { PortionRequest, PortionResponse, SolidMeshData } from "./portionTypes";

export function runPortionCut(request: PortionRequest, signal: AbortSignal): Promise<SolidMeshData> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./portion.worker.ts", import.meta.url), { type: "module" });
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      worker.terminate();
    };
    const abort = () => {
      finish();
      reject(new DOMException("Cut cancelled", "AbortError"));
    };
    const timer = setTimeout(() => {
      finish();
      reject(new Error("This cut took too long. Try a smaller or repaired model."));
    }, 60_000);
    worker.onmessage = (event: MessageEvent<PortionResponse>) => {
      finish();
      if ("error" in event.data) reject(new Error(event.data.error));
      else resolve(event.data.mesh);
    };
    worker.onerror = () => {
      finish();
      reject(new Error("The cutting tool could not load. Reload the page and try again."));
    };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) { abort(); return; }
    worker.postMessage(request, request.meshes.flatMap(mesh => [mesh.positions.buffer, mesh.indices.buffer] as ArrayBuffer[]));
  });
}
