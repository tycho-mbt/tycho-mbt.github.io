# 第 12 章：绘制、Uniform 与推送常量

> **示例**：`examples/rhi/vertex`、`examples/rhi/uniform`、`examples/rhi/push-constant`、`examples/rhi/3d-cube`

![rhi/3d-cube screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/3d-cube/screenshot.png)
*`examples/rhi/3d-cube` —— 带顶点/索引缓冲区、深度测试与 Uniform/推送常量变换的 3D 立方体。*

---

## 12.1 GPU 内存位置与上传策略

| `MemoryLocation` | CPU 访问 | GPU 带宽 | 适用场景 |
|---|---|---|---|
| `GpuOnly` | 不可直写（自动经暂存缓冲上传） | **最快**（显存 VRAM） | 静态顶点/索引缓冲区、渲染目标、纹理 |
| `CpuToGpu` | 主机可见、写合并 | 较快 | 每帧更新的 UBO、实例 SSBO、暂存缓冲 |
| `GpuToCpu` | 主机可见、缓存读取 | 较慢 | GPU 回读（截图、计算结果） |

---

## 12.2 顶点缓冲区与索引缓冲区

使用索引缓冲区（`Uint16` / `Uint32`）可以避免共享角点重复存储，并提升 GPU 顶点后变换缓存命中率。在 `rhi/pbr-showcase` 中，顶点采用 32 字节交错布局（`Float3` 位置 + `Float3` 法线 + `Float2` UV）：

```moonbit
pass.bind_vertex(0, vbuf)
pass.bind_index(ibuf, @rhi.IndexType::Uint16)
pass.draw_indexed(index_count, 1)
```

---

## 12.3 Uniform 缓冲区（`rhi/uniform`）与推送常量

Uniform 缓冲区（UBO）存放所有绘制共享的只读参数（如 `viewProj`、`lightDir`），通过 `pass.bind_uniform(pipe, 0, ubo, offset, size)` 绑定（配合 `FrameRing` 双帧偏移避免 CPU/GPU 数据竞争）。

对于每个物体独立的小型参数（如模型矩阵，通常 $\le 128$ 字节），**推送常量（Push Constants）** 直接将常量写入命令流：

```moonbit
pass.push_constants_mat4(pipe, model_matrix)
```

在底层，Vulkan 映射到 `vkCmdPushConstants`，DX12 映射到根常量 `b15`，Metal 映射到 `setVertexBytes`，而 WebGPU 由 `wgpu_common` 透明模拟为动态偏移 Uniform 环。

---

## 12.4 小结与练习

### 小结
- 静态网格用 `GpuOnly`，每帧常量用 `CpuToGpu` + `GpuPackWriter::std140()`，逐物体变换优先用推送常量。

### 练习
1. 计算一个 24 顶点立方体使用 `Uint16` 索引缓冲区相比 36 个未索引顶点节省了多少字节显存。
2. 为什么每帧覆写同一个无偏移 `CpuToGpu` UBO 在双帧并发时会引起画面闪烁？
