# Chapter 16: Lighting Theory: From Lambert to the Rendering Equation

> **Modules**: `laplaceliu/tycho_3d` (`Light`, `MaterialDesc`), `laplaceliu/tycho`  
> **Examples**: `examples/rhi/shadow-hdr`, `examples/rhi/pbr-showcase`, `examples/3d/hello`

Before physically based rendering (Chapter 17) became standard, real-time graphics evolved through empirical local illumination models—Lambertian diffuse, Phong, and Blinn-Phong—which culminated in Kajiya's **Rendering Equation**. Understanding both the classical models and the physics they approximate is essential for writing and debugging shaders.

---

## 16.1 Analytical Light Sources (`tycho_3d::Light`)

`tycho_3d` provides five light types matching standard real-time engines:

1. **Directional Light (`Light::directional`)**: Infinitely distant light (e.g., the sun) with parallel rays $\hat{\mathbf{l}}$ and zero distance attenuation.
2. **Point Light (`Light::point`)**: Radiates isotropically from position $\mathbf{p}_L$. By conservation of energy over a sphere of area $4\pi r^2$, intensity falls off as $1/r^2$. To ensure finite range $R$ in real-time engines, we multiply by a smooth window function:
   $$w(d, R) = \text{saturate}\!\left(1 - \left(\frac{d}{R}\right)^4\right)^2$$
3. **Spot Light (`Light::spot`)**: A point light restricted to a cone around direction $\hat{\mathbf{d}}_{\text{spot}}$ with inner angle $\theta_{\text{inner}}$ and outer angle $\theta_{\text{outer}}$:
   $$s = \text{smoothstep}(\cos\theta_{\text{outer}}, \cos\theta_{\text{inner}}, -\hat{\mathbf{l}} \cdot \hat{\mathbf{d}}_{\text{spot}})$$
4. **Ambient & Hemisphere Lights (`Light::ambient`, `Light::hemisphere`)**: Cheap approximations of indirect sky/ground bounce light (`lerp(ground_color, sky_color, 0.5 * n.y + 0.5)`).

---

## 16.2 Lambert's Cosine Law & Diffuse Reflection

Consider a beam of parallel light of cross-sectional area $A$ hitting a flat surface tilted at angle $\theta$ relative to the surface normal $\hat{\mathbf{n}}$ ($\cos\theta = \hat{\mathbf{n}} \cdot \hat{\mathbf{l}}$). The beam spreads over a larger surface area $A / \cos\theta$, so the irradiance per unit surface area drops by $\cos\theta$:

$$E = E_0 \max(\hat{\mathbf{n}} \cdot \hat{\mathbf{l}}, 0)$$

### Why Divide Diffuse Albedo by $\pi$?
A **Lambertian** surface scatters incoming light equally in all directions over the upper hemisphere $\Omega$, so its BRDF is a constant $f_d = c$. Integrating $f_d \cos\theta$ over the hemisphere must be $\le 1$ to conserve energy:

$$\int_{\Omega} c \cos\theta\,d\omega = \int_0^{2\pi} \int_0^{\pi/2} c \cos\theta \sin\theta\,d\theta\,d\phi = c \cdot 2\pi \cdot \frac{1}{2} = \pi c \le 1 \implies f_d = \frac{\mathbf{c}_{\text{albedo}}}{\pi}$$

---

## 16.3 Phong & Blinn-Phong Specular Models

Real surfaces also exhibit glossy highlights.
- **Phong**: Reflects light vector $\mathbf{l}$ across $\mathbf{n}$ ($\mathbf{r} = \text{reflect}(-\mathbf{l}, \mathbf{n})$) and raises $(\mathbf{r}\cdot\mathbf{v})^s$ to shininess power $s$. Problem: when $\mathbf{r}\cdot\mathbf{v} < 0$ at grazing angles, clamping creates sharp cutoffs.
- **Blinn-Phong**: Uses the **half-vector** $\mathbf{h} = \text{normalize}(\mathbf{l} + \mathbf{v})$ and evaluates $(\mathbf{n}\cdot\mathbf{h})^s$. Notice that $\mathbf{n}\cdot\mathbf{h}$ is always $\ge 0$ when $\mathbf{l}$ and $\mathbf{v}$ are above the surface, and matches microfacet theory (Chapter 17)!

