# Chapter 18: Image-Based Lighting & Spherical Harmonics

> **Modules**: `laplaceliu/tycho_3d` (`HdrImage`, `decode_hdr`, `equirect_environment_cubemap`, `procedural_environment_cubemap`, `set_environment`, `set_procedural_environment`)  
> **Examples**: `examples/3d/hdr-ibl`, `examples/3d/env-quality`, `examples/rhi/pbr-showcase`

In the real world, surfaces are illuminated not just by a few point lights, but by the entire surrounding sky, walls, and ground. **Image-Based Lighting (IBL)** captures this $360^\circ$ environment in an HDR texture and evaluates the Rendering Equation's indirect hemisphere integral in real time.

---

## 18.1 Environment Maps: Equirectangular & Cubemaps

### Equirectangular Projection
HDR environment files (`.hdr` Radiance RGBE, decoded via `@t3d.decode_hdr` / `@tycho.load_hdr_image`) are commonly stored in **equirectangular** $2:1$ longitude-latitude layout. Given a 3D unit direction $\hat{\mathbf{d}} = (x, y, z)$:

$$u = \frac{\text{atan2}(z, x)}{2\pi} + 0.5, \qquad v = \frac{\arccos(y)}{\pi}$$

`tycho_3d`'s `equirect_environment_cubemap` converts equirectangular HDR images into GPU-friendly **cubemaps** (6 square faces $+X, -X, +Y, -Y, +Z, -Z$).

### Cubemap Face Selection
Given $\hat{\mathbf{d}} = (x, y, z)$, the major axis $\max(|x|, |y|, |z|)$ selects the face, and the remaining two components divided by the major axis give $(u, v) \in [-1, 1]^2 \to [0, 1]^2$. Hardware cubemap samplers (`samplerCube`) interpolate seamlessly across face edges!

```moonbit
// Procedural or HDR equirectangular environment in tycho_3d:
renderer.set_procedural_environment(sun_dir, sky_intensity=1.0)
// Or from a decoded .hdr file:
let env = @t3d.equirect_environment_cubemap(hdr_img, face_size=256)
renderer.set_environment(env)
```

---

## 18.2 Diffuse IBL & Spherical Harmonics (SH)

Evaluating the diffuse irradiance integral $\int_\Omega L_i(\omega_i) (\hat{\mathbf{n}}\cdot\omega_i)\,d\omega_i$ per pixel at runtime would require hundreds of cubemap samples. Two real-time solutions exist:
1. **Pre-convolved Irradiance Cubemap**: Pre-integrate the cubemap into a small $32\times 32\times 6$ irradiance cubemap indexed directly by $\hat{\mathbf{n}}$.
2. **Spherical Harmonics (Ramamoorthi–Hanrahan)**: Project the environment map onto the first 9 real **Spherical Harmonic** basis functions ($L = 0, 1, 2$):
   - $L = 0$ (1 band): $Y_0^0 = \frac{1}{2\sqrt{\pi}}$ (constant ambient)
   - $L = 1$ (3 bands): $Y_1^{-1,0,1} \propto (y, z, x)$ (directional gradient)
   - $L = 2$ (5 bands): $Y_2^{-2\dots 2} \propto (xy, yz, 3z^2-1, xz, x^2-y^2)$

Because the clamped cosine lobe $\max(\hat{\mathbf{n}}\cdot\omega, 0)$ is very smooth, **9 RGB SH coefficients (27 floats)** capture $> 99\%$ of diffuse irradiance—requiring zero texture fetches per pixel!

---

## 18.3 Specular IBL: Karis Split-Sum Approximation

Unlike diffuse irradiance, glossy specular reflections depend on both viewing direction $\mathbf{v}$, normal $\hat{\mathbf{n}}$, and roughness $r$. Brian Karis (Unreal Engine 4) split the specular integral into two independent terms:

$$\int_{\Omega} f_{\text{spec}}(\mathbf{l}, \mathbf{v})\, L_i(\mathbf{l})\, (\hat{\mathbf{n}}\cdot\mathbf{l})\, d\mathbf{l} \;\approx\; \underbrace{\left(\int_{\Omega} L_i(\mathbf{l})\, D(\mathbf{h}, \alpha)\, d\mathbf{l}\right)}_{\text{1. Prefiltered Env Map}} \cdot \underbrace{\left(\int_{\Omega} f_{\text{spec}}(\mathbf{l}, \mathbf{v})\, (\hat{\mathbf{n}}\cdot\mathbf{l})\, d\mathbf{l}\right)}_{\text{2. BRDF Integration LUT}}$$

1. **Prefiltered Environment Mip Chain**: Mip level $0$ stores sharp mirror reflections ($r = 0$); higher mip levels store progressively blurrier GGX-convolved reflections ($r \in (0, 1]$), sampled using `textureLod(uPrefilterMap, R, roughness * MAX_REFLECTION_LOD)`.
2. **2D BRDF Integration LUT**: Parameterized by `(ndotv, roughness)`, storing $(A, B)$ such that the integrated specular response is simply:
   $$F_0 \cdot A + B$$

```glsl
// Sampling Split-Sum IBL in a PBR fragment shader:
vec3 R = reflect(-V, N);
vec3 prefiltered = textureLod(uPrefilterMap, R, roughness * 4.0).rgb;
vec2 brdf = texture(uBrdfLUT, vec2(max(dot(N, V), 0.0), roughness)).rg;
vec3 specular_ibl = prefiltered * (F0 * brdf.x + brdf.y);
```

---

## 18.4 Specular Occlusion & Quality (`3d/hdr-ibl`, `3d/env-quality`)

Ambient occlusion (SSAO) darkens diffuse IBL, but applying it naively to specular IBL leaves glowing edges or overly dark metals. **Specular occlusion** (Lagarde) modulates specular IBL based on $\hat{\mathbf{n}}\cdot\mathbf{v}$, roughness, and diffuse AO:

$$\text{specAO} = \text{saturate}\big((\hat{\mathbf{n}}\cdot\mathbf{v} + \text{AO})^{\exp(-16r - 1)} - 1 + \text{AO}\big)$$

---

## 18.5 Summary & Exercises

### Summary
- Equirectangular HDR images convert to 6-face cubemaps for hardware-filtered environment sampling.
- Diffuse IBL can be represented via pre-convolved irradiance cubemaps or 9-coefficient Spherical Harmonics.
- Karis's Split-Sum Approximation factors specular IBL into a roughness mip-chained prefilter cubemap and a 2D `(ndotv, roughness)` BRDF LUT.

### Exercises
1. Derive the equirectangular $(u, v)$ coordinates for $\hat{\mathbf{d}} = (0, 1, 0)$ (zenith) and $\hat{\mathbf{d}} = (1, 0, 0)$.
2. Why does the Split-Sum BRDF LUT depend *only* on `ndotv` and `roughness`, independent of `F0`?
3. Explain why `rhi/pbr-showcase` blends between `R` and `N` as roughness increases (`mix(R, N, roughness * roughness)`) when sampling a single-mip environment cubemap.
4. Why must HDR environment maps be stored in floating-point (`RGBA16F` / RGBE) rather than `RGBA8`?
5. In Spherical Harmonics diffuse lighting, why can $L \ge 3$ bands be safely ignored?
