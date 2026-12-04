# Chapter 9: Compute Shaders & Storage Images

> **Examples**: `examples/rhi/compute`, `examples/rhi/compute-storage-image`, `examples/rhi/bench`

![rhi/compute-storage-image screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/compute-storage-image/screenshot.png)
*`examples/rhi/compute-storage-image` — Compute shader writing directly to a storage texture, timed with `TimestampPool`.*

## 9.1 Compute Pipelines & Dispatch

Compute shaders run general-purpose data-parallel work on the GPU outside the rasterization pipeline (used in Tycho for post-processing, GPU-driven frustum culling, particle/fluid simulation, and mipmap generation).

```moonbit
let comp_pipe = dev.create_compute_pipeline_auto(comp_spv)
let storage_tex = dev.create_storage_texture(800, 600, @rhi.TextureFormat::RGBA8)

let cmd = dev.begin_commands()
cmd.bind_pipeline(comp_pipe)
cmd.bind_storage_image(comp_pipe, 0, storage_tex)
cmd.dispatch((800 + 15) / 16, (600 + 15) / 16, 1)
cmd.transition_for_sampling(storage_tex)
dev.end_commands(cmd)
```

## 9.2 Storage Buffers (SSBO) & Indirect Dispatch

For structured arrays of GPU data (instance transforms, culling bitmasks, draw commands):
- Create a `BufferKind::Storage` buffer (`MemoryLocation::GpuOnly` or `CpuToGpu`).
- Bind it with `cmd.bind_storage(pipe, slot, ssbo, offset, size)`.
- Use `cmd.dispatch_indirect(indirect_buf, offset)` when the workgroup count itself is computed on the GPU.

## 9.3 GPU Timestamps (`TimestampPool`)

To profile GPU pass durations accurately:

```moonbit
let ts = dev.create_timestamp_pool(2)
let cmd = dev.begin_commands()
cmd.reset_timestamps(ts)
cmd.write_timestamp(ts, 0, at_start=true)
// ... render or compute passes ...
cmd.write_timestamp(ts, 1)
dev.submit_commands(cmd, fence)
fence.wait()
let gpu_ms = ts.elapsed_ms(0, 1)
```
