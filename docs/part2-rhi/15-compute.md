# Chapter 15: Compute Shaders & Storage Images

> **Examples**: `examples/rhi/compute`, `examples/rhi/compute-storage-image`, `examples/rhi/bench`

![rhi/compute-storage-image screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/compute-storage-image/screenshot.png)
*`examples/rhi/compute-storage-image` — Compute shader writing directly to a storage texture, timed with `TimestampPool`.*

Not every GPU workload fits into triangles and rasterization. **Compute shaders** (Chapter 13 of *3D Game Programming with DirectX 12*) expose the GPU as a general-purpose massively parallel processor for image processing, particle physics, frustum culling, and procedural texture generation.

---

## 9.1 Thread Groups & Dispatch Geometry

A compute shader executes across a 3D grid of **workgroups** (thread groups). Inside the shader, you declare the local workgroup size `(local_size_x, local_size_y, local_size_z)`:

- **`gl_LocalInvocationID`**: Thread index within its workgroup.
- **`gl_WorkGroupID`**: Which workgroup this thread belongs to.
- **`gl_GlobalInvocationID`**: Global 3D thread index (`WorkGroupID * local_size + LocalInvocationID`).

When processing an $800 \times 600$ image with an $8 \times 8 \times 1$ workgroup, you dispatch $\lceil 800 / 8 \rceil \times \lceil 600 / 8 \rceil \times 1 = 100 \times 75 \times 1$ workgroups:

```glsl
// examples/rhi/compute-storage-image/gen.comp
#version 450
layout(local_size_x = 8, local_size_y = 8, local_size_z = 1) in;
layout(binding = 0, rgba8) uniform writeonly image2D outImg;
layout(push_constant) uniform Push {
    vec4 params; // (width, height, blue, alpha)
} pc;

void main() {
    ivec2 p = ivec2(gl_GlobalInvocationID.xy);
    int w = int(pc.params.x);
    int h = int(pc.params.y);
    if (p.x >= w || p.y >= h) return;
    float u = float(p.x) / max(1.0, pc.params.x - 1.0);
    float v = float(p.y) / max(1.0, pc.params.y - 1.0);
    imageStore(outImg, p, vec4(u, v, pc.params.z, pc.params.w));
}
```

---

## 9.2 Storage Textures & Auto-Reflected Compute Pipelines

In `examples/rhi/compute-storage-image/main.mbt`, Tycho compiles `gen.comp`, verifies its reflection metadata (`1 StorageImage` at `binding = 0`, `push_constant_size == 16`), and dispatches the compute pass:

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

// Transition storage_tex from shader-write to shader-read before sampling!
cmd.transition_for_sampling(storage_tex)
cmd.write_timestamp(ts, 1)

dev.submit_commands(cmd, fence)
fence.wait()
let gpu_ms = ts.elapsed_ms(0, 1)
```

---

## 9.3 Storage Buffers (SSBO) & Indirect Dispatch

Compute shaders also power **GPU-driven pipelines**:
- **Storage Buffers (`BufferKind::Storage`)**: Arbitrary read/write arrays (`bind_storage(pipe, slot, ssbo, offset, size)`), following `std430` layout.
- **Shared Workgroup Memory (`shared`)**: Fast on-chip SRAM shared among threads in the same workgroup, synchronized with `barrier()`—ideal for parallel reductions, histograms, and tiled light culling.
- **Indirect Dispatch (`dispatch_indirect`)**: One compute shader writes `(group_x, group_y, group_z)` into a `BufferKind::Indirect` buffer, and a second compute pass dispatches based on that GPU-computed count.

---

## 9.4 Summary & Exercises

### Summary
- Compute shaders run outside the rasterizer over 3D grids of workgroups (`dispatch(gx, gy, gz)`).
- Always bounds-check `gl_GlobalInvocationID` when image dimensions are not exact multiples of `local_size`.
- Call `cmd.transition_for_sampling(storage_tex)` before sampling a compute-written texture in a graphics pass.

### Exercises
1. If an image is `1920 × 1080` and your compute shader uses `local_size_x = 16, local_size_y = 16`, how many workgroups must you dispatch, and how many threads are idle at the edges?
2. Why does `TimestampPool::elapsed_ms` require `fence.wait()` before reading results on the CPU?
