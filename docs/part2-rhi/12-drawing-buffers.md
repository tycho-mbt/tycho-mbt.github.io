# Chapter 12: Drawing, Uniforms & Push Constants

> **Examples**: `examples/rhi/vertex`, `examples/rhi/uniform`, `examples/rhi/push-constant`, `examples/rhi/3d-cube`

![rhi/3d-cube screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/3d-cube/screenshot.png)
*`examples/rhi/3d-cube` — Indexed 3D cube with vertex buffers, depth testing, and uniform/push-constant transforms.*

In Chapter 11, our triangle's vertices were hard-coded inside the vertex shader. Real 3D meshes have thousands or millions of vertices stored in GPU memory, transformed by per-frame camera matrices and per-object model matrices. In this chapter, we cover how data flows from CPU arrays into GPU buffers and shaders.

---

## 6.1 GPU Memory Locations & Upload Strategies

Choosing the right `MemoryLocation` for a `Buffer` directly impacts rendering performance:

| `MemoryLocation` | CPU Access | GPU Bandwidth | Best Used For |
|---|---|---|---|
| `GpuOnly` | No direct CPU write (upload via staging) | **Fastest** (VRAM) | Static vertex/index buffers, render targets, textures |
| `CpuToGpu` | Host-visible, write-combined | Fast PCIe / Unified | Dynamic uniform buffers (UBOs), per-frame instance SSBOs, staging |
| `GpuToCpu` | Host-visible, cached for reads | Slower | GPU readback (screenshots, compute results, occlusion queries) |

`dev.create_buffer_with(bytes, kind, location)` handles staging automatically when you initialize a `GpuOnly` buffer from CPU bytes!

---

## 6.2 Vertex Buffers & Index Buffers (`rhi/vertex`, `rhi/3d-cube`)

### Why Index Buffers?
A cube has **8** corner vertices, **6** faces, and **12** triangles. Without an index buffer, you would store $12 \times 3 = 36$ vertices—duplicating every corner 4–6 times. With an **index buffer** (`Uint16` or `Uint32`), you store the 8 unique vertices (or 24 if per-face normals/UVs differ) once and reference them by integer index, saving memory and improving GPU **post-transform vertex cache** hits.

### Interleaved Vertex Layout
In Tycho's 3D examples (like `rhi/pbr-showcase`), vertex attributes are interleaved into a single 32-byte stride:
- Offset `0`: `position` (`Float3`, 12 bytes)
- Offset `12`: `normal` (`Float3`, 12 bytes)
- Offset `24`: `uv` (`Float2`, 8 bytes)

```moonbit
let vbuf = dev.create_buffer_with(
  vertex_bytes,
  @rhi.BufferKind::Vertex,
  @rhi.MemoryLocation::GpuOnly,
)
let ibuf = dev.create_buffer_with(
  index_bytes,
  @rhi.BufferKind::Index,
  @rhi.MemoryLocation::GpuOnly,
)

// Inside a render pass:
pass.bind_vertex(0, vbuf)
pass.bind_index(ibuf, @rhi.IndexType::Uint16)
pass.draw_indexed(index_count, 1)
```

If you construct `PipelineDesc::from_spirv(vert, frag, ...)` on Vulkan, `@shader.reflect_spirv` reads the `layout(location = ...)` inputs from the vertex shader and builds the `VertexBufferLayout` automatically. For cross-backend pipelines (`PipelineDesc::graphics`), specify `vertex_layouts` explicitly.

---

## 6.3 Uniform Buffers & Ring Buffering (`rhi/uniform`)

A **Uniform Buffer (UBO)** (called a Constant Buffer / CBV in DirectX 12) holds read-only parameters shared across all vertices and fragments in a draw call—such as `viewProj`, `lightDir`, and `camPos`.

From `examples/rhi/uniform/scene.mbt`:

```moonbit
let ubo = dev.create_buffer_with(
  16,
  @rhi.BufferKind::Uniform,
  @rhi.MemoryLocation::CpuToGpu,
)
ubo.upload_floats([(0.2 : Float), (0.85 : Float), (0.35 : Float), (1.0 : Float)], 0, -1)

let pipe = dev.create_graphics_pipeline(
  @rhi.PipelineDesc::graphics(
    vert, frag,
    vert_entry=vs_entry,
    frag_entry=fs_entry,
    uniform_slots=1,
    color_targets=[@rhi.ColorTargetState::new(format=@rhi.TextureFormat::RGBA8)],
  ),
)

let cmd = dev.begin_commands()
cmd.render_pass(
  [@rhi.RenderTargetDesc::new(rt.id(), clear_color=clear)],
  fn(pass) {
    pass.bind_pipeline(pipe)
    pass.bind_uniform(pipe, 0, ubo, 0, -1)
    pass.draw(3, 1)
  },
)
dev.end_commands(cmd)
```

### Avoiding CPU/GPU Races with `FrameRing`
If you overwrite a `CpuToGpu` uniform buffer in Frame $N+1$ while the GPU is still reading it in Frame $N$, you get flickering or torn transforms! Two solutions:
1. **Double-buffered UBOs / `tycho/pool::FrameRing`**: Allocate one slice per frame-in-flight (`frame_idx % 2`) and bind with `offset` and `size` in `bind_uniform(pipe, 0, ubo, offset, size)`.
2. **Dynamic ring-SSBO**: Used in `rhi/2d-sdf-batch` to stream thousands of quads per frame without stalling.

---

## 6.4 Push Constants (`rhi/push-constant`)

Suppose you are drawing 200 spheres in a scene. Each sphere needs its own `model` matrix (64 bytes), while `viewProj` stays constant. Allocating 200 separate UBOs is wasteful. **Push constants** inject a small block of data (typically up to 128 bytes) directly into the command stream:

```moonbit
// Convenience helper for a single Mat4 (64 bytes):
pass.push_constants_mat4(pipe, model_matrix)

// Or custom packed floats (e.g., lightVP + sphere center & radius):
pass.push_constants_floats(pipe, spc, 0)
```

Under the hood:
- **Vulkan**: maps to `vkCmdPushConstants`.
- **Direct3D 12**: maps to 32-bit Root Constants at register `b15`.
- **Metal**: maps to `setVertexBytes` / `setFragmentBytes`.
- **WebGPU**: transparently emulated via a dynamic uniform offset ring in `wgpu_common` so your MoonBit code stays 100% portable!

---

## 6.5 Summary & Exercises

### Summary
- Use `MemoryLocation::GpuOnly` for static meshes and `CpuToGpu` for per-frame uniforms.
- Use index buffers (`Uint16` / `Uint32`) to avoid duplicating shared vertices.
- Use `GpuPackWriter::std140()` for UBOs and `push_constants_mat4` / `push_constants_floats` for per-draw transforms.

### Exercises
1. Calculate the memory saved by using a `Uint16` index buffer vs. 36 unindexed vertices for a cube where each vertex is 32 bytes (`Vec3` pos + `Vec3` normal + `Vec2` uv) and there are 24 unique face vertices.
2. In `examples/rhi/uniform/scene.mbt`, what happens if you bind `ubo` with `offset = 256` without allocating a larger buffer?
