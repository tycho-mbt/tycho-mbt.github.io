# 第 13 章：纹理、采样器与 Mipmap

> **模块**：`laplaceliu/tycho`、`laplaceliu/tycho_image`、`laplaceliu/tycho_io`  
> **示例**：`examples/rhi/texture`、`examples/rhi/sampler`、`examples/rhi/textures-samplers`、`examples/rhi/reflection-mipmaps`

![rhi/texture screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/texture/screenshot.png)
*`examples/rhi/texture` —— 纹理上传、采样器配置与 UV 贴图采样。*

---

## 13.1 UV 坐标与纯 MoonBit 图像解码

Tycho 遵循**左上角为 `(0, 0)`、右下角为 `(1, 1)`** 的 UV 约定，与 Vulkan、DX12、Metal、WebGPU 和 glTF 2.0 一致。`laplaceliu/tycho_image` 以纯 MoonBit 实现 `stb_image` v2.34 解码器（支持 PNG/JPEG/BMP/TGA/GIF/PSD/HDR/PNM），经 `tycho_io` 跨原生与浏览器加载。

- 颜色纹理（Albedo）使用 `TextureFormat::RGBA8Srgb`（硬件自动 sRGB $\to$ 线性解码）。
- 数据纹理（法线、粗糙度、金属度）使用线性 `TextureFormat::RGBA8`。

---

## 13.2 过滤、Mipmap 与各向异性过滤

- **放大过滤**：`Filter::Nearest`（像素风）vs. `Filter::Linear`（双线性插值）。
- **缩小过滤与 Mipmap**：远距离缩小时若无 Mipmap 会产生严重闪烁走样。开启三线性过滤（`min=Linear, mipmap=Linear`）并设置 `anisotropy=8.0` 可在掠射角地面上保持清晰细节。
- **寻址模式（`AddressMode`）**：`Repeat`、`Mirror`、`ClampToEdge`（天空盒/后处理必备）、`ClampToBorder`（阴影贴图配合 `OpaqueWhite`）。

---

## 13.3 自动图像布局与屏障追踪

在原生 Vulkan 与 DX12 中，每次读写切换都必须插入正确的内存屏障与图像布局转换。Tycho 的 RHI 驱动自动追踪每张纹理的状态：`begin_render_pass`、`bind_texture`、`bind_storage_image`、`transition_for_sampling` 与 `readback()` 会自动发出最小化的 `VkImageMemoryBarrier2` / `D3D12_RESOURCE_BARRIER`。

---

## 13.4 小结与练习

### 小结
- 颜色贴图用 `RGBA8Srgb`，数据贴图用 `RGBA8`；世界表面开启 Mipmap 与各向异性过滤。
- Tycho RHI 自动管理跨后端的纹理状态与内存屏障。

### 练习
1. 为什么阴影贴图采样器通常采用 `ClampToBorder(OpaqueWhite)` 与 `CompareOp::LessEqual`？
2. 在哪些场景下必须使用 `ClampToEdge` 而非 `Repeat`？
