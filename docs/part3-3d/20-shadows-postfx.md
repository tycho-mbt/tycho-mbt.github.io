# Chapter 20: Shadows, Post-Processing & Anti-Aliasing

> **Examples**: `examples/rhi/shadow-hdr`, `examples/rhi/mrt-postprocess`, `examples/3d/shadow-atlas`, `examples/3d/point-shadow`, `examples/3d/ssao`, `examples/3d/taa`

![3d/shadow-atlas screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/shadow-atlas/screenshot.png)
*`examples/3d/shadow-atlas` — Multi-light tiled shadow atlas with PCF filtering.*

Direct lighting alone makes objects look like they are floating in space. **Shadows**, **ambient occlusion**, and **anti-aliasing** anchor geometry into a cohesive 3D world. This chapter covers Shadow Mapping (Luna Chapter 20), SSAO (Luna Chapter 21), MRT Post-Processing, and Temporal Anti-Aliasing (TAA).

---

## 11.1 Shadow Mapping & Percentage Closer Filtering (PCF)

A point $\mathbf{p}$ is in shadow if another surface sits between $\mathbf{p}$ and the light source. **Shadow mapping** solves this in two passes:

1. **Shadow Pass**: Render the scene from the light's point of view (`lightVP`) into a depth-only texture (`shadow_depth`, `Depth24Stencil8`).
2. **Main Pass**: Transform each fragment's world position into light clip space (`lc = ubo.lightVP * vec4(vWorldPos, 1.0)`), project to light UV `suv = lndc.xy * 0.5 + 0.5`, and compare its depth `sz` against the stored shadow map depth using a hardware `CompareOp::LessEqual` sampler!

From `examples/rhi/shadow-hdr/lit.frag`:

```glsl
vec4 lc = ubo.lightVP * vec4(vWorldPos, 1.0);
vec3 lndc = lc.xyz / lc.w;
vec2 suv = lndc.xy * 0.5 + 0.5;
float sz = clamp(lndc.z - 0.002, 0.0, 1.0);
float vis = texture(uShadowMap, vec3(suv, sz));
```

### Shadow Acne, Peter Panning & PCF
- **Shadow Acne**: Limited shadow-map resolution causes a surface to self-shadow in striped patterns. Fix this with **slope-scaled depth bias** (`depth_bias=true` on the shadow pipeline) and normal-offset bias.
- **Peter Panning**: Too much bias detaches shadows from the base of objects; tune bias carefully!
- **3×3 PCF**: Sampling a single shadow texel produces blocky, aliased shadow edges. **Percentage Closer Filtering** (`rhi/pbr-showcase`, `3d/shadow-atlas`) averages a $3\times 3$ neighborhood of hardware comparison taps for soft penumbras.

### Shadow Atlases & Point-Light Cubemaps
- **`3d/shadow-atlas`**: `tycho_3d` packs multiple directional and spot light shadow maps into tiles of a single `ShadowAtlas` texture, reducing descriptor switches.
- **`3d/point-shadow`**: Omnidirectional point lights cast shadows in all 6 directions into a **cubemap** depth texture.

---

## 11.2 Multiple Render Targets (MRT) & SSAO

In `examples/rhi/mrt-postprocess`, a single geometry pass writes simultaneously to multiple color attachments (`color_formats=[RGBA8, RGBA16F]`) plus `Depth32F`:
- Attachment 0 (`location = 0`): Albedo
- Attachment 1 (`location = 1`): View-space normals
- Depth attachment: Scene depth

### Screen-Space Ambient Occlusion (SSAO)
Local cavities, corners, and contact points receive less indirect ambient light. **SSAO** (`RendererDesc::default().with_ssao(true)`, demonstrated in `3d/ssao`) reconstructs each pixel's view-space position from the depth buffer, samples random points in a hemisphere oriented around the view-space normal, and checks how many samples fall *behind* geometry in the depth buffer:
- Tunable via `renderer.set_ssao_intensity`, `set_ssao_radius`, and `set_ssao_bias`.

---

## 11.3 Temporal Anti-Aliasing (TAA) & Atmospheric Fog

- **TAA** (`with_taa(true)`, `3d/taa`): Applies a sub-pixel Halton jitter to the camera projection matrix each frame, reprojects the previous frame's color using motion vectors, clamps history to the current neighborhood (to prevent ghosting), and blends with `set_taa_history_weight`. Call `renderer.reset_taa()` on camera cuts!
- **Atmospheric Fog**: `renderer.set_fog(@t3d.fog_linear(...))` or `@t3d.fog_exp2(...)` attenuates distant fragments toward the horizon color.

---

## 11.4 Summary & Exercises

### Summary
- Shadow mapping compares fragment depth in light space against a pre-rendered depth map; use `depth_bias` + 3×3 PCF to eliminate acne and jagged edges.
- MRTs allow G-buffer attributes (albedo, normals, depth) to be written in one pass for screen-space effects like SSAO.
- TAA amortizes supersampling across frames via sub-pixel jitter and history reprojection.

### Exercises
1. What happens in `lit.frag` if a fragment's `suv` falls outside `[0, 1]` and the shadow sampler uses `AddressMode::Repeat` instead of `ClampToBorder(OpaqueWhite)`?
2. Why does SSAO need neighborhood clamping or blurring to look smooth?
