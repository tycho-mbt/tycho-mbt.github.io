# Chapter 17: Physically Based Rendering & IBL

> **Modules**: `laplaceliu/tycho`, `laplaceliu/tycho_3d`  
> **Examples**: `examples/rhi/pbr-showcase`, `examples/3d/hdr-ibl`, `examples/3d/clearcoat`, `examples/3d/iridescence-lamp`, `examples/3d/transmission`

![rhi/pbr-showcase screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/pbr-showcase/screenshot.png)
*`examples/rhi/pbr-showcase` — Cook-Torrance GGX PBR, Cubemap IBL, 3×3 PCF shadows, HDR bloom, and ACES tone mapping.*

In Chapter 8 of *Introduction to 3D Game Programming with DirectX 12*, lighting is introduced via Lambertian diffuse and Blinn-Phong specular. Modern engines go further with **Physically Based Rendering (PBR)**, which conserves energy and models real-world microfacet surface physics so materials look consistent under any lighting environment.

---

## 10.1 Radiometry & The Reflectance Equation

At any surface point $\mathbf{p}$ with normal $\mathbf{n}$ viewed from direction $\mathbf{v}$, the outgoing radiance $L_o(\mathbf{p}, \mathbf{v})$ is the integral over the hemisphere $\Omega$ of incoming light $L_i(\mathbf{p}, \mathbf{l})$ weighted by the **BRDF** $f_r(\mathbf{l}, \mathbf{v})$ and Lambert's cosine law $\mathbf{n}\cdot\mathbf{l}$:

$$L_o(\mathbf{p}, \mathbf{v}) = \int_{\Omega} f_r(\mathbf{l}, \mathbf{v})\, L_i(\mathbf{p}, \mathbf{l})\, (\mathbf{n} \cdot \mathbf{l})\, d\mathbf{l}$$

In real-time PBR, we split this into:
1. **Direct lighting** from analytical lights (directional sun, point, spot).
2. **Indirect lighting (IBL)** from an environment cubemap (`uEnvMap`).

---

## 10.2 The Cook-Torrance Microfacet BRDF

Real surfaces are not perfectly smooth—at a microscopic scale they consist of tiny mirror-like **microfacets** oriented around the half-vector $\mathbf{h} = \text{normalize}(\mathbf{l} + \mathbf{v})$. The Cook-Torrance BRDF combines a Lambertian diffuse term with a microfacet specular term:

$$f_r(\mathbf{l}, \mathbf{v}) = k_d \frac{\mathbf{c}_{\text{albedo}}}{\pi} + \frac{D(\mathbf{h}, \alpha)\, F(\mathbf{v}, \mathbf{h}, F_0)\, G(\mathbf{n}, \mathbf{v}, \mathbf{l}, \alpha)}{4 (\mathbf{n} \cdot \mathbf{l})(\mathbf{n} \cdot \mathbf{v})}$$

1. **$D$ (Normal Distribution Function — Trowbridge-Reitz GGX)**:
   Models the fraction of microfacets aligned with $\mathbf{h}$, controlled by roughness $\alpha = r^2$:
   ```glsl
   float d_ggx(vec3 N, vec3 H, float roughness) {
       float a = roughness * roughness;
       float a2 = a * a;
       float ndoth = max(dot(N, H), 0.0);
       float denom = ndoth * ndoth * (a2 - 1.0) + 1.0;
       return a2 / max(PI * denom * denom, 0.0001);
   }
   ```
2. **$G$ (Geometry Function — Smith-Schlick GGX)**:
   Models microfacet self-shadowing and self-masking:
   ```glsl
   float g_schlick_ggx(float ndotv, float roughness) {
       float r = roughness + 1.0;
       float k = (r * r) / 8.0;
       return ndotv / max(ndotv * (1.0 - k) + k, 0.0001);
   }
   ```
3. **$F$ (Fresnel — Schlick Approximation)**:
   At grazing angles, *all* smooth surfaces become mirror-like! `F0` is `0.04` for dielectrics (plastic, wood, stone) and `albedo` for metals (`metallic = 1.0`), which have **no diffuse term** ($k_d = (1 - F)(1 - \text{metallic}) = 0$):
   ```glsl
   vec3 F0 = mix(vec3(0.04), albedo, metallic);
   vec3 F = fresnel_schlick(max(dot(H, V), 0.0), F0, roughness);
   vec3 kD = (vec3(1.0) - F) * (1.0 - metallic);
   ```

---

## 10.3 Complete 4-Pass HDR Pipeline (`rhi/pbr-showcase`)

`examples/rhi/pbr-showcase/main.mbt` implements a full PBR + HDR + Bloom + ACES pipeline directly on `@rhi`:

```
Pass 1: Shadow Depth (512x512 Depth24Stencil8)
   │
   ▼
Pass 2: Skybox + Forward PBR (800x600 RGBA16F + Depth32F)
   │
   ├──► Pass 3a: Bloom Extract (400x300 RGBA16F)
   │       └──► Pass 3b: Separable H/V Gaussian Blur
   │
   ▼
Pass 4: ACES Filmic Tone Mapping (800x600 RGBA8Srgb)
```

### HDR, Bloom & ACES Tone Mapping
Real-world sunlight and emissive orbs have radiance $> 1.0$, which would clip to flat white in an `RGBA8` buffer. Rendering into `RGBA16F` preserves unbounded HDR values:
- `bloom_extract.frag` isolates pixels brighter than `1.15`, blurs them across half-res `bloom_a`/`bloom_b`, and adds them back.
- `tonemap.frag` compresses $[0, \infty)$ HDR values into $[0, 1]$ displayable sRGB using the **ACES Filmic** curve:

```glsl
vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
```

---

## 10.4 Extended Physical Materials in `tycho_3d`

![3d/iridescence-lamp screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/iridescence-lamp/screenshot.png)
*`examples/3d/iridescence-lamp` — Binary glTF with physical glass transmission, thin-film iridescence, and HDR sky.*

`laplaceliu/tycho_3d` builds on this foundation with full glTF 2.0 PBR extensions on `MaterialDesc`:
- **Split-Sum IBL**: `renderer.set_environment` / `set_procedural_environment` (`3d/hdr-ibl`)
- **Clearcoat** (`with_clearcoat`): Secondary dielectric specular lobe for car paint and varnish (`3d/clearcoat`)
- **Sheen** (`with_sheen`): Microfiber retroreflection for cloth and velvet (`3d/hello`)
- **Iridescence** (`with_iridescence`): Thin-film interference shifts hue by viewing angle (`3d/iridescence`, `3d/iridescence-lamp`)
- **Transmission** (`with_transmission`): Physically refractive glass with IOR (`3d/transmission`)

---

## 10.5 Summary & Exercises

### Summary
- PBR enforces energy conservation via the Cook-Torrance microfacet BRDF ($D$, $G$, $F$) and metallic/roughness parameterization.
- Always render lighting in linear `RGBA16F` HDR and apply ACES tone mapping into `RGBA8Srgb` at the end.

### Exercises
1. Why do pure metals (`metallic = 1.0`) have zero Lambertian diffuse contribution ($k_d = 0$)?
2. In `rhi/pbr-showcase`, why does the emissive orb `(6.0, 4.6, 2.4)` produce a soft halo around it while a diffuse sphere `(0.8, 0.2, 0.2)` does not?
