# Chapter 15: Low-Level Backends & Platform Matrix

> **Modules**: `tycho_vulkan`, `tycho_dx12`, `tycho_metal`, `tycho_webgpu`, `tycho_window`  
> **Matrix Source**: `tycho/matrix.toml`

Every high-level layer in Tycho (`tycho`, `tycho_2d`, `tycho_3d`, `tycho_ui`) rests on pure-MoonBit low-level API bindings that load system drivers dynamically at runtime with **zero external C SDKs** and **zero link flags**.

---

## 15.1 The Verified Backend Matrix (`matrix.toml`)

`tycho/matrix.toml` is the single source of truth for every `(target × backend)` cell, validated by `tools/check-gates.py` (`matrix-cells` and `driver-isolation`):

| Target | Backend | Driver | Platforms | Status |
|---|---|---|---|---|
| `native` | Vulkan 1.3 | `driver/vulkan` | Linux (X11 / Wayland), Windows, macOS (MoltenVK), Android | **verified** |
| `native` | Direct3D 12 | `driver/dx12` | Windows | **verified** |
| `native` | Metal | `driver/metal` | macOS (iOS seam) | **verified** |
| `native` | WebGPU (`wgpu-native v29.0.1.1`) | `driver/wgpu_native` + `wgpu_common` | Linux, Windows, macOS | **verified** |
| `js` | WebGPU (`navigator.gpu`) | `driver/wgpu_js` + `wgpu_common` | Browser (Chrome) | **verified** |

---

## 15.2 Inside Each Low-Level Binding

### 1. Vulkan 1.3 (`laplaceliu/tycho_vulkan`)
- Generated from `vk.xml` 1.4.363 by `tycho-mbt/codegen` with compile-time `_Static_assert` ABI verification.
- Vendors C headers in `vulkan/include/vulkan/` and resolves every function dynamically via `vkGetInstanceProcAddr` / `vkGetDeviceProcAddr`.
- RHI driver (`driver/vulkan`) uses Vulkan 1.3 dynamic rendering (`vkCmdBeginRendering`), `synchronization2` (`VkDependencyInfo`), automatic layout tracking, and `VkPipelineCache`.

### 2. Direct3D 12 (`laplaceliu/tycho_dx12`)
- Runtime-loads `d3d12.dll` and `dxgi.dll` via `LoadLibraryA` (works on hardware GPUs and `TYCHO_DX12_WARP=1` software rasterizer with D3D12 Debug Layer).
- Includes a generated **full-surface COM dispatch layer** covering 126 interfaces / 2,754 methods (100% of `d3d12.h` + `dxgi*.h`), verified by coverage gates (`dx12/raw-*`) and `dx12/vulkan-interop` shared-memory + fence interop.

### 3. Apple Metal (`laplaceliu/tycho_metal`)
- Binds `MTLDevice`, `CAMetalLayer`, Tier 2 Argument Buffers, and render/compute/blit encoders via pure C99 `dlopen` + `objc_msgSend`—compiles cleanly on macOS, Linux, and Windows with zero `-framework` link flags.

### 4. WebGPU Native & Browser (`laplaceliu/tycho_webgpu`)
- `webgpu/native` runtime-loads `wgpu-native` or Dawn via `webgpu.h` C ABI; `webgpu/js` binds `navigator.gpu` directly.
- Both share `tycho/rhi/driver/wgpu_common` (pure-MoonBit WGSL reflection and binding planner).
- `tools/verify-js-parity.py` renders the same scene on native Vulkan and live Chrome WebGPU, comparing exported PNGs via MAE and windowed SSIM.

### 5. Windowing & Android (`laplaceliu/tycho_window`)
- Dynamically loads Wayland (`xdg-shell`), X11, Win32 (`user32.dll`), or Cocoa (`CAMetalLayer`) at runtime.
- Android cross-builds via NDK (`tools/android/run-device-suite.py`), supporting `adb` headless tests, `NativeActivity` touch input, and `SurfaceDestroyed` $\to$ `SurfaceCreated` swapchain recreation.

---

## 15.3 Summary & Exercises

### Summary
- All five `(target × backend)` cells in `matrix.toml` are pixel-verified in CI with 0 validation errors.
- Runtime dynamic loading eliminates LunarG Vulkan SDK, Windows SDK import libs, and Apple framework link flags.

### Exercises
1. Run `python3 tools/check-gates.py` from the `tycho/` meta-repo root to see how driver isolation and math layering invariants are enforced.
2. Explain why `wgpu_common` can be shared between `driver/wgpu_native` and `driver/wgpu_js`.
