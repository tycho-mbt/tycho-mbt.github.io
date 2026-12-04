# Chapter 8: Probability, Sampling & Monte Carlo Integration

> **Applications**: `tycho_3d` (SSAO hemisphere kernel, TAA Halton jitter, Split-Sum IBL prefiltering, PCF Poisson disk), `tycho_math`

In Chapter 16, we will see that realistic lighting requires evaluating **Kajiya's Rendering Equation**—a 2D integral over the unit hemisphere around every surface point. Because analytical closed-form solutions do not exist for arbitrary geometry and BRDFs, modern graphics engines solve these integrals numerically using **Monte Carlo integration** and **low-discrepancy sampling**.

---

## 8.1 Probability & Expected Value Refresher

Let $X$ be a continuous random variable over domain $\Omega$ with **probability density function (PDF)** $p(x) \ge 0$ such that:

$$\int_{\Omega} p(x)\,dx = 1$$

The **cumulative distribution function (CDF)** is $P(x) = \int_{-\infty}^x p(t)\,dt$. The **expected value** and **variance** of a function $f(X)$ are:

$$E[f(X)] = \int_{\Omega} f(x) p(x)\,dx, \qquad \text{Var}[f(X)] = E[(f(X) - E[f(X)])^2]$$

---

## 8.2 The Monte Carlo Estimator

Suppose we want to estimate the integral $I = \int_{\Omega} f(x)\,dx$. Draw $N$ independent samples $X_1, \dots, X_N \sim p(x)$ (where $p(x) > 0$ whenever $f(x) \ne 0$). Define the **Monte Carlo estimator**:

$$\hat{I}_N = \frac{1}{N} \sum_{i=1}^{N} \frac{f(X_i)}{p(X_i)}$$

### Proof of Unbiasedness

$$E[\hat{I}_N] = \frac{1}{N} \sum_{i=1}^{N} \int_{\Omega} \frac{f(x)}{p(x)} p(x)\,dx = \int_{\Omega} f(x)\,dx = I$$

### Convergence Rate
The standard deviation (noise) of $\hat{I}_N$ scales as:

$$\sigma(\hat{I}_N) = \frac{\sigma_1}{\sqrt{N}} = O\!\left(\frac{1}{\sqrt{N}}\right)$$

To cut rendering noise in half, you must take **$4\times$ as many samples**! This brutal $\sqrt{N}$ law is why variance-reduction techniques—stratification, low-discrepancy sequences, and importance sampling—are essential in real-time graphics.

---

## 8.3 Low-Discrepancy Sequences (Quasi-Monte Carlo)

Pure pseudo-random numbers clump together by chance, leaving gaps and causing high variance. **Low-discrepancy sequences** fill $[0, 1)^d$ as uniformly as possible:

### Van der Corput & Halton Sequences
Given integer index $i \ge 1$ and prime base $b$, write $i$ in base $b$: $i = \sum_k d_k b^k$, and mirror the digits across the decimal point via the **radical inverse** $\Phi_b(i) = \sum_k d_k b^{-k-1}$.
- **Halton$(i)$**: $(\Phi_2(i), \Phi_3(i), \Phi_5(i), \dots)$ — used by `tycho_3d` for **TAA sub-pixel camera jitter**!
- **Hammersley$(i, N)$**: $(i / N, \Phi_2(i))$ — ideal when the total sample count $N$ is fixed (e.g., IBL prefiltering).

```moonbit
// Pedagogical MoonBit: Van der Corput radical inverse in base 2
fn radical_inverse_base2(bits_in : UInt) -> Float {
  let mut b = bits_in
  b = (b << 16) | (b >> 16)
  b = ((b & 0x55555555U) << 1) | ((b & 0xAAAAAAAAU) >> 1)
  b = ((b & 0x33333333U) << 2) | ((b & 0xCCCCCCCCU) >> 2)
  b = ((b & 0x0F0F0F0FU) << 4) | ((b & 0xF0F0F0F0U) >> 4)
  b = ((b & 0x00FF00FFU) << 8) | ((b & 0xFF00FF00U) >> 8)
  Float::from_int(b.reinterpret_as_int()) * 2.3283064365386963e-10
}
```

---

## 8.4 Inverse Transform Sampling & Hemisphere Maps

Given a uniform sample $\xi \in [0, 1)$, how do we sample a target PDF $p(x)$? Compute its CDF $P(x)$ and invert it: $X = P^{-1}(\xi)$.

### 1. Uniform Unit Disk (Shirley–Chiu Concentric Map)
Mapping $(\xi_1, \xi_2) \to (r, \theta) = (\sqrt{\xi_1}, 2\pi\xi_2)$ works, but Shirley–Chiu concentric mapping preserves adjacency across squares without pinching at the center.

