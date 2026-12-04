# Chapter 7: Light, Color, Gamma & Tone Mapping

> **Modules**: `laplaceliu/tycho_math` (`@tmath.Vec3`/`Vec4`), `laplaceliu/tycho_3d` (`@t3d.srgb_to_linear`, `hex`, `srgb`, `linear`, `hsl`), `laplaceliu/tycho_2d` (`Color`, `ColorSpace`, `ColorConfig`, `GradientColorSpace`), `laplaceliu/tycho` (`TextureFormat`).
> **Examples**: `examples/2d/color-space`, `examples/2d/blend-modes`, `examples/3d/hdr-ibl`, `examples/rhi/pbr-showcase` (`tonemap.frag`)

Every shader in this book multiplies, adds, and blends numbers called "colors". Whether those numbers mean anything physically depends on the *space* they live in. Most "my lighting looks wrong / too dark / banded / has dark fringes" bugs come from mixing spaces. This chapter builds the physical and perceptual model from the ground up: what light is as a measurable quantity, how the eye and displays encode it, why the sRGB curve exists, why lighting must be done in linear space, and how an HDR image is finally squeezed onto an 8-bit display.

---

## 7.1 Radiometry: Measuring Light

**Radiometry** measures electromagnetic energy in absolute physical units. Rendering is, at heart, a radiometric simulation: the pixel value we want is a *radiance*.

### 7.1.1 Solid Angle

A planar angle is arc length over radius. The 3D analogue is the **solid angle** $\Omega$ of a cone: the area $A$ it cuts from a sphere of radius $r$, divided by $r^2$:

$$\Omega = \frac{A}{r^2}\quad[\text{steradian}, \text{sr}]$$

The whole sphere subtends $4\pi\,\text{sr}$; the hemisphere $2\pi\,\text{sr}$. In spherical coordinates ($\theta$ from the pole, $\phi$ azimuth) the differential solid angle is

$$d\omega = \sin\theta\, d\theta\, d\phi$$

The $\sin\theta$ appears because rings of constant $\theta$ shrink toward the pole. Check: $\int_0^{2\pi}\!\int_0^{\pi/2}\sin\theta\,d\theta\,d\phi = 2\pi\cdot 1 = 2\pi$. ✓

### 7.1.2 The Four Radiometric Quantities

```
 Radiant energy Q  [J]
        │  d/dt
        ▼
 Radiant flux  Φ  [W]               ← total power
        │  d/dω           │  d/dA
        ▼                 ▼
 Radiant intensity I      Irradiance E  [W/m²]   ← power arriving per area
   [W/sr]                 (Radiant exitance M: leaving)
        │  d/(dA cosθ)    │  d/(dω cosθ)
        └────────┬────────┘
                 ▼
        Radiance L  [W/(m²·sr)]       ← what a pixel / eye measures
```

| Quantity | Symbol | Definition | Units | Typical use in a renderer |
|---|---|---|---|---|
| Radiant flux | $\Phi$ | energy per time | W | "Power" of a point light |
| Radiant intensity | $I$ | $d\Phi/d\omega$ | W/sr | Point/spot light strength |
| Irradiance | $E$ | $d\Phi/dA$ | W/m² | Light arriving at a surface |
| Radiance | $L$ | $\dfrac{d^2\Phi}{dA\,\cos\theta\,d\omega}$ | W/(m²·sr) | Shader output, `Lo` |

The $\cos\theta$ in radiance is the **projected area**: a beam hitting a surface obliquely is spread over a larger area. Irradiance from incident radiance is therefore

$$E(\mathbf{p},\mathbf{n}) = \int_{\Omega} L_i(\mathbf{p},\boldsymbol{\omega})\cos\theta\; d\omega$$

which is exactly the integral in the reflectance equation of Chapter 17.

**Point light.** An isotropic source of flux $\Phi$ has $I = \Phi/(4\pi)$. At distance $d$ the sphere area is $4\pi d^2$, so on a surface facing the light $E = \Phi/(4\pi d^2) = I/d^2$ — the **inverse-square law**. Tilted by $\theta$: $E = I\cos\theta / d^2$.

**Key invariant.** Radiance is constant along a ray in vacuum. That is why a pixel's value does not depend on how far the camera is from a surface (the surface area covered by a pixel grows as $d^2$, but so does the area that collects light—they cancel).

### 7.1.3 Photometry

**Photometry** weights radiometric quantities by the eye's sensitivity $V(\lambda)$ (peak 555 nm = 683 lm/W):

$$\Phi_v = 683\int \Phi_\lambda\, V(\lambda)\, d\lambda\quad[\text{lumen}]$$

| Radiometric | Photometric | Unit |
|---|---|---|
| Flux $\Phi$ [W] | Luminous flux | lumen (lm) |
| Intensity [W/sr] | Luminous intensity | candela (cd = lm/sr) |
| Irradiance [W/m²] | Illuminance | lux (lx = lm/m²) |
| Radiance [W/m²/sr] | **Luminance** | nit (cd/m²) |

