# 第 9 章：RHI 架构与初始化

> **模块**：`laplaceliu/tycho`（`tycho/rhi`、`tycho/app`、`tycho/plat`、`tycho/pool`）  
> **示例**：`examples/rhi/window`、`examples/dx12/rhi-triangle`、`examples/metal/smoke`、`examples/webgpu/smoke`

在《Introduction to 3D Game Programming with DirectX 12》第 4 章中，作者介绍了 COM 接口、`ID3D12Device`、命令队列与分配器、围栏（Fence）、描述符堆以及双缓冲交换链。Tycho 将这些底层硬件概念统一封装在纯 MoonBit **渲染硬件接口（RHI）** 之后，使同一套业务代码可以无缝运行于 **Vulkan 1.3**、**Direct3D 12**、**Metal**、**WebGPU（原生）** 与 **WebGPU（浏览器 JS）**。

---

## 9.1 CPU/GPU 异步并发与命令队列模型

现代 GPU 是异步协处理器，CPU 与 GPU 并行工作：
1. **CPU** 将渲染命令（`bind_pipeline`、`draw_indexed`、`dispatch`）录制到 `CommandBuffer`。
2. **CPU** 通过 `dev.submit_commands(cmd, fence)` 或 `sc.end_frame(cmd)` 将命令提交给 GPU 队列。
3. **CPU** 不会立即阻塞等待 GPU 完成，而是借助 **Fence** 与 **双帧飞行环（`FrameRing`）** 在安全复用资源时才同步。

### `SubAllocator` 与延迟销毁（Deferred Deletion）
因为第 $N$ 帧 CPU 调用 `buf.destroy()` 时，GPU 可能仍在读取第 $N-1$ 帧的该缓冲区，立即释放会导致崩溃或验证错误。`tycho/allocator.mbt` 将 GPU 资源销毁推迟到 `current_gen` 推进之后自动回收，彻底避免调用阻塞性的 `vkDeviceWaitIdle`。

---

## 9.2 虚拟 RHI 分层与 `DriverRouter`

| 层级 | 包路径 | 职责 |
|---|---|---|
| **公共门面** | `tycho/rhi` | `Device`、`Swapchain`、`Pipeline`、`Buffer`、`Texture`、`Sampler`、`Fence`、`CommandBuffer` |
| **描述符与错误** | `tycho/rhi/types` | `DeviceDesc`、`PipelineDesc`、`SwapchainDesc`、`RenderTargetDesc`、`TextureFormat`、`RhiError` |
| **虚拟 ABI 与路由** | `tycho/rhi/backend` | `RhiDriver` trait 与 `DriverRouter`，按 `BackendKind` 分发 |
| **隔离驱动** | `tycho/rhi/driver/*` | `vulkan`、`dx12`、`metal`、`wgpu_native`、`wgpu_js` |
| **应用与平台** | `tycho/app`, `tycho/plat`, `tycho/pool` | 异步帧循环（兼容浏览器 `navigator.gpu`）、窗口输入、`FrameRing` |

---

## 9.3 设备初始化、能力探测与交换链

```moonbit
let opts = @exwin.Options::parse("rhi/window")
let dev = @exwin_rhi.open_device(opts)
let caps = dev.capabilities()
// 检查 caps.supports_mesh_shader, caps.supports_ray_query, caps.supports_bindless
```

打开交互窗口时，创建交换链并进入主循环：

```moonbit
let sc = dev.create_swapchain_desc(
  @tycho.SwapchainDesc::new(
    "Chapter 9 Window",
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
  // 录制绘制命令...
  cmd.end_swapchain_pass()
  sc.end_frame(cmd)
}
sc.destroy()
dev.wait_idle()
let errs = dev.validation_errors() // 期望为 0
dev.destroy()
```

---

## 9.4 小结与练习

### 小结
- `DriverRouter` 将统一 RHI 调用路由到五大隔离后端；`SubAllocator` 延迟销毁保证异步安全。
- 始终在退出前校验 `validation_errors() == 0` 与 `allocator_used_bytes() == 0`。

### 练习
1. 使用 `--backend vulkan` 与 `--backend webgpu` 运行 `examples/rhi/window`，对比输出的 `caps.device_name`。
2. 解释为什么在帧循环中调用 `buf.destroy()` 不会破坏正在 GPU 上执行的上一帧渲染。
