# Chapter 4: Architecture & Initialization

> **Modules**: `laplaceliu/tycho` (`tycho/rhi`, `tycho/app`, `tycho/plat`, `tycho/pool`)  
> **Examples**: `examples/rhi/window`, `examples/dx12/rhi-triangle`, `examples/metal/smoke`, `examples/webgpu/smoke`

In *Introduction to 3D Game Programming with DirectX 12*, Chapter 4 walks through COM, the `ID3D12Device`, command queues/lists/allocators, fences for CPU/GPU synchronization, descriptor heaps, and double-buffered swap chains. Tycho abstracts these exact hardware concepts behind a clean, pure-MoonBit **Render Hardware Interface (RHI)** that runs identically on **Vulkan 1.3**, **Direct3D 12**, **Metal**, **WebGPU (native)**, and **WebGPU (browser JS)**.

---

## 4.1 CPU/GPU Concurrency & The Command Queue Model

Modern GPUs are asynchronous co-processors. The CPU and GPU work in parallel:
1. The **CPU** records rendering commands (`bind_pipeline`, `draw_indexed`, `dispatch`) into a `CommandBuffer`.
2. The CPU **submits** the `CommandBuffer` to the GPU queue (`dev.submit_commands(cmd, fence)` or `sc.end_frame(cmd)`).
3. The CPU does **not** wait for the GPU to finish before continuing to the next frame—instead, it uses **fences** and **frames-in-flight** (`FrameRing`) to synchronize only when reusing a frame's resources.

```
CPU Timeline:  [Record Frame 0] -> [Submit 0] -> [Record Frame 1] -> [Wait Fence 0] -> [Record Frame 2]
GPU Timeline:                      [====== Execute Frame 0 ======]   [====== Execute Frame 1 ======]
```

### The `SubAllocator` & Deferred Deletion

Because the GPU may still be reading a vertex buffer or texture from Frame $N-1$ when the CPU calls `buf.destroy()` in Frame $N$, destroying a GPU resource immediately would cause a use-after-free crash or validation error.

Tycho solves this inside `tycho/allocator.mbt`:
- GPU memory is sub-allocated from device memory blocks via a free-list allocator keyed by `MemoryLocation` (`GpuOnly`, `CpuToGpu`, `GpuToCpu`).
- Calling `destroy()` on a buffer, texture, sampler, pipeline, or heap **never calls `vkDeviceWaitIdle`**. Instead, it pushes the handle onto a **deferred deletion queue** tagged with `current_gen`.
- Whenever `Fence::wait()`, `Swapchain::end_frame()`, or `Device::wait_idle()` advances `completed_gen`, eligible handles are reclaimed automatically.

---

## 4.2 Virtual RHI Layering (`DriverRouter`)

Tycho's RHI is structured so that application code imports only `"laplaceliu/tycho" @tycho` with zero backend leakage:

| Layer | Package | Responsibility |
|---|---|---|
| **Public Façade** | `tycho/rhi` | `Device`, `Swapchain`, `Pipeline`, `Buffer`, `Texture`, `Sampler`, `Fence`, `TimestampPool`, `BindlessHeap`, `CommandBuffer` |
| **Descriptors & Errors** | `tycho/rhi/types` | `DeviceDesc`, `PipelineDesc`, `SwapchainDesc`, `RenderTargetDesc`, `DepthTargetDesc`, `TextureFormat`, `RhiError` |
| **Virtual ABI & Router** | `tycho/rhi/backend` | `RhiDriver` trait + `DriverRouter` resolving `BackendKind::{Vulkan, Dx12, Metal, WebGpu}` |
| **Isolated Drivers** | `tycho/rhi/driver/*` | `vulkan`, `dx12`, `metal`, `wgpu_native`, `wgpu_js` (enforced by `tools/check-gates.py driver-isolation`) |
| **App & Platform** | `tycho/app`, `tycho/plat`, `tycho/pool` | Async frame loop (handles pending browser `navigator.gpu`), window/input events, `FrameRing` & `RtPool` |

If a `(target, backend)` cell has no registered driver, `DriverRouter` raises `BackendUnsupported` explicitly rather than failing silently.

