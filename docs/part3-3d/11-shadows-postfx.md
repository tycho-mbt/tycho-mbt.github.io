# Chapter 11: Shadows, Post-Processing & Anti-Aliasing

> **Examples**: `examples/rhi/shadow-hdr`, `examples/rhi/mrt-postprocess`, `examples/3d/shadow-atlas`, `examples/3d/point-shadow`, `examples/3d/ssao`, `examples/3d/taa`

![3d/shadow-atlas screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/shadow-atlas/screenshot.png)
*`examples/3d/shadow-atlas` — Multi-light shadow atlas with PCF filtering.*

## 11.1 Shadow Mapping & Shadow Atlases

Tycho supports directional, spot, and omnidirectional point-light shadows:
- **3×3 PCF Directional & Spot Shadows**: Sampled with a `CompareOp::LessEqual` comparison sampler (`rhi/shadow-hdr`, `3d/shadow-atlas`).
- **Shadow Atlas**: `tycho_3d` packs multiple shadow-casting lights into a single tiled shadow atlas texture, configured via `RendererDesc::default().with_shadows(true)` and `ShadowDesc`.
- **Point-Light Cubemap Shadows**: Omnidirectional shadows rendered into a 6-face cubemap (`3d/point-shadow`).

## 11.2 Multiple Render Targets (MRT) & SSAO

In `examples/rhi/mrt-postprocess`, a single render pass outputs simultaneously to multiple color attachments (`color_formats=[RGBA8, RGBA16F]`) alongside `Depth32F` to build a G-buffer (albedo + view-space normals + depth), followed by a fullscreen post-processing pass.

In `tycho_3d`, **Screen-Space Ambient Occlusion (SSAO)** (`with_ssao(true)`) samples the depth buffer in a hemisphere around each fragment to darken crevices and contact regions, tunable with `set_ssao_intensity`, `set_ssao_radius`, and `set_ssao_bias` (`3d/ssao`).

## 11.3 Temporal Anti-Aliasing (TAA) & Fog

- **TAA** (`with_taa(true)`): Jitters the camera projection sub-pixel each frame and blends with the reprojected history buffer (`set_taa_history_weight`, `reset_taa`) to smooth geometric and specular aliasing (`3d/taa`).
- **Atmospheric Fog**: `renderer.set_fog(@t3d.fog_linear(...))` or `@t3d.fog_exp2(...)` blends distant geometry smoothly into the environment.
