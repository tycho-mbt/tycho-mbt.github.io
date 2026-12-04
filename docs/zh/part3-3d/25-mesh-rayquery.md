# 第 25 章：网格着色器与内联光追查询

> **示例**：`examples/rhi/mesh`、`examples/rhi/rayquery-stencil`、`examples/dx12/mesh`、`examples/dx12/rayquery`、`examples/3d/ray-shadow`

![3d/ray-shadow screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/ray-shadow/screenshot.png)
*`examples/3d/ray-shadow` —— 基于多 BLAS/TLAS 的硬件内联光追阴影。*

---

## 25.1 任务/网格着色器管线（Task & Mesh Shaders）

当 `dev.capabilities().supports_mesh_shader` 为 `true` 时，可通过 `create_mesh_pipeline` 与 `draw_mesh_tasks` 用可编程的 **Meshlet** 集群剔除与生成替代传统顶点/索引装配阶段（同时支持 Vulkan `VK_EXT_mesh_shader` 与 DX12 `DispatchMesh`）。

## 25.2 内联光追查询（BLAS / TLAS）

硬件光追加速结构分为两级：**BLAS**（底层网格几何，每个独特网格构建一次）与 **TLAS**（顶层实例集合，每帧更新 `Affine3` 变换）。借助 **Inline Ray Query**（`supports_ray_query`），任何计算或片段着色器都可直接绑定 `tlas` 并追踪射线：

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

---

## 25.3 小结与练习

### 小结
- 使用可选硬件扩展前务必检查 `dev.capabilities()` 并保留降级回退路径。

### 练习
1. 为什么在森林场景中实例化 1,000 棵相同的树时，两级结构（BLAS + TLAS）能极大节省显存？
