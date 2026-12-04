# Chapter 15: Low-Level Backends & Platform Matrix

> **Modules**: `tycho_vulkan`, `tycho_dx12`, `tycho_metal`, `tycho_webgpu`, `tycho_window`  
> **Matrix Source**: `tycho/matrix.toml`

While most applications target the unified `@tycho` RHI, every low-level graphics API binding in Tycho is an independent, pure-MoonBit module with **zero external link flags**.

## 15.1 Verified Backend Matrix

`tycho/matrix.toml` records the exact compilation target × backend cells verified in CI:

| Target | Backend | Driver | Platforms | Status |
|---|---|---|---|---|
| `native` | Vulkan 1.3 | `driver/vulkan` | Linux (X11 / Wayland), Windows, macOS (MoltenVK), Android | **verified** |
| `native` | Direct3D 12 | `driver/dx12` | Windows | **verified** |
| `native` | Metal | `driver/metal` | macOS (iOS seam) | **verified** |
| `native` | WebGPU (`wgpu-native v29.0.1.1`) | `driver/wgpu_native` + `wgpu_common` | Linux, Windows, macOS | **verified** |
| `js` | WebGPU (`navigator.gpu`) | `driver/wgpu_js` + `wgpu_common` | Browser (Chrome) | **verified** |

## 15.2 Low-Level Modules

- **`laplaceliu/tycho_vulkan` (`vulkan/`)**: Generated from `vk.xml` 1.4.363 via `tycho-mbt/codegen`. Vendored C headers + dynamic `vkGetInstanceProcAddr` / `vkGetDeviceProcAddr` loader.
- **`laplaceliu/tycho_dx12` (`dx12/`)**: Runtime-loaded `d3d12.dll` / `dxgi.dll` + generated full-surface COM dispatch layer covering 125+ interfaces / 2,753+ methods (100% of `d3d12.h` + `dxgi*.h`), verified on hardware and `TYCHO_DX12_WARP=1` with D3D12 Debug Layer. Includes `dx12/vulkan-interop` shared-memory + fence interop.
- **`laplaceliu/tycho_metal` (`metal/`)**: Pure C99 `dlopen` + `objc_msgSend` bindings for `MTLDevice`, `CAMetalLayer`, and Tier 2 Argument Buffers — compiles cleanly on macOS, Linux, and Windows with zero Apple SDK headers.
- **`laplaceliu/tycho_webgpu` (`webgpu/`)**: Binds `webgpu.h` via runtime `dlopen` on native (`wgpu-native` / Dawn) and typed `navigator.gpu` bindings on `js`. `tools/verify-js-parity.py` measures MAE and windowed SSIM between native Vulkan and live Chrome WebGPU PNGs.
- **`laplaceliu/tycho_window` (`window/`)**: Thin WSI & input layer over Wayland/X11 (`dlopen`), Win32 (`LoadLibraryA`), and Cocoa (`dlopen`).

## 15.3 Android Support

The `native + Vulkan` cell cross-compiles through the Android NDK toolchain:
- `tools/android/run-device-suite.py` runs headless `adb` verification and NativeActivity APKs on arm64 emulators/devices (including `SurfaceDestroyed` → `SurfaceCreated` swapchain recreation and touch input).
- `tools/android/package-gameactivity-apk.py` packages GameActivity APKs.
