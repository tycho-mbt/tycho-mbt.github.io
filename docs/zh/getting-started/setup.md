# 快速开始与工作区搭建

Tycho 采用多模块 MoonBit 工作区组织，所有子模块均托管在 [`tycho-mbt`](https://github.com/tycho-mbt) 组织下，并由 [`tycho-mbt/tycho`](https://github.com/tycho-mbt/tycho) 作为元仓库（meta-repository）通过 git submodule 挂载到 `moon.work` 指定的路径。

## 1. 环境前置要求

- **MoonBit 工具链**（`moon` CLI）
- **Python 3**（用于运行 `tools/build.py`、`tools/check-gates.py` 及着色器/CI 工具脚本）
- **Git**（支持 submodule）
- **零外部 C SDK 依赖**：
  - Vulkan 头文件（1.4.363）已内置于 `vulkan/include/vulkan/`，`libvulkan` 在运行时动态加载。
  - Direct3D 12 在运行时动态加载 `d3d12.dll` / `dxgi.dll`，无需任何导入库。
  - Apple Metal 通过纯 C99 `dlopen` + `objc_msgSend` 绑定 `MTLDevice` 与 `CAMetalLayer`，无需 `-framework` 链接参数。
  - WebGPU 在原生端动态加载 `wgpu-native` / Dawn，在浏览器 `js` 目标下直接调用 `navigator.gpu`。

## 2. 克隆元仓库

```bash
# 首次克隆
git clone --recurse-submodules https://github.com/tycho-mbt/tycho.git
cd tycho

# 若已克隆但未拉取子模块：
git submodule update --init --recursive
```

## 3. 构建与运行示例

所有构建命令均在元仓库根目录（`tycho/`）下执行，`moon.work` 会自动解析全部子模块：

```bash
# 构建整个技术栈
python3 tools/build.py

# 原生构建并运行跨后端 RHI 示例（打开交互窗口）
moon build --target native examples/rhi/triangle/native
./_build/native/debug/build/laplaceliu/tycho_examples/rhi/triangle/native/native.exe --window

# 或以无头模式运行并导出 800x600 截图
./_build/native/debug/build/laplaceliu/tycho_examples/rhi/triangle/native/native.exe --screenshot out.png
```

### 浏览器端（基于 WebGPU 的 `js` 目标）

```bash
# 对整个模块执行 JS 目标类型检查
moon check --target js

# 为浏览器构建 RHI 或 2D 冒烟测试
moon build --target js tycho/rhi/smoke_js
moon build --target js 2d/smoke_js

# 启动有头 Chrome 进行像素级校验，或对比原生 Vulkan 与浏览器 WebGPU 渲染一致性
node tools/smoke-js.js
python3 tools/verify-js-parity.py --all-runnable
```

## 4. 在你自己的项目中引入 Tycho

在项目的 `moon.pkg` 中导入 `"laplaceliu/tycho" @tycho`（以及按需导入 `@tmath`、`@tgeo`、`@t3d`、`@t2d`、`@tui`）：

```moonbit-pkg
import {
  "laplaceliu/tycho" @tycho,
  "laplaceliu/tycho_math" @tmath,
}
pkgtype(kind: "executable")
```

无需任何 `cc-link-flags` 或外部 SDK 环境变量。
