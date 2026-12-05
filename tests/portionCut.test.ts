import assert from "node:assert/strict";
import { test } from "node:test";
import createManifold from "manifold-3d";
import * as THREE from "three";
import { subtractPortion } from "../src/scene/portionGeometry";
import { serializeSolidMeshes } from "../src/scene/portionMeshes";
import type { CutBox, SolidMeshData } from "../src/scene/portionTypes";

const api = await createManifold();
api.setup();
const cube = () => new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20));
const box = (x: number, width: number, depth = 22, height = 22): CutBox => ({
  center: { x, y: 0, z: 0 }, size: { x: width, y: depth, z: height },
});

function volume(mesh: SolidMeshData): number {
  const solid = new api.Manifold(new api.Mesh({ numProp: 3, vertProperties: mesh.positions, triVerts: mesh.indices }));
  try {
    assert.equal(solid.status(), "NoError", "cut is a closed solid with outward-facing triangles");
    return solid.volume();
  } finally { solid.delete(); }
}

test("deleting half a box produces a closed solid with half the volume", () => {
  const input = cube();
  const before = input.geometry.attributes.position.array.slice();
  const result = subtractPortion(api, { meshes: serializeSolidMeshes(input), box: box(5, 10) });
  assert.ok(Math.abs(volume(result) - 4000) < 0.01);
  assert.deepEqual(input.geometry.attributes.position.array, before, "original geometry remains available for cancel/undo");
});

test("deleting a central portion creates an actual through-hole", () => {
  const result = subtractPortion(api, { meshes: serializeSolidMeshes(cube()), box: box(0, 6, 6) });
  assert.ok(Math.abs(volume(result) - 7280) < 0.01);
});

test("a connected assembly is cut as one solid", () => {
  const assembly = new THREE.Group();
  assembly.add(cube());
  const second = cube();
  second.position.x = 10;
  assembly.add(second);
  const result = subtractPortion(api, { meshes: serializeSolidMeshes(assembly), box: box(15, 12) });
  assert.ok(Math.abs(volume(result) - 7600) < 0.01);
});

test("cutting respects rotation, scale, and placement", () => {
  const transformed = cube();
  transformed.scale.set(2, 1, 1);
  transformed.rotation.z = Math.PI / 2;
  transformed.position.set(50, 20, 10);
  const result = subtractPortion(api, {
    meshes: serializeSolidMeshes(transformed),
    box: { center: { x: 50, y: 30, z: 10 }, size: { x: 22, y: 20, z: 22 } },
  });
  assert.ok(Math.abs(volume(result) - 8000) < 0.05);
});

test("mirrored and non-indexed STL-style meshes can be cut", () => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20).toNonIndexed());
  mesh.scale.x = -1;
  const result = subtractPortion(api, { meshes: serializeSolidMeshes(mesh), box: box(5, 10) });
  assert.ok(Math.abs(volume(result) - 4000) < 0.01);
});

test("a sphere imported from an AI mesh can be cut", () => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32));
  const data = serializeSolidMeshes(mesh);
  const original = new api.Mesh({ numProp: 3, vertProperties: data[0].positions, triVerts: data[0].indices });
  original.merge();
  const solid = new api.Manifold(original);
  const expected = solid.volume() / 2;
  solid.delete();
  assert.ok(Math.abs(volume(subtractPortion(api, { meshes: data, box: box(6, 12) })) - expected) < 0.01);
});

test("non-overlapping and whole-model cuts are rejected", () => {
  const meshes = serializeSolidMeshes(cube());
  assert.throws(() => subtractPortion(api, { meshes, box: box(50, 10) }), /does not overlap/);
  assert.throws(() => subtractPortion(api, { meshes, box: box(0, 22) }), /entire model/);
  assert.throws(() => subtractPortion(api, { meshes, box: box(0, -1) }), /valid cutting box/);
});

test("open surfaces fail without returning broken geometry", () => {
  const meshes = serializeSolidMeshes(new THREE.Mesh(new THREE.PlaneGeometry(20, 20)));
  assert.throws(() => subtractPortion(api, { meshes, box: box(0, 5) }), /open or invalid/);
});
