# 第 11 章：着色器与渲染管线

> **模块**：`laplaceliu/tycho_shader`（`shader/`）、`laplaceliu/tycho`（`PipelineDesc`）  
> **示例**：`examples/rhi/triangle`

![rhi/triangle screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/triangle/screenshot.png)
*`examples/rhi/triangle` —— 在 Vulkan、DX12、Metal 与 WebGPU 上一致渲染的跨后端 RGB 三角形。*

---

## 11.1 图形渲染管线全貌

GPU 图形管线由固定功能阶段与可编程着色器阶段交替组成：
`输入装配 (IA)` $\to$ `顶点着色器 (VS)` $\to$ `裁剪与视口` $\to$ `光栅化 (RS)` $\to$ `片段着色器 (FS)` $\to$ `输出合并 (OM)`。

开启背面剔除（`cull_mode=@tycho.CullMode::Back`）结合逆时针正面约定（`FrontFace::CounterClockwise`），可以在光栅化前直接丢弃闭合网格约 50% 的背向三角形。

---

## 11.2 多后端着色器与纯 MoonBit SPIR-V 反射

Tycho 支持 GLSL 450（`@shader.compile_glsl`）、Slang（`@shader.compile_slang`）以及预生成的 WGSL / MSL / DXIL。`examples/exwin_rhi` 中的 `@exwin_rhi.select_shaders` 会按当前后端自动选择对应的着色器载荷与入口函数。

对于 SPIR-V 管线，`PipelineDesc::from_spirv(vert, frag, ...)` 调用 `@shader.reflect_spirv` 自动反射出 `set = 0` 中所有 `uniform`、`sampler`、`storage`、`image`、加速结构绑定、推送常量大小以及顶点输入属性，无需手写繁琐的描述符布局。

---

## 11.3 实战演练：第一个三角形 (`rhi/triangle`)

在 `examples/rhi/triangle/scene.mbt` 中，顶点位置与颜色直接在着色器中由 `@builtin(vertex_index)` 生成，无需顶点缓冲区：

```moonbit
let dev = @exwin_rhi.open_device(opts)
let (vert, frag, vs_entry, fs_entry) = @exwin_rhi.select_shaders(
  dev, spv_vert, spv_frag, wgsl_source,
  dxil_vert~, dxil_frag~, msl_vert~, msl_frag~,
)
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

---

## 11.4 小结与练习

### 小结
- `PipelineDesc::from_spirv` 自动反射着色器描述符与顶点输入布局。
- `select_shaders` 让同一份 MoonBit 场景代码跨 SPIR-V、DXIL、MSL 与 WGSL 运行。

### 练习
1. 当开启 `CullMode::Back` 时，将三角形 3 个顶点的顺序反转会发生什么？
2. 解释为什么顶点着色器只输出 3 个顶点的纯红/绿/蓝，片段着色器却能得到平滑的渐变三角形。
