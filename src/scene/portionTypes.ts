export interface CutVector { x: number; y: number; z: number }

export interface CutBox {
  center: CutVector;
  size: CutVector;
}

export interface SolidMeshData {
  positions: Float32Array;
  indices: Uint32Array;
}

export interface PortionRequest {
  meshes: SolidMeshData[];
  box: CutBox;
}

export type PortionResponse = { mesh: SolidMeshData } | { error: string };
