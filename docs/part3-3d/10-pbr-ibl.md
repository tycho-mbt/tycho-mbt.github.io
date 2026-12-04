# Chapter 10: Physically Based Rendering & IBL

> **Modules**: `laplaceliu/tycho`, `laplaceliu/tycho_3d`  
> **Examples**: `examples/rhi/pbr-showcase`, `examples/3d/hdr-ibl`, `examples/3d/clearcoat`, `examples/3d/iridescence-lamp`, `examples/3d/transmission`

![rhi/pbr-showcase screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/pbr-showcase/screenshot.png)
*`examples/rhi/pbr-showcase` — Cook-Torrance GGX PBR, Cubemap IBL, 3×3 PCF shadows, HDR bloom, and ACES tone mapping.*

## 10.1 The Cook-Torrance Microfacet BRDF

In `rhi/pbr-showcase` and `tycho_3d`, surface shading models physically based reflectance using the Cook-Torrance microfacet BRDF:

$$f_r(\mathbf{l}, \mathbf{v}) = k_d \frac{\mathbf{c}_{\text{albedo}}}{\pi} + \frac{D(\mathbf{h}, \alpha)\, F(\mathbf{v}, \mathbf{h}, F_0)\, G(\mathbf{n}, \mathbf{v}, \mathbf{l}, \alpha)}{4 (\mathbf{n} \cdot \mathbf{l})(\mathbf{n} \cdot \mathbf{v})}$$

where:
- **$D$ (Normal Distribution Function)**: Trowbridge-Reitz GGX, controlled by roughness $\alpha = r^2$.
- **$F$ (Fresnel)**: Schlick approximation $F_0 + (1 - F_0)(1 - \mathbf{v}\cdot\mathbf{h})^5$, blending between dielectric $F_0 \approx 0.04$ and metallic $F_0 = \mathbf{c}_{\text{albedo}}$.
- **$G$ (Geometry)**: Smith-Schlick GGX shadowing/masking.

## 10.2 Multi-Pass PBR Pipeline (`rhi/pbr-showcase`)

`examples/rhi/pbr-showcase/main.mbt` demonstrates the complete 4-pass HDR PBR pipeline directly over `@rhi`:

1. **Pass 1 — Depth-Only Shadow Map (`512×512`)**: Renders the scene from the directional light's orthographic view-projection (`lightVP`) into a `Depth24Stencil8` target with depth bias enabled.
2. **Pass 2 — Skybox + Forward PBR (`RGBA16F` + `Depth32F`)**: Draws the procedural `env_cube` skybox, then renders a 2×5 grid of metallic and dielectric spheres across roughness `[0.12 .. 0.90]` plus a bright emissive orb `(6.0, 4.6, 2.4)`.
3. **Pass 3 — Half-Res Bloom (`400×300`)**: Extracts HDR highlights above threshold into `bloom_a`, then applies separable horizontal (`bloom_a` → `bloom_b`) and vertical (`bloom_b` → `bloom_a`) Gaussian blur.
4. **Pass 4 — ACES Tone Mapping (`RGBA8Srgb`)**: Combines `hdr_rt` + `bloom_a` and applies ACES filmic tone mapping into the final sRGB output.

## 10.3 Extended Physical Materials in `tycho_3d`

![3d/iridescence-lamp screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/iridescence-lamp/screenshot.png)
*`examples/3d/iridescence-lamp` — Binary glTF with physical glass transmission, thin-film iridescence, and HDR sky.*

`tycho_3d` extends the standard metallic-roughness PBR model with modern glTF 2.0 material extensions via `MaterialDesc`:
- **Clearcoat** (`with_clearcoat`): Dual-lobe specular for car paint and lacquered surfaces (`3d/clearcoat`)
- **Sheen** (`with_sheen`): Grazing-angle retroreflection for cloth and velvet (`3d/hello`)
- **Iridescence** (`with_iridescence`): Thin-film interference for soap bubbles, oil slicks, and coated glass (`3d/iridescence`, `3d/iridescence-lamp`)
- **Transmission** (`with_transmission`): Refractive physical glass with IOR (`3d/transmission`)
- **Split-Sum IBL**: Equirectangular `.hdr` or procedural cubemap environments via `renderer.set_environment` / `renderer.set_procedural_environment` (`3d/hdr-ibl`)