Reference magnitudes: full moon ≈ 0.25 lx, office ≈ 500 lx, overcast day ≈ 10⁴ lx, direct sun ≈ 10⁵ lx. A monitor white is ≈ 80–300 nit; the sun's disk is ≈ 1.6·10⁹ nit. Real scenes span **more than 9 orders of magnitude** while an 8-bit display spans about 2.4 — hence tone mapping (§7.9).

::: tip Light units in practice
Engines usually let artists specify a point light in lumens or candela and convert once: a 800 lm bulb ≈ $800/(4\pi) \approx 63.7$ cd. Keeping real units makes exposure (§7.8) predictable.
:::

---

## 7.2 Human Vision, Primaries & CIE XYZ

The retina has three cone types, with sensitivities $\bar{l}(\lambda),\bar{m}(\lambda),\bar{s}(\lambda)$ peaking near 565, 540, and 445 nm. A spectral power distribution $S(\lambda)$ is reduced to **three numbers**:

$$L = \int S(\lambda)\bar{l}(\lambda)\,d\lambda,\quad M = \int S(\lambda)\bar{m}(\lambda)\,d\lambda,\quad S_c = \int S(\lambda)\bar{s}(\lambda)\,d\lambda$$

Two different spectra giving the same $(L,M,S_c)$ are indistinguishable (**metamers**). This is why three display primaries can mimic nearly any color — and why RGB is a *3-dimensional projection* of an infinite-dimensional spectrum.

### 7.2.1 CIE XYZ

The CIE 1931 color-matching functions $\bar{x},\bar{y},\bar{z}$ are a linear transform of cone responses chosen so that all values are non-negative and $\bar{y}(\lambda) = V(\lambda)$. Hence **$Y$ is luminance**.

$$X=\int S\bar{x}\,d\lambda,\quad Y=\int S\bar{y}\,d\lambda,\quad Z=\int S\bar{z}\,d\lambda$$

**Chromaticity** removes brightness by projective normalization:

$$x = \frac{X}{X+Y+Z},\quad y=\frac{Y}{X+Y+Z},\quad z = 1-x-y$$

Inversely, from $(x, y, Y)$: $X = \frac{x}{y}Y$, $Z=\frac{1-x-y}{y}Y$.

```
  y
 0.9│      ,-'''G'-.            Spectral locus (horseshoe)
    │    ,'  (P3 G).`.          Triangle = gamut of an RGB space
 0.7│   /  ____/\      \         Gamut = convex hull of its 3 primaries
    │  |  / sRGB \  Rec2020 R
 0.5│  | /   *D65  \      ``.
    │   \/__________\____,-'
 0.3│   B              R
    └───────────────────────── x
      0.1   0.3   0.5   0.7
