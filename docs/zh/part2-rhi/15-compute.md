# 第 15 章：计算着色器与存储图像

> **示例**：`examples/rhi/compute`、`examples/rhi/compute-storage-image`、`examples/rhi/bench`

![rhi/compute-storage-image screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/compute-storage-image/screenshot.png)
*`examples/rhi/compute-storage-image` —— 计算着色器直接写入存储纹理，并使用 `TimestampPool` 计时。*

---

## 15.1 工作组调度与存储纹理

计算着色器在三维工作组网格上执行通用并行计算。处理 $800 \times 600$ 图像且工作组大小为 $8 \times 8 \times 1$ 时，调度 $100 \times 75 \times 1$ 个工作组，并在边界处检查 `if (p.x >= w || p.y >= h) return;`：

```moonbit
let comp_pipe = dev.create_compute_pipeline_auto(comp_spv)
let storage_tex = dev.create_storage_texture(800, 600, @rhi.TextureFormat::RGBA8)

let ts = dev.create_timestamp_pool(2)
let fence = dev.create_fence(false)
let cmd = dev.begin_commands()
cmd.reset_timestamps(ts)
cmd.write_timestamp(ts, 0, at_start=true)

cmd.bind_pipeline(comp_pipe)
cmd.bind_storage_image(comp_pipe, 0, storage_tex)
cmd.push_constants_floats(comp_pipe, [800.0, 600.0, 0.5, 1.0], 0)
cmd.dispatch(100, 75, 1)
cmd.transition_for_sampling(storage_tex)
cmd.write_timestamp(ts, 1)

dev.submit_commands(cmd, fence)
fence.wait()
let gpu_ms = ts.elapsed_ms(0, 1)
```

## 15.2 存储缓冲区（SSBO）与间接调度

结合 `BufferKind::Storage`（`std430`）与 `dispatch_indirect`，计算着色器可在 GPU 上完成视锥体剔除、粒子模拟与 Mipmap 生成，并通过 `TimestampPool` 精确测量 GPU 耗时。

---

## 15.3 小结与练习

### 小结
- 计算管线通过 `create_compute_pipeline_auto` 与 `dispatch` 调度并行工作组；写入存储纹理后需调用 `transition_for_sampling`。

### 练习
1. 若图像分辨率为 `1920 × 1080`，工作组为 `16 × 16 × 1`，需要调度多少个工作组？边缘有多少空闲线程？
2. 为什么读取 `TimestampPool::elapsed_ms` 前必须等待 `fence.wait()`？
