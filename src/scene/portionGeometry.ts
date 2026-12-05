import type { Manifold, ManifoldToplevel } from "manifold-3d";
import type { PortionRequest, SolidMeshData } from "./portionTypes";

export function subtractPortion(api: ManifoldToplevel, { meshes, box }: PortionRequest): SolidMeshData {
  if (!meshes.length) throw new Error("Select a model to cut.");
  if (Object.values(box.center).some(value => !Number.isFinite(value)) ||
      Object.values(box.size).some(value => !Number.isFinite(value) || value <= 0 || value > 2000)) {
    throw new Error("Enter valid cutting box dimensions between 0 and 2000 mm.");
  }

  const allocated: Manifold[] = [];
  const keep = (solid: Manifold) => { allocated.push(solid); return solid; };
  try {
    const parts = meshes.map(data => {
      if (data.positions.some(value => !Number.isFinite(value))) throw new Error("The model contains invalid vertices.");
      const mesh = new api.Mesh({ numProp: 3, vertProperties: data.positions, triVerts: data.indices, tolerance: 0.00001 });
      mesh.merge();
      let solid: Manifold;
      try {
        solid = keep(new api.Manifold(mesh));
        if (solid.status() !== "NoError") throw new Error(solid.status());
      } catch {
        throw new Error("This mesh has open or invalid surfaces. Repair the model before cutting it.");
      }
      return solid;
    });
    const original = keep(api.Manifold.union(parts));
    const cutter = keep(api.Manifold.cube([box.size.x, box.size.y, box.size.z], true));
    const positioned = keep(cutter.translate([box.center.x, box.center.y, box.center.z]));
    const result = keep(original.subtract(positioned));
    if (result.isEmpty()) throw new Error("The box covers the entire model. Make it smaller to delete only a portion.");
    const before = original.volume();
    if (before - result.volume() <= Math.max(1e-8, Math.abs(before) * 1e-9)) {
      throw new Error("The cutting box does not overlap solid material. Move it into the model.");
    }
    if (result.status() !== "NoError") throw new Error("The cut could not produce a valid solid.");
    const mesh = result.getMesh();
    return { positions: new Float32Array(mesh.vertProperties), indices: new Uint32Array(mesh.triVerts) };
  } finally {
    for (const solid of allocated.reverse()) solid.delete();
  }
}
