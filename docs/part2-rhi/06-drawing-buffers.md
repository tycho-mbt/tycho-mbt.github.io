# Chapter 6: Drawing, Uniforms & Push Constants

> **Examples**: `examples/rhi/vertex`, `examples/rhi/uniform`, `examples/rhi/push-constant`, `examples/rhi/3d-cube`

![rhi/3d-cube screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/3d-cube/screenshot.png)
*`examples/rhi/3d-cube` — Indexed 3D cube with vertex buffers, depth testing, and uniform/push-constant transforms.*

## 6.1 Vertex & Index Buffers

GPU buffers are created with a `BufferKind` (`Vertex`, `Index`, `Uniform`, `Storage`, `Staging`, `Indirect`) and a `MemoryLocation` (`GpuOnly`, `CpuToGpu`, `GpuToCpu`).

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
```

In `PipelineDesc`, describe vertex attributes with `VertexBufferLayout::new` and `VertexAttribute::new` (or let `PipelineDesc::from_spirv` reflect them automatically). During a render pass:

```moonbit
pass.bind_vertex(0, vbuf)
pass.bind_index(ibuf, @rhi.IndexType::Uint16)
pass.draw_indexed(index_count, 1)
```

## 6.2 Uniform Buffers (`rhi/uniform`)

For per-frame or per-pass data (camera matrices, lighting parameters), allocate a `BufferKind::Uniform` buffer in `MemoryLocation::CpuToGpu` and upload floats or packed `GpuPackWriter` data:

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
    vert_entry=vs_entry, frag_entry=fs_entry,
    uniform_slots=1,
    color_targets=[@rhi.ColorTargetState::new(format=@rhi.TextureFormat::RGBA8)],
  ),
)
```

Inside the render pass, bind the uniform buffer to slot `0` (with optional byte `offset` and `size` sub-ranges for ring-buffered dynamic uploads):

```moonbit
pass.bind_uniform(pipe, 0, ubo, 0, -1)
pass.draw(3, 1)
```

## 6.3 Push Constants (`rhi/push-constant`)

When updating small per-draw data (such as a model matrix or object tint) many times per frame, **push constants** avoid allocating or syncing separate uniform buffers:

```moonbit
cmd.push_constants_mat4(pipe, model_matrix)
// or raw floats:
cmd.push_constants_floats(pipe, pc_floats, 0)
```

On DX12 and WebGPU, Tycho's RHI drivers transparently emulate push constants via root constants (`b15`) or a dynamic uniform ring buffer so your scene code stays identical across all backends.