```

### 7.2.2 RGB Primaries and Gamuts

An RGB space is defined by three primaries' chromaticities plus a white point. All of the spaces below use white **D65** $(x,y)=(0.3127,0.3290)$:

| Space | R $(x,y)$ | G $(x,y)$ | B $(x,y)$ | Gamut area vs sRGB |
|---|---|---|---|---|
| sRGB / Rec.709 | (0.640, 0.330) | (0.300, 0.600) | (0.150, 0.060) | 1.0× |
| Display P3 | (0.680, 0.320) | (0.265, 0.690) | (0.150, 0.060) | ≈1.26× |
| Rec.2020 | (0.708, 0.292) | (0.170, 0.797) | (0.131, 0.046) | ≈1.9× |

The linear-RGB → XYZ matrix is built so that $(1,1,1)$ maps to the white point. For linear sRGB:

$$\begin{bmatrix}X\\Y\\Z\end{bmatrix}=\begin{bmatrix}0.4124&0.3576&0.1805\\0.2126&0.7152&0.0722\\0.0193&0.1192&0.9505\end{bmatrix}\begin{bmatrix}R\\G\\B\end{bmatrix}$$

The middle row gives the famous **relative luminance**:

$$Y = 0.2126\,R + 0.7152\,G + 0.0722\,B \quad(\text{linear values only!})$$

Converting between gamuts is a $3\times3$ matrix product through XYZ: $\mathbf{c}_{B} = M_{XYZ\to B}\,M_{A\to XYZ}\,\mathbf{c}_A$ (in *linear* values). Colors of A outside gamut B produce components $<0$ or $>1$.

---

## 7.3 Color Spaces in Tycho

`tycho_2d` models the working/output color space with the `ColorSpace` enum:

```moonbit
pub(all) enum ColorSpace {
  SRGB            // sRGB primaries, sRGB transfer function (encoded)
  LinearSRGB      // sRGB primaries, identity transfer
  DisplayP3       // P3 primaries, sRGB transfer function
  LinearDisplayP3 // P3 primaries, identity transfer
  ExtendedSRGB    // scRGB: sRGB primaries, linear, values may be <0 or >1 (pairs with RGBA16F)
  Rec2020         // Rec.2020 primaries
}
```

A color space is the product of **primaries** (gamut) × **transfer function** (encoding). `ColorSpace::is_linear_transfer`, `is_extended`, `decode_to_linear`, `encode_from_linear` and `convert_rgb(src, dst, r, g, b)` expose both halves:

```moonbit
// Convert a saturated Display-P3 green to sRGB (will go out of [0,1] -> clip or use ExtendedSRGB)
let (r, g, b) = @t2d.ColorSpace::convert_rgb(
  @t2d.ColorSpace::DisplayP3, @t2d.ColorSpace::SRGB, 0.0, 1.0, 0.0,
)
// g > 1.0 and r < 0.0: P3 green lies outside the sRGB triangle
```

`ColorConfig::new(working_space?, offscreen_format?, linear_blending?)` selects the space in which a 2D canvas composites. `examples/2d/color-space` renders the same content under several of these configurations and is the best place to see the differences.

::: tip ExtendedSRGB
scRGB keeps sRGB primaries but is linear and unclamped, so out-of-gamut and HDR values (negative or $>1$) survive. It is meant to be stored in a float format such as `RGBA16F`; an 8-bit unorm target would clamp it.
:::

---

## 7.4 The sRGB Transfer Function and Why Gamma Exists

### 7.4.1 Two Reasons for Non-Linear Encoding

1. **Perceptual uniformity.** By Weber–Fechner, the smallest noticeable luminance step is roughly a constant *fraction* of the current luminance ($\Delta L/L \approx 1$–$2\%$). The eye is far more sensitive to differences in darks.
2. **Finite bits.** With 8 bits and linear storage, the step between codes is a fixed $1/255 \approx 0.39\%$ of white. Near $L = 0.01$ this is a **39%** relative jump — visible banding — while near $L=1$ it is 0.39%, wasteful. A power-law-like curve redistributes codes so the relative step is roughly constant.

Historically CRTs had a natural $V^{\approx 2.2}$ response, which conveniently matched. Modern displays emulate it.

### 7.4.2 The Exact sRGB Formulas

Let $c_\text{lin}$ be linear light in $[0,1]$ and $c_\text{enc}$ the encoded value.

**Encode (OETF-style, linear → sRGB):**

$$c_\text{enc} = \begin{cases} 12.92\, c_\text{lin} & c_\text{lin}\le 0.0031308\\[2pt] 1.055\, c_\text{lin}^{1/2.4}-0.055 & c_\text{lin} > 0.0031308\end{cases}$$

**Decode (sRGB → linear):**

$$c_\text{lin} = \begin{cases} \dfrac{c_\text{enc}}{12.92} & c_\text{enc}\le 0.04045\\[6pt] \left(\dfrac{c_\text{enc}+0.055}{1.055}\right)^{2.4} & c_\text{enc} > 0.04045\end{cases}$$

The linear toe avoids an infinite slope at 0 (the derivative of $x^{1/2.4}$ blows up). The constants are chosen so the two pieces meet with matching value *and* slope at the junction: $12.92\cdot 0.0031308 = 0.04045 \approx 1.055\cdot 0.0031308^{1/2.4}-0.055$. Although the exponent is 2.4, the offset makes the overall curve ≈ $x^{2.2}$.

Selected values:

| $c_\text{lin}$ | 0.0 | 0.0031308 | 0.0185 | 0.05 | 0.2140 | 0.5 | 1.0 |
|---|---|---|---|---|---|---|---|
| $c_\text{enc}$ | 0.0 | 0.0404 | 0.1490 | 0.2475 | 0.5 | 0.7354 | 1.0 |

Notice that 18% gray (linear 0.18) encodes to ≈ 0.461 (code 118) — roughly half of the code range holds the darkest 21% of light, which is exactly what the eye wants.

### 7.4.3 In Tycho

```moonbit
// tycho_3d: scalar decode with clamping to [0,1]
let lin : Float = @t3d.srgb_to_linear(0.5)   // ≈ 0.214