### 2. Uniform Hemisphere ($\text{PDF} = \frac{1}{2\pi}$)
In spherical coordinates $(\theta, \phi)$ with $d\omega = \sin\theta\,d\theta\,d\phi$:

$$\cos\theta = \xi_1, \qquad \phi = 2\pi \xi_2, \qquad \sin\theta = \sqrt{1 - \cos^2\theta}$$

### 3. Cosine-Weighted Hemisphere ($\text{PDF} = \frac{\cos\theta}{\pi}$)
Since diffuse lighting multiplies by $\cos\theta$, sampling proportional to $\cos\theta$ cancels the cosine factor completely! By **Malley's Method**, sample a point uniformly on the unit disk $(x, y)$ and project it straight up onto the hemisphere: $z = \sqrt{1 - x^2 - y^2}$.

---

## 8.5 Importance Sampling GGX (Split-Sum IBL)

When prefiltering an environment map or integrating the specular BRDF LUT (Chapter 18), a mirror-like surface ($\alpha \approx 0.05$) reflects light only in a tiny lobe around the reflection vector. Uniform hemisphere sampling would miss the lobe almost every time!

**GGX Importance Sampling** concentrates half-vectors $\mathbf{h}$ inside the GGX lobe according to $p(\mathbf{h}) = D(\mathbf{h}, \alpha)(\mathbf{n}\cdot\mathbf{h})$:

$$\cos\theta = \sqrt{\frac{1 - \xi_2}{1 + (\alpha^2 - 1)\xi_2}}, \qquad \phi = 2\pi \xi_1$$

```glsl
vec3 importance_sample_ggx(vec2 xi, vec3 N, float roughness) {
    float a = roughness * roughness;
    float phi = 2.0 * 3.14159265 * xi.x;
    float cosTheta = sqrt((1.0 - xi.y) / (1.0 + (a * a - 1.0) * xi.y));
    float sinTheta = sqrt(max(1.0 - cosTheta * cosTheta, 0.0));

    vec3 H = vec3(cos(phi) * sinTheta, sin(phi) * sinTheta, cosTheta);
    vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 tangent = normalize(cross(up, N));
    vec3 bitangent = cross(N, tangent);
    return normalize(tangent * H.x + bitangent * H.y + N * H.z);
}
```

---

## 8.6 Multiple Importance Sampling (MIS) & Real-Time Applications

When both the light source and the BRDF have sharp peaks (e.g., a small area light reflecting off a glossy floor), neither light-sampling nor BRDF-sampling alone is optimal. **Multiple Importance Sampling (Veach)** combines $n_a$ samples from strategy $p_a$ and $n_b$ samples from $p_b$ using the **balance** or **power heuristic**:

$$w_a(x) = \frac{(n_a p_a(x))^\beta}{(n_a p_a(x))^\beta + (n_b p_b(x))^\beta}, \qquad \beta = 2$$

### Where Tycho Uses Sampling
- **TAA (`3d/taa`)**: Halton $(2, 3)$ sub-pixel jitter sequence across frames.
- **SSAO (`3d/ssao`)**: Stratified hemisphere sample kernel + screen-space noise rotation.
- **IBL (`3d/hdr-ibl`)**: Hammersley + GGX importance sampling for the specular prefilter & BRDF LUT.
- **Shadows (`rhi/pbr-showcase`, `3d/shadow-atlas`)**: Regular $3\times 3$ / Poisson-disk PCF kernels.

---

## 8.7 Summary & Exercises

### Summary
- The Monte Carlo estimator $\frac{1}{N}\sum f(X_i)/p(X_i)$ is unbiased and converges at $O(1/\sqrt{N})$.
- Low-discrepancy sequences (Halton, Hammersley) and importance sampling (cosine-weighted, GGX) drastically reduce variance at low sample counts.

### Exercises
1. Prove that if $p(x) = f(x) / I$ (exact proportional importance sampling), the variance of $\hat{I}_N$ drops to **zero**.
2. Compute the first 6 elements of the 2D Halton sequence $\big(\Phi_2(i), \Phi_3(i)\big)$ for $i = 1 \dots 6$.
3. Verify that for `roughness = 0.0` ($\alpha = 0$), `importance_sample_ggx` always returns $\cos\theta = 1$ ($\mathbf{h} = \mathbf{n}$).
4. Explain why Malley's method (uniform disk projected to hemisphere) automatically yields a cosine-weighted PDF $p(\omega) = \frac{\cos\theta}{\pi}$.
5. In SSAO, why do we rotate the hemisphere sample kernel by a per-pixel random angle instead of using the exact same 16 offsets for every pixel?
