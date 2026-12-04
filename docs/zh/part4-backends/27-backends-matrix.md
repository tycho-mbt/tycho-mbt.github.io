# 第 27 章：底层后端与跨平台矩阵

> **模块**：`tycho_vulkan`、`tycho_dx12`、`tycho_metal`、`tycho_webgpu`、`tycho_window`  
> **矩阵定义**：`tycho/matrix.toml`

`tycho/matrix.toml` 记录了 CI 中经过逐像素验证的全部 `(编译目标 × 图形后端)` 单元，并由 `tools/check-gates.py` 强制校验驱动隔离：

| 编译目标 | 图形后端 | 驱动实现 | 支持平台 | 验证状态 |
|---|---|---|---|---|
| `native` | Vulkan 1.3 | `driver/vulkan` | Linux (X11 / Wayland)、Windows、macOS (MoltenVK)、Android | **verified** |
| `native` | Direct3D 12 | `driver/dx12` | Windows | **verified** |
| `native` | Metal | `driver/metal` | macOS (含 iOS 接缝) | **verified** |
| `native` | WebGPU (`wgpu-native v29.0.1.1`) | `driver/wgpu_native` + `wgpu_common` | Linux、Windows、macOS | **verified** |
| `js` | WebGPU (`navigator.gpu`) | `driver/wgpu_js` + `wgpu_common` | 浏览器 (Chrome) | **verified** |

所有底层绑定均在运行时通过 `dlopen` / `LoadLibraryA` / `objc_msgSend` 动态加载系统驱动，实现**零外部 C SDK** 与**零链接参数**；`tools/verify-js-parity.py` 则通过对比原生 Vulkan 与真实 Chrome WebGPU 的渲染 PNG（MAE 与窗口 SSIM）量化验证跨端渲染一致性。