### Blinn-Phong Multi-Light Fragment Shader

```glsl
vec3 eval_blinn_phong(vec3 N, vec3 V, vec3 L, vec3 lightColor, vec3 albedo, float shininess) {
    float ndotl = max(dot(N, L), 0.0);
    vec3 H = normalize(L + V);
    float norm_factor = (shininess + 8.0) / (8.0 * 3.14159265);
    float spec = pow(max(dot(N, H), 0.0), shininess) * norm_factor;
    vec3 diff = albedo / 3.14159265;
    return (diff + vec3(spec)) * lightColor * ndotl;
}
```

---

## 16.4 Kajiya's Rendering Equation

In 1986, James Kajiya unified all light transport into a single integral equation:

$$L_o(\mathbf{p}, \omega_o) = L_e(\mathbf{p}, \omega_o) + \int_{\Omega} f_r(\mathbf{p}, \omega_i, \omega_o)\, L_i(\mathbf{p}, \omega_i)\, (\hat{\mathbf{n}} \cdot \omega_i)\, d\omega_i$$

Every term has a clear physical meaning:
- $L_o(\mathbf{p}, \omega_o)$: Outgoing radiance toward the viewer.
- $L_e(\mathbf{p}, \omega_o)$: Emitted radiance (self-illumination).
- $f_r(\mathbf{p}, \omega_i, \omega_o)$: **BRDF** (Bidirectional Reflectance Distribution Function), which must satisfy **positivity** ($f_r \ge 0$), **Helmholtz reciprocity** ($f_r(\omega_i, \omega_o) = f_r(\omega_o, \omega_i)$), and **energy conservation** ($\int_\Omega f_r \cos\theta_i\,d\omega_i \le 1$).

### Taxonomy of Scattering Functions
- **BRDF**: Surface reflection (opaque materials).
- **BTDF**: Surface transmission/refraction (glass, water).
- **BSDF**: Combined reflection + transmission (`MaterialDesc::with_transmission`).
- **BSSRDF**: Subsurface scattering (skin, marble, wax).

---

## 16.5 Limitations Leading to PBR (Chapter 17)

Classical Blinn-Phong lacks two critical physical behaviors:
1. **No Fresnel grazing boost**: Real dielectrics become nearly 100% reflective at grazing angles ($\mathbf{v}\cdot\mathbf{n} \to 0$).
2. **Ad-hoc energy conservation**: Artists can easily set diffuse + specular $> 1.0$, making surfaces glow unnaturally under bright IBL.

Chapter 17 replaces Blinn-Phong with the physically based **Cook-Torrance GGX** BRDF.

---

## 16.6 Summary & Exercises

### Summary
- Analytical lights (`directional`, `point`, `spot`, `hemisphere`) provide direct illumination; point/spot lights use inverse-square falloff with a smooth range window.
- Energy conservation requires dividing Lambertian diffuse albedo by $\pi$.
- Kajiya's Rendering Equation governs all light transport; Blinn-Phong is a pre-PBR approximation that Chapter 17 upgrades to Cook-Torrance GGX.

### Exercises
1. Evaluate $\int_{\Omega} \cos\theta\,d\omega = \pi$ by integrating in spherical coordinates $\theta \in [0, \pi/2], \phi \in [0, 2\pi]$.
2. Why does Blinn-Phong require roughly $4\times$ the shininess exponent $s$ of Phong to produce a highlight of the same angular width?
3. Show that the window function $w(d, R) = \text{saturate}(1 - (d/R)^4)^2$ has zero value and zero derivative at $d = R$.
4. Explain the difference between **local illumination** (direct lights only) and **global illumination** (recursive $L_i$ bounces).
5. In `tycho_3d`, which `Light` constructor would you use for indoor streetlamps along a road, and why?
