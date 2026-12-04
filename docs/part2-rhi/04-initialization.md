# Chapter 4: Architecture & Initialization

> **Modules**: `laplaceliu/tycho` (`tycho/rhi`, `tycho/app`, `tycho/plat`)  
> **Examples**: `examples/rhi/window`, `examples/dx12/rhi-triangle`, `examples/metal/smoke`, `examples/webgpu/smoke`

In *Introduction to 3D Game Programming with DirectX 12*, Chapter 4 introduces the COM interfaces, device creation, fences, descriptor heaps, and the swap chain. Tycho unifies these concepts behind a single **Render Hardware Interface (RHI)** that routes cleanly to **Vulkan 1.3**, **Direct3D 12**, **Metal**, **WebGPU (native)**, and **WebGPU (browser JS)**.

## 4.1 The Virtual RHI & `DriverRouter`

Tycho's RHI is split into clean layers:
- **`tycho/rhi/types`**: Backend-agnostic descriptors (`DeviceDesc`, `PipelineDesc`, `SwapchainDesc`, `RenderTargetDesc`, `DepthTargetDesc`), enums (`TextureFormat`, `BufferKind`, `MemoryLocation`, `BackendKind`), and `RhiError`.
- **`tycho/rhi`**: The public façade (`Device`, `Swapchain`, `Pipeline`, `Buffer`, `Texture`, `Sampler`, `Fence`, `CommandBuffer`). Contains **zero** direct Vulkan/DX12/Metal/WebGPU calls.
- **`tycho/rhi/driver/*`**: Isolated `RhiDriver` implementations (`vulkan`, `dx12`, `metal`, `wgpu_native`, `wgpu_js`) registered with `DriverRouter`.
- **`tycho/app`**: Target-agnostic async frame loop (handles browser `navigator.gpu` pending device initialization and `requestAnimationFrame` without blocking promises).

## 4.2 Opening a Device & Checking Capabilities

In `examples/exwin_rhi`, `@exwin_rhi.open_device(opts)` wraps `@tycho.Device::new_desc` with `--backend` selection (`auto`, `vulkan`, `dx12`, `metal`, `webgpu`):

```moonbit
let opts = @exwin.Options::parse("rhi/window")
let dev = @exwin_rhi.open_device(opts)
let caps = dev.capabilities()
// Inspect caps.device_name, caps.supports_mesh_shader,
// caps.supports_ray_query, caps.supports_bindless, caps.supports_timestamps
```

When `headless=true` (the default when `--window` is not passed), no OS window is created; rendering targets offscreen `Texture`s and reads pixels back for verification.

## 4.3 Swapchains & The Frame Loop

When presenting to a window (`--window`), create a swapchain and record commands each frame:

```moonbit
let sc = dev.create_swapchain_desc(
  @tycho.SwapchainDesc::new(
    "Window Title",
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
      _ => ()
    }
  }
  let cmd = sc.begin_frame_commands()
  cmd.begin_swapchain_pass(sc)
  // record draw commands...
  cmd.end_swapchain_pass()
  sc.end_frame(cmd)
}
sc.destroy()
```

In cross-target examples (supporting both native and browser JS), `@exwin_rhi.open` + `@exwin_rhi.run_window` / `@exwin_rhi.next_frame_async` manage the async frame loop identically across desktop and Chrome.

## 4.4 Deferred Deletion & Validation

Tycho's `SubAllocator` tracks a submission generation (`current_gen`). Calling `buf.destroy()` or `tex.destroy()` enqueues the GPU handle for **deferred deletion** rather than stalling the pipeline with `vkDeviceWaitIdle`. Resources are reclaimed automatically as `Fence::wait()`, `Swapchain::end_frame()`, or `Device::wait_idle()` advances `completed_gen`.

Before exiting, every example checks:
```moonbit
let errs = dev.validation_errors() // must be 0
let leaked = dev.allocator_used_bytes() // 0 after destroy() + wait_idle()
```
