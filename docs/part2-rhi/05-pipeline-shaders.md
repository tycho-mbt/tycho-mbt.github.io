# Chapter 5: Shaders & The Rendering Pipeline

> **Modules**: `laplaceliu/tycho_shader` (`shader/`), `laplaceliu/tycho` (`PipelineDesc`)  
> **Example**: `examples/rhi/triangle`

![rhi/triangle screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/triangle/screenshot.png)
*`examples/rhi/triangle` — Cross-backend RGB triangle rendered across Vulkan, DX12, Metal, and WebGPU.*

## 5.1 Multi-Backend Shader Compilation & Reflection

Because Tycho targets four native/browser graphics APIs, shaders can be authored in:
- **GLSL** (`@shader.compile_glsl` / `compile_glsl_source`) → compiled to **SPIR-V**
- **Slang** (`@shader.compile_slang`) → compiled to **SPIR-V**, **DXIL**, **WGSL**, or **MSL**
- **WGSL / MSL / DXIL** → precompiled or generated via `tools/gen-wgsl-shaders.py` & `tools/gen-msl-shaders.py`

In cross-target examples, `@exwin_rhi.select_shaders` picks the right shader payload and entry point for the active backend:

```moonbit
let (vert, frag, vs_entry, fs_entry) = @exwin_rhi.select_shaders(
  dev, spv_vert, spv_frag, wgsl_source,
  dxil_vert~, dxil_frag~, msl_vert~, msl_frag~,
)
```

### Pure-MoonBit SPIR-V Reflection

For SPIR-V pipelines, `PipelineDesc::from_spirv(vert, frag, ...)` invokes `@shader.reflect_spirv` to automatically deduce:
- Descriptor bindings (uniform buffers, combined image samplers, storage buffers, storage images, acceleration structures)
- Push constant byte size
- Vertex input attributes (`vec2`, `vec3`, `vec4`)

Binding slots in `set = 0` are sorted ascending and assigned **0-based per-kind slots** independently (`bind_uniform`, `bind_texture`, `bind_storage`, `bind_storage_image`, `bind_accel_struct`).

## 5.2 Creating a Graphics Pipeline (`rhi/triangle`)

In `examples/rhi/triangle/scene.mbt`, the triangle vertices are generated procedurally in the vertex shader (`gl_VertexIndex` / `@builtin(vertex_index)`), so no vertex buffer is required:

```moonbit
let clear = @rhi.ClearColor::rgba(0.1, 0.2, 0.4, 1.0)
let rt = dev.create_render_target(
  800, 600, @rhi.TextureFormat::RGBA8, @rhi.SampleCount::X1,
)
let pipe = dev.create_graphics_pipeline(
  @rhi.PipelineDesc::graphics(
    vert, frag,
    vert_entry=vs_entry,
    frag_entry=fs_entry,
    color_targets=[@rhi.ColorTargetState::new(format=@rhi.TextureFormat::RGBA8)],
  ),
)
let cmd = dev.begin_commands()
cmd.render_pass(
  [@rhi.RenderTargetDesc::new(rt.id(), clear_color=clear)],
  fn(pass) {
    pass.bind_pipeline(pipe)
    pass.draw(3, 1)
  },
)
dev.end_commands(cmd)
let px = @exwin_rhi.read_texture(rt)
```

Key pipeline state fields in `PipelineDesc`:
- `color_targets` / `color_formats` (supports Multiple Render Targets)
- `depth_test`, `depth_write`, `depth_format`, `depth_compare`
- `cull_mode` (`None`, `Back`, `Front`), `front_face` (`CounterClockwise`, `Clockwise`)
- `blend_mode` (`Opaque`, `Alpha`, `Additive`, `Premultiplied`)
- `sample_count` (`X1`, `X4`)