---

## 4.3 Device Initialization & Capabilities

In Tycho examples, `@exwin_rhi.open_device(opts)` wraps `@tycho.Device::new_desc` (and on browser `js` targets, awaits `navigator.gpu.requestAdapter` / `requestDevice`):

```moonbit
let opts = @exwin.Options::parse("rhi/window")
let dev = @exwin_rhi.open_device(opts)
let caps = dev.capabilities()
```

`DeviceCapabilities` lets your renderer adapt gracefully to hardware differences across desktop, mobile, and browser:
- `caps.device_name`: Adapter name (e.g., `"llvmpipe"`, `"NVIDIA GeForce ..."`, `"Apple Paravirtual GPU"`)
- `caps.supports_mesh_shader`: Vulkan `VK_EXT_mesh_shader` / DX12 SM 6.5 `DispatchMesh`
- `caps.supports_ray_query`: Inline Ray Query (`VK_KHR_ray_query` / DX12 SM 6.5)
- `caps.supports_bindless`: Descriptor indexing / Tier 2 Argument Buffers
- `caps.supports_timestamps`: GPU `TimestampPool` queries

### Headless Mode vs. Windowed Mode

- **Headless (`headless=true`)**: Creates a GPU device without an OS window. Rendering targets offscreen `Texture`s (`create_render_target`), and pixels are read back to CPU memory for automated assertions or `--screenshot` PNG export.
- **Windowed (`headless=false`)**: Creates a native OS window (Wayland/X11, Win32, Cocoa `CAMetalLayer`, Android `NativeActivity`) or HTML5 `<canvas>` with a swapchain.

---

## 4.4 Swapchains, Presentation & Resize Handling

A **swapchain** manages a ring of presentable back-buffers (typically 2 or 3 for double/triple buffering) to prevent screen tearing.

| `PresentMode` | Behavior | Latency vs. Tearing |
|---|---|---|
| `Fifo` | V-Sync: waits for vertical blank | Zero tearing, guaranteed on all platforms |
| `Mailbox` | Triple-buffered: replaces queued frame with latest | Zero tearing, lowest latency |
| `Immediate` | Presents immediately without waiting | Lowest latency, may tear |

```moonbit
let sc = dev.create_swapchain_desc(
  @tycho.SwapchainDesc::new(
    "Chapter 4 Window",
    opts.width,
    opts.height,
    depth=true,
    present_mode=@tycho.PresentMode::Mailbox,
  ),
)

while !sc.should_close() {
  for ev in sc.poll_events() {
    match ev {
      @tycho.Event::KeyDown(k, _) => if k == @tycho.KEY_ESCAPE { break }
      @tycho.Event::Resized(w, h) => () // swapchain adopts new size automatically
      _ => ()
    }
  }
  let cmd = sc.begin_frame_commands()
  cmd.begin_swapchain_pass(sc)
  // ... record draw calls ...
  cmd.end_swapchain_pass()
  sc.end_frame(cmd)
}
sc.destroy()
```

### Clean Shutdown & Leak Gate

Every Tycho program should destroy its resources in reverse order, wait for the device to finish, and verify zero validation errors and zero leaked GPU bytes:

```moonbit
dev.wait_idle()
let errs = dev.validation_errors()       // expect 0
let leaked = dev.allocator_used_bytes()  // expect 0
dev.destroy()
```

---

## 4.5 Summary & Exercises

### Summary
- The CPU and GPU run asynchronously; `Fence` and `SubAllocator` deferred deletion keep resource lifetimes safe without stalling the GPU.
- `DriverRouter` routes `@tycho` RHI calls to `vulkan`, `dx12`, `metal`, `wgpu_native`, or `wgpu_js`.
- Always check `DeviceCapabilities` before using optional features like `mesh_shader` or `ray_query`, and verify `validation_errors() == 0` at shutdown.

### Exercises
1. Run `examples/rhi/window` with `--backend vulkan` and `--backend webgpu` (if available) and compare the printed `caps.device_name`.
2. Explain why calling `buf.destroy()` inside an active render loop does not corrupt the frame currently executing on the GPU.
