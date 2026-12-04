# 附录 A：模块与仓库总览

Tycho 技术栈中的每个模块均以 `laplaceliu/*` 命名空间发布至 [mooncakes.io](https://mooncakes.io)，并托管于 [`tycho-mbt`](https://github.com/tycho-mbt) GitHub 组织下。

| 目录 | GitHub 仓库 | MoonBit 模块 | 核心职责 |
|---|---|---|---|
| `tycho/` | [`tycho-mbt/tycho`](https://github.com/tycho-mbt/tycho) | `laplaceliu/tycho` | 统一 RHI、`DriverRouter`、`app` 帧循环、`pool`、`plat` |
| `metal/` | [`tycho-mbt/metal`](https://github.com/tycho-mbt/metal) | `laplaceliu/tycho_metal` | 纯 C99 `dlopen`/`objc_msgSend` Apple Metal 绑定 |
| `vulkan/` | [`tycho-mbt/vulkan`](https://github.com/tycho-mbt/vulkan) | `laplaceliu/tycho_vulkan` | 由 `vk.xml` 1.4.363 生成的 Vulkan 绑定与内置头文件 |
| `dx12/` | [`tycho-mbt/dx12`](https://github.com/tycho-mbt/dx12) | `laplaceliu/tycho_dx12` | Direct3D 12 + DXGI 绑定与全接口 COM 分发层 |
| `webgpu/` | [`tycho-mbt/webgpu`](https://github.com/tycho-mbt/webgpu) | `laplaceliu/tycho_webgpu` | `webgpu.h`（`wgpu-native`/Dawn）与浏览器 `navigator.gpu` |
| `window/` | [`tycho-mbt/window`](https://github.com/tycho-mbt/window) | `laplaceliu/tycho_window` | Wayland/X11、Win32 与 Cocoa 原生窗口及 WSI 表面 |
| `shader/` | [`tycho-mbt/shader`](https://github.com/tycho-mbt/shader) | `laplaceliu/tycho_shader` | GLSL/Slang 编译、纯 MoonBit SPIR-V 反射 |
| `io/` | [`tycho-mbt/io`](https://github.com/tycho-mbt/io) | `laplaceliu/tycho_io` | 后端无关的文件、资源与时钟抽象（`native` / `js`） |
| `image/` | [`tycho-mbt/image`](https://github.com/tycho-mbt/image) | `laplaceliu/tycho_image` | 纯 MoonBit `stb_image` v2.34 解码器（PNG/JPEG/HDR 等） |
| `math/` | [`tycho-mbt/math`](https://github.com/tycho-mbt/math) | `laplaceliu/tycho_math` | 定维 `Float` 与 `Double`（`f64`）图形数学库 |
| `geometry/` | [`tycho-mbt/geometry`](https://github.com/tycho-mbt/geometry) | `laplaceliu/tycho_geometry` | `MeshData`、参数化几何体、glTF 2.0 / OBJ 解析 |
| `nurbs/` | [`tycho-mbt/nurbs`](https://github.com/tycho-mbt/nurbs) | `laplaceliu/tycho_nurbs` | `Double` 精度 B 样条 / NURBS 与 2D CAD 内核 |
| `nurbs_mesh/` | [`tycho-mbt/nurbs_mesh`](https://github.com/tycho-mbt/nurbs_mesh) | `laplaceliu/tycho_nurbs_mesh` | `tycho_nurbs` 细分网格到 `MeshData` 的适配器 |
| `3d/` | [`tycho-mbt/3d`](https://github.com/tycho-mbt/3d) | `laplaceliu/tycho_3d` | 类 Three.js 风格 3D 前向 PBR 渲染器与场景图 |
| `2d/` | [`tycho-mbt/2d`](https://github.com/tycho-mbt/2d) | `laplaceliu/tycho_2d` | 类 Skia/Impeller 风格 2D 矢量、文本与滤镜引擎 |
| `ui/` | [`tycho-mbt/ui`](https://github.com/tycho-mbt/ui) | `laplaceliu/tycho_ui` | 类 Flutter 声明式 UI 与 `Signal[T]` 细粒度响应式系统 |
| `codegen/` | [`tycho-mbt/codegen`](https://github.com/tycho-mbt/codegen) | `laplaceliu/tycho_codegen` | Vulkan / DX12 绑定代码生成器 *（私有模块）* |
| `examples/` | [`tycho-mbt/examples`](https://github.com/tycho-mbt/examples) | `laplaceliu/tycho_examples` | 跨端与底层 API 验证示例集 *（未发布）* |
