import createManifold from "manifold-3d";
import wasmUrl from "manifold-3d/manifold.wasm?url";
import { subtractPortion } from "./portionGeometry";
import type { PortionRequest } from "./portionTypes";

self.onmessage = async (event: MessageEvent<PortionRequest>) => {
  try {
    const api = await createManifold({ locateFile: () => wasmUrl });
    api.setup();
    const mesh = subtractPortion(api, event.data);
    self.postMessage({ mesh }, { transfer: [mesh.positions.buffer, mesh.indices.buffer] });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "Could not cut this model." });
  }
};