// tycho_2d scalar helpers (both directions)
let enc : Float = @t2d.linear_channel_to_srgb(0.5)  // ≈ 0.7354
let back : Float = @t2d.srgb_channel_to_linear(enc) // ≈ 0.5
```

`@t3d.srgb_to_linear` clamps its input to $[0,1]$ before decoding. For HDR or out-of-gamut values use `ColorSpace::ExtendedSRGB` paths instead.

---

## 7.5 Why Lighting Must Be Done in Linear Space

Light transport is *linear*: the radiance from two lights is the sum of each; a 50% coverage pixel receives 50% of the photons. Those statements are only true for **linear radiometric values**. Encoded values are a nonlinear function of them, so arithmetic on encoded values is arithmetic on the wrong thing.

### 7.5.1 Worked Example A — Blending Black and White

A black/white checker is shown at a distance and the eye (or a mip-map filter, or a 50% alpha blend) averages the two. Physically, half the photons come from white: linear $0.5$, i.e. encoded **0.7354** (code 188).

| Where averaging happens | Computation | Encoded result | Linear light actually emitted |
|---|---|---|---|
| In linear space (correct) | $\text{enc}\big((0+1)/2\big)$ | 0.7354 | 0.5 |
| In gamma space (wrong) | $(0+1)/2 = 0.5$ | 0.5 | $0.214$ |

The wrong result emits **less than half** the correct light. Symptoms: dark fringes around bright anti-aliased edges, text that looks too thin when light on dark, mip-mapped textures that darken with distance.

### 7.5.2 Worked Example B — Adding Two Lights

Two equal lights each contribute linear $0.2$ to a surface.

* Correct: $0.2+0.2=0.4 \Rightarrow \text{enc}(0.4)=0.665$.
* Wrong (adding already-encoded values): $\text{enc}(0.2)=0.4846$, sum $=0.969$ → displayed linear $\approx 0.93$: more than **twice** too bright, and it saturates quickly.

### 7.5.3 Worked Example C — Lambert Falloff

With the diffuse term $E\propto\cos\theta$, going from $\theta=0°$ to $60°$ should halve radiance ($\cos 60° = 0.5$). If the shader outputs this value straight to an 8-bit UNORM target *without* encoding, the display raises it to $\approx 2.2$: $0.5^{2.2}=0.218$, so the terminator looks far too dark and the lit region too small — the classic "harsh, contrasty CG look".

### 7.5.4 The Correct Pipeline

```
 Albedo texture (sRGB, 8-bit)
        │  sample -> hardware decode  (RGBA8Srgb)
        ▼
 linear albedo ──► lighting / blending / HDR post  (RGBA16F, linear)
        │
        ▼  tone map (§7.9)
 linear display-referred [0,1]
        │  encode (hardware on write to *Srgb target, or manual)
        ▼
 8-bit swapchain
