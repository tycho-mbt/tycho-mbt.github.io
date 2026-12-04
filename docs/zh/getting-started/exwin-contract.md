# 无头测试优先与窗口契约 (`exwin`)

在 Tycho 中，**每个示例首先是一个自动化测试，其次才是交互演示**。`examples/exwin` 与 `examples/exwin_rhi` 在原生桌面、Android 和浏览器之间统一了命令行参数解析、窗口循环与 PNG 截图导出策略，避免每个示例重复编写样板代码。

## 1. 统一的 CLI 与环境变量参数

每个可运行示例在 `run()` 开头通过 `@exwin.Options::parse("<group>/<name>")` 一次性解析参数：

| 命令行参数 | 环境变量 | 含义 |
|---|---|---|
| `--window` | `TYCHO_WINDOW=1` | 打开交互窗口（默认以无头离屏模式运行） |
| `--screenshot <path>` | `TYCHO_SCREENSHOT=<path>` | 将经过校验的帧保存为 800×600 PNG |
| `--size <W>x<H>` | `TYCHO_SIZE=<W>x<H>` | 窗口尺寸，默认 `800x600` |
| `--backend <name>` | `TYCHO_BACKEND=<name>` | 选择后端：`auto`、`vulkan`、`dx12`、`webgpu`、`metal` |
| `--frames <N>` | `TYCHO_FRAMES=<N>` | 交互渲染 `N` 帧后自动退出 |
| `--help` | — | 打印用法并退出（返回码 `0`） |

在浏览器 `js` 目标下，`exwin` 会以完全一致的语义读取 `globalThis.__tycho_env` 和 URL 查询参数（例如 `?screenshot=/capture.png&backend=webgpu&window=1`）。

## 2. 无头校验在先，窗口呈现于后

```moonbit
pub async fn run() -> Unit {
  let opts = @exwin.Options::parse("rhi/triangle")
  let dev = @exwin_rhi.open_device(opts)
  // 1. 离屏渲染、回读像素并执行自动化断言
  // 2. 若指定了 --screenshot，则保存该帧截图
  // 3. 仅当 opts.window 为 true 时，才创建交换链并进入交互循环
}
```

核心契约：
- **无头路径零窗口创建**：CI 运行环境（如 Linux `lavapipe`、Windows `WARP`、Android `adb`）无需显示服务器即可完成全套像素校验。
- **800×600 不透明 PNG**：`opts.capture` / `@exwin_rhi.capture` 在桌面和浏览器上导出完全一致的 800×600 图像（必要时自动黑边居中缩放）。
- **结构化结果行**：每个示例输出 `[<group>/<name>] OK — ...`（或 `FAIL` / `SKIP`），供 `tools/run-ci-suite.py` 自动分类并拦截任何验证层错误。

## 3. 共享窗口主循环

交互示例统一使用 `@exwin_rhi.next_frame_async(sc)` 或 `@exwin_rhi.run_window`，自动处理 `Esc` 退出、关闭按钮、`sync_size()` 尺寸同步以及浏览器的 `requestAnimationFrame` 让出控制权（基于 `@app.next_frame`）。
