# Chapter 21: Geometry, Scene Graph, Animation & GPU-Driven Rendering

> **Modules**: `laplaceliu/tycho_geometry`, `laplaceliu/tycho_3d`  
> **Examples**: `examples/3d/hello`, `examples/3d/gltf`, `examples/3d/gltf-animation`, `examples/3d/batch-lod-bvh`, `examples/3d/gpu-driven`, `examples/rhi/indirect-bindless`

![3d/hello screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/hello/screenshot.png)
*`examples/3d/hello` — High-level `tycho_3d` scene graph with `tycho_geometry` primitives, environment lighting, and BVH picking.*

Writing raw RHI passes for every object quickly becomes tedious as scenes grow to thousands of meshes, hierarchical transforms, skeletal animations, and glTF assets. In this chapter, we move up to `tycho_geometry` and `tycho_3d`—covering CPU mesh generation, arena-based scene graphs, keyframe/skeletal animation, BVH ray picking, and GPU-driven indirect rendering.

---

## 12.1 Procedural & Imported Geometry (`tycho_geometry`)

`laplaceliu/tycho_geometry` is a zero-GPU content layer that compiles on `native`, `wasm`, and `js`. Its canonical `MeshData` holds:
- `positions`, `normals`, `uvs`, 32-bit `indices`
- Optional `tangents` (for normal mapping, computed via `compute_tangents()`), vertex `colors`, `skin_joints` / `skin_weights`, `morph_targets`, and multi-material `groups`.

### Parametric Primitives & Shapes
Generate ready-to-render meshes in one call:
- `box`, `plane`, `circle`, `ring`, `sphere`, `cylinder`, `cone`, `capsule`, `torus`, `torus_knot`
- Platonic solids: `tetrahedron`, `octahedron`, `dodecahedron`, `icosahedron`
- Sweeps & Extrusions: `lathe`, `tube`, `catmull_rom_chain`, and 2D `Shape2D` `extrude` (with bevels and holes)

### glTF 2.0 / GLB & OBJ Loading
`parse_gltf(json_str)` and `parse_glb(bytes)` return a `GltfScene` containing nodes, meshes, PBR/extended materials (clearcoat, transmission, iridescence), textures, and `GltfAnimation` clips (`Step`, `Linear`, `CubicSpline`).

---

## 12.2 The Generation-Checked Arena Scene Graph (`tycho_3d`)

Rather than storing scene nodes as heap-allocated reference-counted pointers (which scatter memory and risk cycles), `tycho_3d::Scene` uses a **generation-checked arena** returning lightweight `NodeId` handles:

```moonbit
let renderer = @t3d.Renderer3D::new(dev)
let scene = @t3d.Scene::new()

let ground = renderer.add(
  scene,
  @tgeo.box(width=12.0, height=0.2, depth=12.0),
  @t3d.MaterialDesc::standard(@t3d.hex(0x4C5157), roughness=0.85),
)
scene.set_position(ground, @tmath.Vec3::new(0.0, -0.7, 0.0))

let pivot = scene.add_group("pivot")
let cube = renderer.add(
  scene,
  @tgeo.box(width=0.8, height=0.8, depth=0.8),
  @t3d.MaterialDesc::standard(@t3d.hex(0x228BE6), roughness=0.4),
  parent=Some(pivot),
)
scene.look_at(pivot, @tmath.Vec3::zero())
```

Hierarchy features:
- **Transform Propagation**: `scene.update()` propagates `local_transform` down parent-child chains into `world_transform`.
- **Inherited Visibility**: `scene.set_visible(group, false)` hides the entire subtree during `collect_visible`.
- **Node Lookup**: `find_by_name`, `traverse`, `world_bounds`.

---

## 12.3 Animation, GPU Skinning & Morph Targets

### Keyframe Clips & `AnimationMixer`
`AnimationClip` bundles `Vec3Track` (translation/scale), `QuatTrack` (rotation), and `TransformTrack` channels. `AnimationMixer` blends multiple clips smoothly with `cross_fade`, `fade_in`, `fade_out`, and `LoopMode` (`3d/animation`, `3d/gltf-animation`).

### GPU Skinning & Morph Targets
- **Skeletal Skinning** (`3d/skinning`): Each vertex stores up to 4 bone indices (`skin_joints`) and weights (`skin_weights`). The vertex shader blends the active bone matrices on the GPU.
- **Morph Targets / Blend Shapes** (`3d/morph`): `create_morph_mesh_node` + `set_morph_weights` deform facial expressions or cloth smoothly on the GPU.

---

## 12.4 BVH Picking, LOD, Bindless & GPU-Driven Culling

### Ray Picking with Per-Mesh BVH (cf. Luna Ch. 16)
When the user clicks pixel `(px, py)`:
1. `cam.screen_ray_pixels(px, py, w, h)` unprojects the click into a world-space `Ray`.
2. `renderer.pick_pixels(scene, cam_id, px, py)` tests the ray against each node's `world_bounds` AABB, transforms the ray into local space, and traverses a **Bounding Volume Hierarchy (`MeshBvh`)** to return the exact `PickHit` (node, distance, hit point, triangle index).

### Automatic Instancing, Distance LOD & GPU-Driven Culling
- **Distance LOD** (`3d/batch-lod-bvh`): `create_lod_spec` switches between high/medium/low-poly meshes based on camera distance.
- **Automatic Instancing** (`3d/instances`): Multiple `NodeId`s sharing the same `MeshHandle` and `MaterialHandle` are batched into a single instanced draw call.
- **Bindless + GPU-Driven Culling** (`rhi/indirect-bindless`, `3d/gpu-driven`): All scene textures live in a `BindlessHeap` (`cmd.bind_bindless_heap`), and a compute shader frustum-culls every object on the GPU, writing surviving `DrawIndexedIndirectCommand` structs for `draw_indexed_indirect`—achieving $O(1)$ CPU draw-call overhead!

---

## 12.5 Summary & Exercises

### Summary
- `tycho_geometry` provides zero-GPU `MeshData`, parametric primitives, and glTF 2.0 / OBJ loaders.
- `tycho_3d` organizes scenes in a generation-checked `NodeId` arena with hierarchical transforms, `AnimationMixer`, GPU skinning, and `MeshBvh` picking.
- Combine `BindlessHeap` + compute culling + `draw_indexed_indirect` for massive scene counts with minimal CPU overhead.

### Exercises
1. Why is a generation-checked arena (`NodeId`) safer than raw array indices when nodes are dynamically destroyed and recreated?
2. Explain how `MeshBvh` reduces ray-mesh intersection complexity from $O(N)$ triangles to $O(\log N)$.
