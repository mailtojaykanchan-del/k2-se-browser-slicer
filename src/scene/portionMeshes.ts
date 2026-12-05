import * as THREE from "three";
import type { SolidMeshData } from "./portionTypes";

export function serializeSolidMeshes(object: THREE.Object3D): SolidMeshData[] {
  object.updateMatrixWorld(true);
  const meshes: SolidMeshData[] = [];
  object.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const position = mesh.geometry.getAttribute("position");
    if (!position) return;
    const positions = new Float32Array(position.count * 3);
    const vertex = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(positions, i * 3);
    }
    const index = mesh.geometry.getIndex();
    const indices = new Uint32Array(index ? index.array : Array.from({ length: position.count }, (_, i) => i));
    if (mesh.matrixWorld.determinant() < 0) {
      for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    }
    meshes.push({ positions, indices });
  });
  return meshes;
}
