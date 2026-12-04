# Quick Start & Workspace Setup

Tycho is organized as a multi-module MoonBit workspace under the [`tycho-mbt`](https://github.com/tycho-mbt) organization, with [`tycho-mbt/tycho`](https://github.com/tycho-mbt/tycho) serving as the meta-repository that mounts every module as a git submodule where `moon.work` expects it.

## 1. Prerequisites

- **MoonBit toolchain** (`moon` CLI)
- **Python 3** (used by `tools/build.py`, `tools/check-gates.py`, and shader/CI helpers)
- **Git** (with submodule support)
- **Zero C SDKs required**:
  - Vulkan headers (1.4.363) are vendored in `vulkan/include/vulkan/`, and `libvulkan` is loaded dynamically at runtime.
  - Direct3D 12 loads `d3d12.dll` / `dxgi.dll` at runtime with no import libs.
  - Apple Metal binds `MTLDevice` and `CAMetalLayer` via pure C99 `dlopen` + `objc_msgSend` with zero `-framework` flags.
  - WebGPU loads `wgpu-native` / Dawn dynamically on native, or `navigator.gpu` on the browser `js` target.

## 2. Cloning the Meta-Repository

```bash
# First checkout
git clone --recurse-submodules https://github.com/tycho-mbt/tycho.git
cd tycho

# Or, if you already cloned without --recurse-submodules:
git submodule update --init --recursive
```

## 3. Building & Running Examples

All build commands run from the meta-repository root (`tycho/`), where `moon.work` resolves all submodules:

```bash
# Build the entire stack
python3 tools/build.py

# Build and run a cross-target RHI example natively
moon build --target native examples/rhi/triangle/native
./_build/native/debug/build/laplaceliu/tycho_examples/rhi/triangle/native/native.exe --window

# Or run headless and save an 800x600 screenshot
./_build/native/debug/build/laplaceliu/tycho_examples/rhi/triangle/native/native.exe --screenshot out.png
```

### Browser (`js` target over WebGPU)

```bash
# Type-check the entire module for the browser
moon check --target js

# Build RHI or 2D smoke tests for the browser
moon build --target js tycho/rhi/smoke_js
moon build --target js 2d/smoke_js

# Run headed Chrome pixel checks or native-vs-browser parity
node tools/smoke-js.js
python3 tools/verify-js-parity.py --all-runnable
```

## 4. Importing Tycho in Your Own Project

In your `moon.pkg`, import `"laplaceliu/tycho" @tycho` (and optionally `@tmath`, `@tgeo`, `@t3d`, `@t2d`, `@tui`):

```moonbit-pkg
import {
  "laplaceliu/tycho" @tycho,
  "laplaceliu/tycho_math" @tmath,
}
pkgtype(kind: "executable")
```

No `cc-link-flags` or external SDK environment variables are needed.
