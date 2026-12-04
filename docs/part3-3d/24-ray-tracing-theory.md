# Chapter 24: Ray Tracing Theory & Global Illumination

> **Modules**: `laplaceliu/tycho_math` (`Ray`), `laplaceliu/tycho_3d` (`Camera::screen_ray_pixels`, `set_ray_shadows`), `laplaceliu/tycho` (`create_blas`, `create_tlas`)  
> **Examples**: `examples/3d/ray-shadow`, `examples/rhi/rayquery-stencil`, `examples/dx12/rayquery`

Rasterization projects triangles onto the screen—fast for primary visibility, but awkward for global effects like multi-bounce indirect lighting, crisp reflections, and area shadows. **Ray tracing** flips the problem around: it shoots rays from the camera into the scene and simulates light physics directly.

---

## 24.1 Camera Ray Generation & Whitted Ray Tracing

Given pixel $(p_x, p_y)$ in an $W \times H$ viewport with vertical FOV $\alpha$ and aspect ratio $r = W/H$:
1. Map pixel center $(p_x + 0.5, p_y + 0.5)$ to NDC $(x_{\text{ndc}}, y_{\text{ndc}}) \in [-1, 1]^2$.
2. Unproject through $(PV)^{-1}$ (as `Camera::screen_ray_pixels` does in `tycho_3d`) or construct the view-space ray directly:
   $$\mathbf{d}_{\text{view}} = \text{normalize}\!\left(x_{\text{ndc}} \cdot r \tan\frac{\alpha}{2},\; y_{\text{ndc}} \cdot \tan\frac{\alpha}{2},\; -1\right)$$

### Whitted Recursive Ray Tracing (1980)
Turner Whitted's classic algorithm traces three secondary ray types from each hit point $\mathbf{p}$:
- **Shadow rays**: Toward each light source to test occlusion.
- **Reflection rays**: Along $\mathbf{r} = \mathbf{i} - 2(\mathbf{i}\cdot\hat{\mathbf{n}})\hat{\mathbf{n}}$.
- **Refraction rays (Snell's Law)**: When entering a medium with index of refraction $\eta = \eta_1 / \eta_2$:
  $$\eta_1 \sin\theta_1 = \eta_2 \sin\theta_2$$
  If $1 - \eta^2(1 - (\mathbf{i}\cdot\hat{\mathbf{n}})^2) < 0$, **Total Internal Reflection (TIR)** occurs and all light reflects!

### Pedagogical CPU Ray-Tracer Sketch in MoonBit

```moonbit
// Pedagogical Whitted ray-step using @tmath primitives
fn trace_ray(ray : @tmath.Ray, sphere : @tmath.Sphere, depth : Int) -> @tmath.Vec3 {
  if depth <= 0 {
    return @tmath.Vec3::zero()
  }
  match ray.intersect_sphere(sphere) {
    Some(t) => {
      let hit = ray.at(t)
      let n = (hit - sphere.center).normalize()
      let light_dir = @tmath.Vec3::new(0.6, 0.8, 0.4).normalize()
      let ndotl = @tmath.max_f(n.dot(light_dir), 0.0)
      let refl_dir = ray.dir.reflect(n)
      let refl_ray = @tmath.Ray::new_normalized(hit + n.scale(0.001), refl_dir)
      let bounced = trace_ray(refl_ray, sphere, depth - 1)
      @tmath.Vec3::new(0.8, 0.4, 0.2).scale(ndotl) + bounced.scale(0.3)
    }
    None => @tmath.Vec3::new(0.1, 0.2, 0.4) // sky background
  }
}
```

---

## 24.2 Path Tracing & Global Illumination

Whitted ray tracing only handles mirror reflections and point lights. **Path Tracing** (Kajiya 1986) solves the full Rendering Equation (Chapter 16) via **Monte Carlo integration** (Chapter 8):

1. At each hit, sample a random bounce direction $\omega_i \sim p(\omega_i)$ (cosine-weighted for diffuse, GGX importance-sampled for glossy).
2. Recursively accumulate throughput $\beta \leftarrow \beta \cdot \frac{f_r(\omega_i, \omega_o) (\hat{\mathbf{n}}\cdot\omega_i)}{p(\omega_i)}$.
3. **Next-Event Estimation (NEE)**: Explicitly sample direct lights at every bounce (combined with BRDF sampling via MIS) to dramatically reduce variance.
4. **Russian Roulette**: After a few bounces, terminate paths probabilistically with survival probability $q = \min(\max(\beta_r, \beta_g, \beta_b), 0.95)$ and divide surviving throughput by $q$ to keep the estimator **unbiased**!

### Light Transport Notation (Heckbert)
Paths from light $L$ through diffuse ($D$) and specular ($S$) bounces to the eye $E$:
- `LDE`: Direct diffuse lighting
- `LD*E`: Multi-bounce diffuse GI (color bleeding)
- `LS+DE`: **Caustics** (light focused through glass/water onto a diffuse floor—hard for standard path tracers!)

---

## 24.3 Real-Time GI & Hybrid Rendering

Full path tracing at 60 FPS requires **denoising** (like **SVGF** — Spatiotemporal Variance-Guided Filtering) and smart sampling (**ReSTIR**). Most real-time engines—including Tycho—use **Hybrid Rendering**:
1. **Primary Visibility**: Fast rasterization (G-Buffer or Forward+).
2. **Selective Ray Queries**: Trace hardware rays only where rasterization struggles—such as **ray-traced shadows** (`tycho_3d::set_ray_shadows(true)`, `examples/3d/ray-shadow`), reflections, or ambient occlusion, backed by BLAS/TLAS acceleration structures (Chapter 25).

---

## 24.4 Summary & Exercises

### Summary
- Whitted ray tracing handles sharp reflections/refractions via Snell's law and shadow rays; Path Tracing solves full global illumination via Monte Carlo bounces, NEE, and Russian Roulette.
- Hybrid rendering combines fast rasterization for primary hits with hardware Inline Ray Query for shadows and reflections.

### Exercises
1. In the MoonBit snippet above, why do we offset the reflected ray origin by `n.scale(0.001)`? What happens if we omit that offset?
2. Compute the critical angle $\theta_c$ for Total Internal Reflection when light travels from water ($\eta_1 = 1.333$) into air ($\eta_2 = 1.0$).
3. Explain why Russian Roulette keeps the Monte Carlo path estimator unbiased when we divide surviving paths by survival probability $q$.
4. Why are caustics (`LS+DE`) notoriously noisy in naive unidirectional path tracing?
5. How does Hybrid Rendering combine the strengths of Chapter 10 (rasterization) and Chapter 25 (Inline Ray Query)?
