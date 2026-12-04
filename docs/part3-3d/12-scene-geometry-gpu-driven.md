# Chapter 12: Geometry, Scene Graph, Animation & GPU-Driven Rendering

> **Modules**: `laplaceliu/tycho_geometry`, `laplaceliu/tycho_3d`  
> **Examples**: `examples/3d/hello`, `examples/3d/gltf`, `examples/3d/gltf-animation`, `examples/3d/batch-lod-bvh`, `examples/3d/gpu-driven`, `examples/rhi/indirect-bindless`

![3d/hello screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/hello/screenshot.png)
*`examples/3d/hello` — High-level `tycho_3d` scene graph with `tycho_geometry` primitives, environment lighting, and BVH picking.*

## 12.1 Procedural & Imported Geometry (`tycho_geometry`)

`laplaceliu/tycho_geometry` is a zero-GPU CPU content layer that compiles on `native`, `wasm`, and `js`:
- **Canonical `MeshData`**: Positions, normals, UVs, 32-bit indices, plus optional tangents, vertex colors, skin joints/weights, morph targets, and material groups.
- **Parametric Primitives**: `box`, `plane`, `circle`, `ring`, `sphere`, `cylinder`, `cone`, `capsule`, `torus`, `torus_knot`, `polyhedron`, `icosahedron`, `lathe`, `tube`, `catmull_rom_chain`, and 2D `Shape2D` `extrude`.
- **OBJ & glTF 2.0 / GLB**: `parse_obj_text`, `parse_gltf`, `parse_glb` load meshes, PBR/extended materials, textures, skinning rigs, and animation clips.

## 12.2 The Arena Scene Graph (`tycho_3d`)

`Scene` stores nodes in a generation-checked arena (`NodeId`), supporting hierarchical parent/child transforms, visibility inheritance, layer masks, and `look_at`:

```moonbit
let renderer = @t3d.Renderer3D::new(dev)
let scene = @t3d.Scene::new()

let ground = renderer.add(
  scene,
  @tgeo.box(width=12.0, height=0.2, depth=12.0),
  @t3d.MaterialDesc::standard(@t3d.hex(0x4C5157), roughness=0.85),
)
scene.set_position(ground, @tmath.Vec3::new(0.0, -0.7, 0.0))

let ball = renderer.add(
  scene,
  @tgeo.sphere(radius=0.6, width_segments=32, height_segments=16),
  @t3d.MaterialDesc::standard(@t3d.hex(0xFF8800), metallic=1.0, roughness=0.25),
)

let rt = dev.create_render_target(800, 600, @rhi.TextureFormat::RGBA8Srgb, @rhi.SampleCount::X1)
renderer.render_offscreen(rt, scene, cam_id)
```

## 12.3 Animation, Skinning & Morph Targets

- **Keyframes & Mixer**: `AnimationClip` (`Vec3Track`, `QuatTrack`, `TransformTrack`) driven by `AnimationPlayer` or `AnimationMixer` with `cross_fade`, `fade_in`/`fade_out`, and `LoopMode` (`3d/animation`, `3d/gltf-animation`).
- **GPU Skinning & Morph Targets**: `create_skinned_mesh_node` and `create_morph_mesh_node` (`set_morph_weights`) evaluate skeletal bone matrices and blend shapes on the GPU (`3d/skinning`, `3d/morph`).

## 12.4 Picking, LOD, Bindless & GPU-Driven Culling

- **Per-Mesh BVH Picking**: `renderer.pick_pixels(scene, cam_id, px, py)` casts a camera ray against `MeshBvh` acceleration structures to return exact `PickHit` triangle/distance/node results.
- **Distance LOD & Automatic Instancing**: `create_lod_spec` / `create_lod_instance_node` switch detail levels by camera distance, while identical mesh/material pairs batch automatically (`3d/batch-lod-bvh`, `3d/instances`).
- **Bindless & GPU-Driven Rendering**: `BindlessHeap` (`cmd.bind_bindless_heap`) + compute frustum culling + `draw_indexed_indirect` eliminate CPU draw-call bottlenecks (`rhi/indirect-bindless`, `3d/gpu-driven`).
