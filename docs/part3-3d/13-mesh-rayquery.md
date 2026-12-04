# Chapter 13: Mesh Shaders & Inline Ray Query

> **Examples**: `examples/rhi/mesh`, `examples/rhi/rayquery-stencil`, `examples/dx12/mesh`, `examples/dx12/rayquery`, `examples/3d/ray-shadow`

![3d/ray-shadow screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/ray-shadow/screenshot.png)
*`examples/3d/ray-shadow` — Multi-BLAS/TLAS hardware inline ray-traced shadows.*

## 13.1 Task & Mesh Shaders

When `dev.capabilities().supports_mesh_shader` is true (Vulkan `VK_EXT_mesh_shader`, DX12 SM 6.5 `DispatchMesh`), you can replace the traditional vertex/index input assembly stage with programmable Task + Mesh shaders:

```moonbit
if dev.capabilities().supports_mesh_shader {
  let pipe = dev.create_mesh_pipeline(
    @tycho.MeshPipelineDesc::new(mesh_shader, frag_shader, task=Some(task_shader)),
  )
  cmd.bind_pipeline(pipe)
  cmd.draw_mesh_tasks(group_x, group_y, group_z)
}
```

Examples `rhi/mesh` and `dx12/mesh` demonstrate meshlet generation and `draw_mesh_tasks_indirect`, gracefully printing `SKIP` on drivers without mesh-shader hardware.

## 13.2 Inline Ray Query (BLAS / TLAS)

Hardware ray tracing in Tycho uses **Inline Ray Query** (available in compute and fragment shaders on Vulkan `VK_KHR_ray_query` and DX12 SM 6.5 `RayQuery`):

1. Build a Bottom-Level Acceleration Structure (**BLAS**) per mesh geometry (`RayGeometryDesc::new`).
2. Build a Top-Level Acceleration Structure (**TLAS**) from transformed instances (`RayInstanceDesc::from_affine3(blas, affine)`).
3. Bind the TLAS with `cmd.bind_accel_struct(pipe, slot, tlas)` and trace rays directly inside GLSL/HLSL/Slang shaders.

```moonbit
if dev.capabilities().supports_ray_query {
  let blas = dev.create_blas([
    @tycho.RayGeometryDesc::new(vbuf, vertex_count, index_buffer=Some(ibuf), index_count=index_count),
  ])
  let tlas = dev.create_tlas([@tycho.RayInstanceDesc::from_affine3(blas, affine)])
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

In `tycho_3d`, `renderer.set_ray_shadows(true)` automatically switches shadow evaluation to hardware BLAS/TLAS ray queries when supported, with an honest capability fallback on software/WebGPU/Metal drivers.
