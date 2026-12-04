# Chapter 13: Textures, Samplers & Mipmaps

> **Modules**: `laplaceliu/tycho`, `laplaceliu/tycho_image`, `laplaceliu/tycho_io`  
> **Examples**: `examples/rhi/texture`, `examples/rhi/sampler`, `examples/rhi/textures-samplers`, `examples/rhi/reflection-mipmaps`

![rhi/texture screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/texture/screenshot.png)
*`examples/rhi/texture` — Texture upload, sampler configuration, and UV-mapped fragment sampling.*

Geometric detail alone is rarely enough—bricks, wood grain, metal scratches, and environment reflections come from **textures**. In this chapter, we examine texture coordinates, filtering, mipmapping, anisotropic filtering, cubemaps, and Tycho's automatic layout tracking.

---

## 7.1 Texture Coordinates & Image Decoding

A 2D texture is addressed by normalized $(u, v) \in [0, 1]^2$ coordinates:
- Tycho follows the **top-left UV origin** convention (`(0, 0)` at top-left, `(1, 1)` at bottom-right), matching Vulkan, Direct3D 12, Metal, WebGPU, and glTF 2.0.
- `laplaceliu/tycho_image` decodes PNG, JPEG, BMP, TGA, GIF, PSD, HDR (Radiance `.hdr` RGBE), and PNM in **pure MoonBit** (a port of `stb_image` v2.34 with zero C code).
- `laplaceliu/tycho_io` provides the backend-neutral `read_file` / `write_file` / `asset_exists` seam so image loading works identically on desktop, Android, and browser JS.

```moonbit
let img = @tycho.load_image("assets/albedo.png")
let tex = dev.create_texture_format(
  img.width,
  img.height,
  @rhi.TextureFormat::RGBA8Srgb,
  img.pixels,
)
```

### Linear vs. sRGB Texture Formats
Human vision is logarithmic, so color textures (albedo, diffuse, UI icons) are almost always stored gamma-encoded in **sRGB**.
- Use **`RGBA8Srgb`** for color/albedo textures: the GPU hardware automatically converts sRGB $\to$ linear ($c^{2.2}$) upon sampling!
- Use **`RGBA8`** (linear) for **data textures** such as normal maps, roughness/metallic maps, and height maps—never apply sRGB decoding to normals!

---

## 7.2 Texture Types in Tycho

| Texture Type | Constructor | Primary Use |
|---|---|---|
| **2D Texture** | `create_texture_format` | Albedo, normal, roughness maps |
| **Mipmapped 2D** | `create_texture_mipmapped` | Pre-filtered LOD chains for minification |
| **Cubemap (6 faces)** | `create_cubemap` | Skyboxes, IBL environment maps, point-light shadows |
| **2D Texture Array** | `create_texture_array` | Terrain splatting, shadow cascades, sprite sheets |
| **Render Target** | `create_render_target` | Offscreen color (`RGBA8`, `RGBA16F` HDR, `RGBA8Srgb`) |
| **Depth/Stencil** | `create_depth_texture_format` | `Depth32F` or `Depth24Stencil8` |
| **Storage Texture** | `create_storage_texture` | Compute shader `imageStore` / `textureStore` targets |

---

## 7.3 Filtering, Mipmapping & Anisotropic Filtering

When a textured triangle is rendered, the size of a screen pixel rarely matches the size of a texel:
- **Magnification** (camera is close; 1 texel covers many pixels):
  - `Filter::Nearest`: blocky, pixel-art look.
  - `Filter::Linear`: bilinear interpolation of the 4 nearest texels.
- **Minification** (camera is far; many texels fall inside 1 pixel):
  Without mipmaps, sampling 1 texel per pixel causes severe **shimmering / aliasing**.
  - **Mipmaps** precompute a pyramid of half-resolution images ($256\times256 \to 128\times128 \to \dots \to 1\times1$).
  - **Trilinear filtering** (`min=Linear, mipmap=Linear`) blends bilinearly within the two closest mip levels and linearly between them.
- **Anisotropic Filtering (`anisotropy=8.0`)**:
  When viewing a floor or road at a grazing angle, a square screen pixel projects to a long, thin footprint in texture space. Isotropic mipmaps blur it excessively; anisotropic filtering takes multiple samples along the major axis of the footprint to keep distant floors crisp.

```moonbit
let samp = dev.create_sampler_desc(
  @tycho.SamplerDesc::new(
    mag=@tycho.Filter::Linear,
    min=@tycho.Filter::Linear,
    mipmap=@tycho.Filter::Linear,
    address=@tycho.AddressMode::Repeat,
    anisotropy=8.0,
  ),
)
```

### Address Modes (`AddressMode`)
What happens when $u$ or $v$ falls outside $[0, 1]$?
- `Repeat`: tiles seamlessly ($u \bmod 1$).
- `Mirror`: mirrors every tile.
- `ClampToEdge`: clamps to $[0, 1]$ (essential for skyboxes and post-processing!).
- `ClampToBorder`: returns `BorderColor` (`OpaqueWhite` is standard for shadow maps outside the light frustum).

---

## 7.4 Automatic Layout & Barrier Tracking

In raw Vulkan and Direct3D 12, one of the most error-prone tasks is inserting image layout transitions (`UNDEFINED` $\to$ `COLOR_ATTACHMENT_OPTIMAL` $\to$ `SHADER_READ_ONLY_OPTIMAL` $\to$ `TRANSFER_SRC_OPTIMAL`) before every pass.

Tycho's RHI drivers track every texture's current state automatically:
- Calling `begin_render_pass` transitions color/depth attachments to render-target/depth-write states.
- Calling `bind_texture` transitions the texture to shader-read state.
- Calling `bind_storage_image` transitions it to general/UAV storage state.
- Calling `transition_for_sampling` or `tex.readback()` emits the exact minimal `VkImageMemoryBarrier2` (Vulkan `synchronization2`) or `D3D12_RESOURCE_BARRIER` (DX12).

---

## 7.5 Summary & Exercises

### Summary
- Use `RGBA8Srgb` for color textures and `RGBA8` for linear data (normals, roughness).
- Always enable mipmaps + trilinear/anisotropic filtering for 3D world surfaces, and `ClampToEdge` for post-processing/skyboxes.
- Tycho's RHI handles image layout transitions automatically across Vulkan, DX12, Metal, and WebGPU.

### Exercises
1. Why does using `RGBA8Srgb` for a tangent-space normal map tilt all the normals and produce incorrect lighting?
2. In `SamplerDesc`, why do shadow maps use `AddressMode::ClampToBorder` with `BorderColor::OpaqueWhite` instead of `Repeat`?
