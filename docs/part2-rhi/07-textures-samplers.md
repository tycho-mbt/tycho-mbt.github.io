# Chapter 7: Textures, Samplers & Mipmaps

> **Modules**: `laplaceliu/tycho`, `laplaceliu/tycho_image`, `laplaceliu/tycho_io`  
> **Examples**: `examples/rhi/texture`, `examples/rhi/sampler`, `examples/rhi/textures-samplers`, `examples/rhi/reflection-mipmaps`

![rhi/texture screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/texture/screenshot.png)
*`examples/rhi/texture` — Texture upload, sampler configuration, and shader sampling.*

## 7.1 Image Decoding & Backend-Neutral IO

Tycho decodes images in **pure MoonBit** via `laplaceliu/tycho_image` (a pure-MoonBit port of `stb_image` v2.34 supporting PNG, JPEG, BMP, TGA, GIF, PSD, HDR, and PNM + zlib). File access goes through `laplaceliu/tycho_io` (`read_file`, `write_file`, `asset_exists`, `now_ms`), which resolves filesystem paths on native and an in-page virtual file system on browser JS.

```moonbit
let img = @tycho.load_image("assets/albedo.png")
let (hdr_pixels, w, h) = @tycho.load_hdr_image("assets/env.hdr")
```

## 7.2 Creating Textures, Cubemaps, and Arrays

`Device` exposes constructors for 2D textures, mipmapped textures, cubemaps, texture arrays, render targets, depth targets, and compute storage textures:

- `dev.create_texture_format(w, h, format, data)`
- `dev.create_texture_mipmapped(w, h, mip_levels, format, data)`
- `dev.create_cubemap(size, format, faces)` (6 faces for IBL skyboxes and point-light shadow maps)
- `dev.create_texture_array(w, h, layers, format)`
- `dev.create_render_target(w, h, format, sample_count)`
- `dev.create_depth_texture_format(w, h, @rhi.TextureFormat::Depth32F)` (or `Depth24Stencil8`)

### Automatic Layout Tracking

On Vulkan and DX12, textures must be in the right layout/resource state before sampling, rendering, or readback. Tycho tracks each texture's current layout automatically: `begin_render_pass`, `bind_texture`, `bind_storage_image`, `blit_texture`, `transition_for_sampling`, and `readback` emit minimal `VkImageMemoryBarrier2` / `ResourceBarrier` transitions without manual boilerplate.

## 7.3 Samplers & Comparison Sampling

```moonbit
let linear_samp = dev.create_sampler_desc(
  @tycho.SamplerDesc::new(
    mag=@tycho.Filter::Linear,
    min=@tycho.Filter::Linear,
    mipmap=@tycho.Filter::Linear,
    address=@tycho.AddressMode::Repeat,
    anisotropy=8.0,
  ),
)

// Hardware PCF comparison sampler for shadow maps
let shadow_samp = dev.create_sampler_desc(
  @tycho.SamplerDesc::new(
    mag=@tycho.Filter::Linear,
    min=@tycho.Filter::Linear,
    address=@tycho.AddressMode::ClampToBorder,
    border_color=@tycho.BorderColor::OpaqueWhite,
    compare_op=Some(@tycho.CompareOp::LessEqual),
  ),
)
```

In a render pass, bind a texture and sampler together with `pass.bind_texture(pipe, slot, tex, samp)`.
