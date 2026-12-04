# Headless-First & Window Contract (`exwin`)

In Tycho, **every example is a test first and a demo second**. Rather than duplicating CLI parsing, window management, and PNG capture in each chapter's code, `examples/exwin` and `examples/exwin_rhi` enforce a single contract across native and browser targets.

## 1. Unified CLI & Environment Flags

Every runnable example parses its options once at the start of `run()` via `@exwin.Options::parse("<group>/<name>")`:

| Flag | Environment Variable | Meaning |
|---|---|---|
| `--window` | `TYCHO_WINDOW=1` | Open an interactive window (otherwise runs headless) |
| `--screenshot <path>` | `TYCHO_SCREENSHOT=<path>` | Write the verified frame as an 800×600 PNG |
| `--size <W>x<H>` | `TYCHO_SIZE=<W>x<H>` | Window size, default `800x600` |
| `--backend <name>` | `TYCHO_BACKEND=<name>` | Select backend: `auto`, `vulkan`, `dx12`, `webgpu`, `metal` |
| `--frames <N>` | `TYCHO_FRAMES=<N>` | Stop after `N` interactive frames |
| `--help` | — | Print usage and exit `0` |

On browser `js` targets, `exwin` reads `globalThis.__tycho_env` and URL query parameters (e.g. `?screenshot=/capture.png&backend=webgpu&window=1`) identically.

## 2. Headless Verification First, Window Second

```moonbit
pub async fn run() -> Unit {
  let opts = @exwin.Options::parse("rhi/triangle")
  let dev = @exwin_rhi.open_device(opts)
  // 1. Render offscreen, read back pixels, assert correctness
  // 2. Capture screenshot if --screenshot was passed
  // 3. Only if opts.window is true, open swapchain and run interactive loop
}
```

Key invariants:
- **Zero window creation on the headless path**: CI runners (such as Linux `lavapipe`, Windows `WARP`, or Android `adb`) run offscreen verification without needing a display server.
- **800×600 opaque PNGs**: `opts.capture` / `@exwin_rhi.capture` exports the exact verified buffer, letterboxing if needed on desktop/browser.
- **Structured result lines**: Every example prints `[<group>/<name>] OK — ...` (or `FAIL` / `SKIP`) so `tools/run-ci-suite.py` can classify every run and fail on validation errors.

## 3. Shared Window Loop

Interactive examples use `@exwin_rhi.next_frame_async(sc)` or `@exwin_rhi.run_window`, which automatically handle `Esc`, window close buttons, `sync_size()`, and browser `requestAnimationFrame` yielding via `@app.next_frame`.
