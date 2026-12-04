# Chapter 25: Mesh Shaders & Inline Ray Query

> **Examples**: `examples/rhi/mesh`, `examples/rhi/rayquery-stencil`, `examples/dx12/mesh`, `examples/dx12/rayquery`, `examples/3d/ray-shadow`

![3d/ray-shadow screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/ray-shadow/screenshot.png)
*`examples/3d/ray-shadow` — Multi-BLAS/TLAS hardware inline ray-traced shadows.*

Modern GPUs introduce two major hardware extensions beyond classic rasterization: **Mesh Shaders** (replacing fixed-function vertex/index assembly with compute-like meshlet processing) and **Hardware Ray Tracing / Inline Ray Query** (accelerating ray-triangle intersections on dedicated RT cores).

---

## 13.1 The Mesh Shader Pipeline

In the traditional pipeline, the Input Assembler fetches vertices sequentially and passes them to a Vertex Shader. **Task & Mesh Shaders** replace Input Assembler + Vertex Shader + Geometry Shader with two cooperative compute-like stages:
1. **Task Shader** (optional): Runs per-workgroup to frustum-cull or backface-cull **meshlets** (small clusters of ~64 vertices / ~126 triangles) and emits surviving meshlet workgroups.
2. **Mesh Shader**: Outputs vertices and primitive indices directly into on-chip shared memory for the rasterizer.

```moonbit
if dev.capabilities().supports_mesh_shader {
  let pipe = dev.create_mesh_pipeline(
    @tycho.MeshPipelineDesc::new(mesh_spv, frag_spv, task=Some(task_spv)),
  )
  cmd.bind_pipeline(pipe)
  cmd.draw_mesh_tasks(group_x, group_y, group_z)
}
```

Both Vulkan (`VK_EXT_mesh_shader`, `rhi/mesh`) and Direct3D 12 (`ID3D12Device2::CreatePipelineState` + `DispatchMesh`, `dx12/mesh`) are supported behind this single RHI seam.

---

## 13.2 Hardware Acceleration Structures (BLAS / TLAS)

To trace rays in $O(\log N)$ time on the GPU, geometry is organized into a two-level BVH:

```
TLAS (Top-Level Acceleration Structure)
 ├── Instance 0 (Affine3 transform) ──► BLAS A (Sphere mesh)
 ├── Instance 1 (Affine3 transform) ──► BLAS A (Sphere mesh, instanced!)
 └── Instance 2 (Affine3 transform) ──► BLAS B (Ground plane)
```

1. **BLAS (Bottom-Level Acceleration Structure)**: Built once per unique mesh (`dev.create_blas([RayGeometryDesc::new(...)])`).
2. **TLAS (Top-Level Acceleration Structure)**: Rebuilt or updated each frame with per-instance `Affine3` transforms (`RayInstanceDesc::from_affine3(blas, affine)`).

---

## 13.3 Inline Ray Query (`rayquery-stencil`, `3d/ray-shadow`)

Unlike full Ray Tracing pipelines (which require RayGen/Hit/Miss shader binding tables), **Inline Ray Query** (`VK_KHR_ray_query` / DX12 SM 6.5 `RayQuery`) lets any **Compute** or **Fragment** shader trace rays directly with `rayQueryInitializeEXT` / `rayQueryProceedEXT`!

```moonbit
if dev.capabilities().supports_ray_query {
  let blas = dev.create_blas([
    @tycho.RayGeometryDesc::new(
      vbuf, vertex_count,
      index_buffer=Some(ibuf), index_count=index_count,
    ),
  ])
  let tlas = dev.create_tlas([@tycho.RayInstanceDesc::from_affine3(blas, affine)])

  // In shader: layout(binding = 0) uniform accelerationStructureEXT tlas;
  let pipe = dev.create_compute_pipeline_auto(comp_spv)
  let cmd = dev.begin_commands()
  cmd.bind_pipeline(pipe)
  cmd.bind_accel_struct(pipe, 0, tlas)
  cmd.dispatch(16, 16, 1)
  dev.end_commands(cmd)

  tlas.destroy()
  blas.destroy()
}
```

In `tycho_3d` (`3d/ray-shadow`), calling `renderer.set_ray_shadows(true)` replaces shadow-map lookups with crisp, artifact-free hardware ray-traced shadows—with an automatic fallback to shadow maps on drivers without `supports_ray_query`.

---

## 13.4 Summary & Exercises

### Summary
- Mesh shaders (`create_mesh_pipeline`, `draw_mesh_tasks`) replace fixed-function vertex assembly with programmable meshlet culling and generation.
- Inline Ray Query (`create_blas`, `create_tlas`, `bind_accel_struct`) brings hardware ray tracing into compute and fragment shaders.
- Always guard optional extensions with `dev.capabilities()` and provide a fallback or `SKIP` path.

### Exercises
1. Why does separating BLAS and TLAS save GPU memory when instancing 1,000 identical trees in a forest?
2. What advantage do ray-traced shadows have over a `512×512` shadow map for thin objects like fences or tree branches?