```

Mapping to `TextureFormat` (`laplaceliu/tycho`):

| Format | Meaning | Use |
|---|---|---|
| `RGBA8Srgb` | 8-bit; **decoded to linear on sample**, **encoded on write**; filtering/blending done in linear | Color/albedo/emissive textures, swapchain |
| `RGBA8` (UNorm) | 8-bit, values are used as-is | Normal maps, roughness/metal/AO masks, data |
| `RGBA16F` | half-float, linear, range ±65504 | HDR scene color, bloom chain, scRGB |

```moonbit
// Renderer3D::create_texture(w, h, bytes, srgb? : Bool) — mark color data as sRGB, leave data maps linear
let albedo = renderer.create_texture(w, h, albedo_bytes, srgb=true)
let normal = renderer.create_texture(w, h, normal_bytes, srgb=false)
```

::: warning Decoding twice
Never apply `srgb_to_linear` in the shader to a sample from an `RGBA8Srgb` texture: the hardware already did it, and you would darken the image twice. Likewise, never write already-encoded values into an `Srgb` render target.
:::

### 7.5.5 Specifying Colors in Code

Artists think in sRGB (hex codes, color pickers); shaders need linear. `tycho_3d` provides constructors that return a `@tmath.Vec4` in the right space:

```moonbit
let red_a  = @t3d.hex(0xFF8800)          // sRGB hex -> linear Vec4
let red_b  = @t3d.srgb(1.0, 0.533, 0.0)  // sRGB components -> linear Vec4
let red_c  = @t3d.linear(1.0, 0.25, 0.0) // already linear, passthrough
let teal   = @t3d.hsl(180.0, 0.6, 0.4)   // HSL (hue in degrees, per its docs) -> color
```

Use `@t3d.linear` only for values that are genuinely radiometric (e.g. a light's computed color). For `tycho_2d` colors, `Color::from_rgba8(255, 136, 0)` builds a color from 8-bit channels and `Color::rgb`/`Color::rgba` from floats; which space they are interpreted in is determined by the canvas' `ColorConfig`.

---

## 7.6 Premultiplied Alpha

A pixel with color $\mathbf{c}$ and coverage $\alpha$ can be stored **straight** $(\mathbf{c},\alpha)$ or **premultiplied** $(\alpha\mathbf{c},\alpha)$. Premultiplied is what the physics wants: $\alpha\mathbf{c}$ is the *emitted radiance contributed* by that pixel.

The Porter–Duff **over** operator, with premultiplied colors $\mathbf{c}'=\alpha\mathbf{c}$:

$$\mathbf{c}'_o = \mathbf{c}'_s + (1-\alpha_s)\,\mathbf{c}'_d,\qquad \alpha_o=\alpha_s+(1-\alpha_s)\alpha_d$$

With straight alpha it needs a divide: $\mathbf{c}_o=\dfrac{\alpha_s\mathbf{c}_s+(1-\alpha_s)\alpha_d\mathbf{c}_d}{\alpha_o}$. Premultiplied form is associative, closed, and a single fused multiply-add per channel — which is the hardware blend `ONE, ONE_MINUS_SRC_ALPHA`.

### 7.6.1 Why Filtering Needs Premultiplication

Consider two adjacent texels: transparent black $(0,0,0,0)$ and opaque red $(1,0,0,1)$. A bilinear sample halfway gives:

| Storage | Interpolated texel | Interpretation |
|---|---|---|
| Straight | $(0.5, 0, 0, 0.5)$ | red channel 0.5 at 50% coverage → **dark red** at half transparency (dark halo) |
| Premultiplied | $(0.5, 0, 0, 0.5)$ | un-premultiply → $(1,0,0)$ at 50% → **pure red**, correct |

The numbers coincide but the *meaning* differs: only the premultiplied interpretation recovers red. (A related issue: the invisible color hidden under $\alpha=0$ texels bleeds into edges when stored straight.)

### 7.6.2 In Tycho

```moonbit
let c = @t2d.Color::from_rgba8(255, 0, 0, a=128) // straight alpha ≈ 0.502
let (pr, pg, pb, pa) = c.to_premul()             // (0.502, 0, 0, 0.502)
```

`Color::to_premul` returns the premultiplied tuple used when feeding the compositor. `examples/2d/blend-modes` composites every `BlendMode2D` and checks it against the W3C reference formulas on premultiplied values.

::: warning Premultiply in linear space
$\alpha\cdot\mathbf{c}$ must be computed on *linear* $\mathbf{c}$. Premultiplying encoded sRGB values and then decoding does not equal decoding and then premultiplying, since the transfer function is nonlinear.
:::

---

## 7.7 Perceptual Color: Oklab & Oklch

Linear RGB is right for *light transport* but poor for *authoring and interpolation*: equal numeric steps in linear RGB are very unequal perceptual steps, and a gradient from blue to yellow passes through a muddy gray. HSL fixes intuitiveness but not uniformity (pure yellow and pure blue at "L=50%" differ hugely in perceived lightness).

**Oklab** (Björn Ottosson, 2020) is a simple perceptual space fit to modern perceptual data. Its coordinates: $L$ perceptual lightness, $a$ (green↔red), $b$ (blue↔yellow). Its cylindrical form **Oklch** has $C=\sqrt{a^2+b^2}$ (chroma) and $h=\operatorname{atan2}(b,a)$ (hue angle).

### 7.7.1 The Transform

Starting from **linear sRGB**:

1. Linear RGB → approximate cone responses $(l,m,s)$:
$$\begin{bmatrix}l\\m\\s\end{bmatrix}=\begin{bmatrix}0.4122214708&0.5363325363&0.0514459929\\0.2119034982&0.6806995451&0.1073969566\\0.0883024619&0.2817188376&0.6299787005\end{bmatrix}\begin{bmatrix}R\\G\\B\end{bmatrix}$$
2. Apply a compressive non-linearity (models cone adaptation): $l'=\sqrt[3]{l},\ m'=\sqrt[3]{m},\ s'=\sqrt[3]{s}$.
3. Mix to opponent axes:
$$\begin{bmatrix}L\\a\\b\end{bmatrix}=\begin{bmatrix}0.2104542553&0.7936177850&-0.0040720468\\1.9779984951&-2.4285922050&0.4505937099\\0.0259040371&0.7827717662&-0.8086757660\end{bmatrix}\begin{bmatrix}l'\\m'\\s'\end{bmatrix}$$

The inverse applies the inverse matrices with a cube in between. The rows of the second matrix are why neutrals work: for $R=G=B=1$ we get $l=m=s=1$, so $L=1.0000$, $a=b=0$.

**Worked example — pure red $(1,0,0)$ linear:** $(l,m,s)=(0.4122,0.2119,0.0883)$; cube roots $(0.7443,0.5959,0.4453)$;
$L = 0.2105(0.7443)+0.7936(0.5959)-0.0041(0.4453)=0.628$,
$a = 1.978(0.7443)-2.4286(0.5959)+0.4506(0.4453)=0.225$,
$b = 0.0259(0.7443)+0.7828(0.5959)-0.8087(0.4453)=0.126$.
Oklch: $C=\sqrt{0.225^2+0.126^2}=0.258$, $h=\operatorname{atan2}(0.126,0.225)\approx 29.2^\circ$.

### 7.7.2 Why It Is More Uniform

The cube-root compression makes Euclidean distance $\Delta E=\sqrt{\Delta L^2+\Delta a^2+\Delta b^2}$ track perceived difference much better than in linear RGB (where, e.g., the Jacobian of luminance vs. code value varies by orders of magnitude). Hue is also nearly constant along straight lines toward gray (unlike CIELAB's blue shift to purple), and lightness $L$ is a faithful predictor of perceived lightness.

### 7.7.3 Gradient Interpolation

`tycho_2d` lets a gradient choose the space in which stops are interpolated through `GradientColorSpace`:

```moonbit
pub(all) enum GradientColorSpace {
  Destination  // interpolate in the canvas' working space
  SRGB         // interpolate encoded sRGB values (CSS default look)
  SRGBLinear   // interpolate linear light
  Oklab
  Oklch
}
```

Using `GradientColorSpace::interpolate_color(space, working, c0, c1, t)`:

| Mode | Blue → Yellow midpoint | Character |
|---|---|---|
| `SRGB` | (0.5, 0.5, 0.5) gray | muddy, but cheap and familiar |
| `SRGBLinear` | linear (0.5,0.5,0.5) → encoded 0.735 gray | physically a light mix; too bright in the middle |
| `Oklab` | desaturated midpoint, smooth lightness ramp | smooth, no hue shift, passes through gray |
| `Oklch` | travels around the hue wheel (e.g. through green) | vivid, preserves chroma |

Oklch interpolates $h$ along the shorter arc (with wrap-around at $360^\circ$), and linearly interpolates $L$ and $C$. Both Oklab and Oklch require converting stops from the working space to linear sRGB first (`@t2d.linear_srgb_to_oklab(r, g, b) -> (L, a, b)` is exposed for that).

```moonbit
let (l, a, b) = @t2d.linear_srgb_to_oklab(1.0, 0.0, 0.0)
// l ≈ 0.628, a ≈ 0.225, b ≈ 0.126
let mid = @t2d.GradientColorSpace::Oklab.interpolate_color(
  @t2d.ColorSpace::SRGB,
  @t2d.Color::rgb(0.0, 0.0, 1.0), @t2d.Color::rgb(1.0, 1.0, 0.0), 0.5,
)
```

::: tip Rules of thumb
* **Light transport, blending, filtering:** linear RGB (premultiplied).
* **Gradients, palette generation, color-picker UI, accessibility contrast:** Oklab/Oklch.
* **Storage of color textures:** sRGB-encoded 8-bit (`RGBA8Srgb`) or half-float linear.
:::

---

## 7.8 HDR and Exposure

Rendering in a float target such as `RGBA16F` lets pixels exceed 1.0: a sun-lit wall may be 10⁴ nit and the shaded side 10² nit. A **High Dynamic Range** frame stores scene-referred radiance; a later pass decides what white means.

### 7.8.1 Exposure Value

A camera controls collected light with aperture (f-number $N$), shutter time $t$ (s) and sensor sensitivity ISO $S$. Exposure value at ISO 100:

$$\text{EV}_{100}=\log_2\frac{N^2}{t}\qquad\text{EV}_S=\text{EV}_{100}+\log_2\frac{S}{100}$$

Each +1 EV doubles the light needed (one "stop"). Examples: $f/8$ at $1/125$ s: $N^2/t = 64\cdot125=8000$, $\text{EV}_{100}=\log_2 8000\approx 12.97$; the "sunny 16" rule $f/16$ at $1/100$ s gives $\log_2 25600 \approx 14.6$.

Standard reflected-light metering relates scene luminance $L$ (cd/m²) to EV via a calibration constant $K\approx 12.5$:

$$\text{EV}_{100}=\log_2\frac{L\cdot S}{K}\ \Rightarrow\ L=\frac{K}{S}2^{\text{EV}_{100}}$$

The maximum luminance that doesn't clip (saturation-based, Lagarde & de Rousiers) for ISO 100 is

$$L_\text{max}=1.2\cdot 2^{\text{EV}_{100}},\qquad \text{exposure}=\frac{1}{L_\text{max}}$$

and the HDR color is simply scaled: $\mathbf{c}_\text{exposed}=\mathbf{c}_\text{HDR}\cdot\text{exposure}$. For $\text{EV}_{100}=13$: $L_\text{max}\approx 9830$ nit, exposure $\approx 1.02\times 10^{-4}$. Because exposure is a multiplication in **linear** space it must precede tone mapping and gamma encoding.

### 7.8.2 Auto-Exposure (Eye Adaptation)

Pick the exposure so the *scene's average* maps to middle gray (0.18). Arithmetic mean is dominated by a few very bright pixels (the sun), so use the **log-average (geometric mean) luminance**:

$$\bar{L}_w=\exp\!\Big(\frac{1}{N}\sum_{x,y}\ln(\delta+L_w(x,y))\Big),\qquad \text{exposure}=\frac{a}{\bar{L}_w},\ a=0.18$$

$\delta\approx 10^{-4}$ avoids $\ln 0$. **Example:** four pixels with $L=0.01,0.1,1,10$: logs $-4.605,-2.303,0,2.303$ → mean $-1.151$ → $\bar L_w=0.316$ (arithmetic mean $2.78$). Exposure $=0.18/0.316=0.57$ — the dark and bright pixels end up symmetric around middle gray, as the eye would perceive.

GPU implementation: write $\ln(\delta+L)$ into a mip-chain down to $1\times1$ (or a histogram compute pass) and read the top level; then temporally smooth, as pupils do:

$$\bar L_{t}=\bar L_{t-1}+(\bar L_\text{target}-\bar L_{t-1})\big(1-e^{-\Delta t/\tau}\big)$$

with $\tau\approx 0.5$ s adapting to brighter scenes and slower for darker (rods are slow).

---

## 7.9 Tone Mapping

After exposure, values still lie in $[0,\infty)$; the display accepts $[0,1]$. A **tone-mapping operator** (TMO) $T:[0,\infty)\to[0,1)$ should be monotonic, near-identity (in display terms) in darks, and roll off highlights smoothly rather than hard clipping (which causes hue shifts and flat "blown" whites). It is applied *in linear space*, *then* the result is encoded by the sRGB transfer function.

```
 out
 1.0 ┤                     ______ clip (bad)
     │                ____/....... Reinhard / ACES  (smooth shoulder)
     │            __/..
     │         _/.
     │       _/            toe: preserves contrast in shadows
 0.0 ┼───────────────────────────── in (linear HDR)
     0     1     2     4     8
