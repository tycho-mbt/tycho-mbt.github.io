# Appendix A: Module & Package Reference

Every module in the Tycho stack is published under `laplaceliu/*` on [mooncakes.io](https://mooncakes.io) and maintained under the [`tycho-mbt`](https://github.com/tycho-mbt) GitHub organization.

| Directory | GitHub Repository | MoonBit Module | Purpose |
|---|---|---|---|
| `tycho/` | [`tycho-mbt/tycho`](https://github.com/tycho-mbt/tycho) | `laplaceliu/tycho` | Unified RHI, `DriverRouter`, `app` loop, `pool`, `plat` |
| `metal/` | [`tycho-mbt/metal`](https://github.com/tycho-mbt/metal) | `laplaceliu/tycho_metal` | Pure C99 `dlopen`/`objc_msgSend` Apple Metal bindings |
| `vulkan/` | [`tycho-mbt/vulkan`](https://github.com/tycho-mbt/vulkan) | `laplaceliu/tycho_vulkan` | Generated Vulkan 1.4.363 bindings + vendored headers |
| `dx12/` | [`tycho-mbt/dx12`](https://github.com/tycho-mbt/dx12) | `laplaceliu/tycho_dx12` | Direct3D 12 + DXGI bindings & full COM dispatch layer |
| `webgpu/` | [`tycho-mbt/webgpu`](https://github.com/tycho-mbt/webgpu) | `laplaceliu/tycho_webgpu` | `webgpu.h` (`wgpu-native`/Dawn) + browser `navigator.gpu` |
| `window/` | [`tycho-mbt/window`](https://github.com/tycho-mbt/window) | `laplaceliu/tycho_window` | Native Wayland/X11, Win32, and Cocoa windowing + WSI |
| `shader/` | [`tycho-mbt/shader`](https://github.com/tycho-mbt/shader) | `laplaceliu/tycho_shader` | GLSL/Slang compile, pure-MoonBit SPIR-V reflection |
| `io/` | [`tycho-mbt/io`](https://github.com/tycho-mbt/io) | `laplaceliu/tycho_io` | Backend-neutral file, asset, and clock seam (`native` / `js`) |
| `image/` | [`tycho-mbt/image`](https://github.com/tycho-mbt/image) | `laplaceliu/tycho_image` | Pure-MoonBit `stb_image` v2.34 decoder (PNG/JPEG/HDR/...) |
| `math/` | [`tycho-mbt/math`](https://github.com/tycho-mbt/math) | `laplaceliu/tycho_math` | Fixed-dimension `Float` & `Double` (`f64`) graphics math |
| `geometry/` | [`tycho-mbt/geometry`](https://github.com/tycho-mbt/geometry) | `laplaceliu/tycho_geometry` | `MeshData`, parametric primitives, glTF 2.0 / OBJ IO |
| `nurbs/` | [`tycho-mbt/nurbs`](https://github.com/tycho-mbt/nurbs) | `laplaceliu/tycho_nurbs` | `Double`-precision B-spline / NURBS & 2D CAD kernel |
| `nurbs_mesh/` | [`tycho-mbt/nurbs_mesh`](https://github.com/tycho-mbt/nurbs_mesh) | `laplaceliu/tycho_nurbs_mesh` | Adapter from `tycho_nurbs` tessellations to `MeshData` |
| `3d/` | [`tycho-mbt/3d`](https://github.com/tycho-mbt/3d) | `laplaceliu/tycho_3d` | Three.js-style 3D forward PBR renderer & scene graph |
| `2d/` | [`tycho-mbt/2d`](https://github.com/tycho-mbt/2d) | `laplaceliu/tycho_2d` | Skia/Impeller-style 2D vector, text, and filter engine |
| `ui/` | [`tycho-mbt/ui`](https://github.com/tycho-mbt/ui) | `laplaceliu/tycho_ui` | Flutter-style declarative UI with `Signal[T]` reactivity |
| `codegen/` | [`tycho-mbt/codegen`](https://github.com/tycho-mbt/codegen) | `laplaceliu/tycho_codegen` | Binding generator for Vulkan / DX12 *(not published)* |
| `examples/` | [`tycho-mbt/examples`](https://github.com/tycho-mbt/examples) | `laplaceliu/tycho_examples` | Cross-target & L0 verification examples *(not published)* |