```

### 7.9.1 Reinhard

The simplest rational curve, with $T(0)=0$, $T'(0)=1$, $T(\infty)=1$:

$$T(L)=\frac{L}{1+L}$$

$T(0.18)=0.153$, $T(1)=0.5$, $T(4)=0.8$. Drawbacks: whites never reach 1 and the image looks low contrast/washed out.

**Extended Reinhard** adds a white point $L_w$ — the smallest luminance mapped to pure white:

$$T(L)=\frac{L\left(1+L/L_w^2\right)}{1+L}$$

Check: $T(L_w)=\dfrac{L_w(1+1/L_w)}{1+L_w}=\dfrac{L_w+1}{1+L_w}=1$. ✓ Applying it on luminance and scaling RGB by $T(L)/L$ preserves hue; applying per channel desaturates highlights.

### 7.9.2 Hable (Uncharted 2 "Filmic")

John Hable fit a film-like curve with a pronounced toe and shoulder:

$$f(x)=\frac{x(Ax+CB)+DE}{x(Ax+B)+DF}-\frac{E}{F}$$

with $A=0.15$ (shoulder), $B=0.50$ (linear strength), $C=0.10$ (linear angle), $D=0.20$ (toe strength), $E=0.02$ (toe numerator), $F=0.30$ (toe denominator), and linear white $W=11.2$. Result: $T(x)=f(\text{bias}\cdot x)/f(W)$, commonly with bias $=2$.

**Worked example,** $x=1$: $f(2)=\frac{2(0.3+0.05)+0.004}{2(0.3+0.5)+0.06}-0.0667=\frac{0.704}{1.66}-0.0667=0.3574$; $f(11.2)=\frac{19.380}{24.476}-0.0667=0.7251$; $T(1)=0.3574/0.7251=0.493$.

### 7.9.3 ACES Approximation (Narkowicz)

The Academy Color Encoding System RRT+ODT is a complex pipeline; Krzysztof Narkowicz fit its luminance response with a rational function:

$$T(x)=\operatorname{clamp}\!\left(\frac{x(2.51x+0.03)}{x(2.43x+0.59)+0.14},\,0,\,1\right)$$

As $x\to\infty$ it tends to $2.51/2.43\approx1.03$ (hence the clamp). Values: $T(0.18)=0.267$, $T(1)=0.804$, $T(4)=0.973$. Compared to Reinhard, mid-grays are brighter, contrast higher, whites saturate near $x\approx 3$. This is exactly what `examples/rhi/pbr-showcase/tonemap.frag` ships:

```glsl
#version 450
layout(binding = 0) uniform sampler2D uHDR;
layout(binding = 1) uniform sampler2D uBloom;
layout(location = 0) in vec2 vUV;
layout(location = 0) out vec4 outSRGB;

vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
    vec3 hdr = texture(uHDR, vUV).rgb + texture(uBloom, vUV).rgb * 0.7;
    outSRGB = vec4(aces(hdr * 0.9), 1.0);   // 0.9 = fixed exposure
}
```

Notice the order: **add bloom (HDR, linear) → exposure → tone map → write to an sRGB target** (the `outSRGB` attachment performs the final encode). If your swapchain is a plain UNORM format, append `pow(c, vec3(1.0/2.2))` or the exact piecewise encode from §7.4.2.

::: tip Per-channel ACES shifts hue
The Narkowicz fit is applied per channel, so very bright saturated colors skew toward yellow/white ("Notorious Six"). The full ACES uses a color-space matrix before/after the curve (the commonly used Hill/Stephen fit); AgX (Troy Sobotka), Khronos PBR Neutral and Tony McMapface address hue and saturation behavior with an inset/outset matrix and a sigmoid in log space. Prefer these when brand-accurate hue under strong highlights matters.
:::

### 7.9.4 Comparison

| $x$ (scene linear) | Reinhard | Hable ($\times2$ bias) | ACES (Narkowicz) |
|---|---|---|---|
| 0.18 | 0.153 | 0.128 | 0.267 |
| 1.0 | 0.500 | 0.493 | 0.804 |
| 4.0 | 0.800 | 0.918 | 0.973 |

All values are *linear* display values; apply the sRGB encode afterwards (e.g. ACES(1)=0.804 → encoded ≈ 0.91).

---

## 7.10 Bloom: Physical Motivation

No lens focuses perfectly. A point source produces a **point-spread function (PSF)** with a sharp core and a faint wide halo (from diffraction, aberrations, scattering in the eye/glass). Convolving the HDR image with this PSF produces glow around very bright regions, which is how the visual system *infers* that something is far brighter than the display can show.

$$I_\text{out}=I+ k\,(I_\text{bright} * \text{PSF}),\qquad I_\text{bright}=\max(I-\tau,0)$$

Real-time recipe (as in `examples/rhi/pbr-showcase`: `bloom_extract.frag` → `bloom_blur.frag` ×N → `tonemap.frag`):

1. **Extract** pixels above a threshold $\tau$ (soft knee in HDR, not after tone mapping).
2. **Blur** with a separable Gaussian, $G(x)=e^{-x^2/2\sigma^2}$, horizontally then vertically ($O(2k)$ instead of $O(k^2)$ taps), or build a downsample/upsample chain whose sum approximates the heavy-tailed real PSF.
3. **Add** to the HDR image *before* tone mapping, with strength $k$ (0.7 in the showcase).

Bloom must happen on HDR data; thresholding after tone mapping can never detect a "10× overexposed" light. See Chapter 20 for the shadow/post-processing pipeline.

---

## 7.11 Summary

* **Radiometry** gives units: flux (W), intensity (W/sr), irradiance (W/m²), radiance (W/m²/sr). Radiance is what pixels store and is invariant along a ray; photometric units add the $V(\lambda)$ weight (lm, cd, lx, nit).
* Three cone types ⇒ RGB is a 3D projection of spectra; **CIE XYZ** (with $Y$ = luminance) is the hub for converting between gamuts via $3\times3$ matrices. Luminance $=0.2126R+0.7152G+0.0722B$ in *linear* sRGB.
* `ColorSpace` = primaries × transfer function: `SRGB`, `LinearSRGB`, `DisplayP3`, `LinearDisplayP3`, `ExtendedSRGB`, `Rec2020`.
* The **sRGB curve** (toe $12.92x$, power $1.055x^{1/2.4}-0.055$) exists for perceptual uniformity and to spend 8-bit codes where the eye needs them.
* **Light math is linear.** Blending 0 and 1 gives 0.7354 encoded, not 0.5. Use `RGBA8Srgb` for colors, `RGBA8` for data, `RGBA16F` for HDR; never decode twice.
* Use **premultiplied alpha** for compositing and filtering; compute it in linear space.
* **Oklab/Oklch** are for authoring/gradients (`GradientColorSpace::Oklab`/`Oklch`).
* **Exposure** ($\text{EV}=\log_2(N^2/t)$, auto-exposure by log-average luminance) scales HDR values before **tone mapping** (Reinhard, Hable, ACES, AgX), which precedes the final sRGB encode. Bloom is a PSF convolution applied in HDR.

---

## 7.12 Exercises

1. **Radiometry.** A 1000 lm isotropic bulb hangs 2 m above a table (luminous efficacy 683 lm/W is not needed). Compute its luminous intensity in cd and the illuminance in lux directly below and at a point 1.5 m to the side on the table. (Use $E=I\cos\theta/d^2$.)
2. **Solid angle.** Derive the solid angle of a cone of half-angle $\alpha$: $\Omega=2\pi(1-\cos\alpha)$. Evaluate it for the sun ($\alpha\approx 0.265^\circ$) and compute the sun's irradiance if its radiance is $1.6\times10^9$ nit, assuming normal incidence.
3. **sRGB derivation.** Verify that the sRGB encode pieces have equal value at $0.0031308$ and compare their slopes. Then find the largest relative step between adjacent 8-bit codes (a) with linear storage and (b) with sRGB encoding, over the range $L\in[0.01,1]$.
4. **Gamma-space errors.** A 3-pixel-wide white line on black is downsampled 3× by averaging. Compute the resulting pixel (encoded) for averaging in gamma space and in linear space. By what factor does the emitted light differ?
5. **Premultiplication.** Composite straight color $(0.2,0.6,1.0)$ at $\alpha=0.4$ over an opaque $(0.8,0.8,0.8)$ background, once with straight-alpha formulas and once with premultiplied formulas, and show that the results are identical. Why is the premultiplied form better for mip-mapping?
6. **Oklab.** Compute the Oklab coordinates for linear $(0,1,0)$ using the matrices of §7.7.1 and compare lightness against red. Why does perceived lightness of green exceed that of blue even though both are "255" in 8-bit?
7. **Exposure.** A scene's log-average luminance is $\bar L_w=2.5$ cd/m². (a) What exposure maps it to middle gray 0.18? (b) What $\text{EV}_{100}$ and aperture at $1/60$ s and ISO 100 correspond to this using $K=12.5$?
8. **Tone mapping.** Evaluate extended Reinhard with $L_w=4$ at $L=0.5,\,2,\,4$. Then plot (by hand or in code) ACES vs. Reinhard on $[0,8]$ and identify the input at which ACES first exceeds 0.95. Modify `examples/rhi/pbr-showcase/tonemap.frag` to implement Hable and compare the look.
