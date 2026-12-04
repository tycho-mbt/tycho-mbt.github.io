# Chapter 10: The Rasterization Pipeline in Depth

> **Modules**: `laplaceliu/tycho_math` (`@tmath`: `ClipSpace`, `perspective_rh`, `perspective_rh_reverse`, `perspective_infinite_reverse_rh`), `laplaceliu/tycho` (`@rhi`: `PipelineDesc`, `CullMode`, `FrontFace`, `RenderPass::set_viewport`, `RenderPass::set_scissor`)  
> **Examples**: `examples/rhi/triangle`, `examples/3d/msaa`, `examples/3d/hello`

Chapter 11 walks through the pipeline stages from the API side: which descriptors you fill in and which shaders you bind. This chapter opens the black box between the vertex shader and the fragment shader. We derive what the fixed-function **clipper**, **viewport transform**, **triangle setup**, **rasterizer** and **depth unit** actually compute. Once you know the mathematics, several knobs in `PipelineDesc` and `ClipSpace` stop looking arbitrary: winding and culling, reversed-Z, scissor, MSAA, and derivative-based mip selection.

Everything below is true for every Tycho backend (Vulkan, Direct3D 12, Metal, WebGPU). The hardware differs in speed and in details such as tile size, but the *mathematical contract* is the same.

---

## 10.1 From Clip Space to Pixels: the Big Picture

The vertex shader outputs a **homogeneous clip-space position** $\mathbf{p}_c = (x_c, y_c, z_c, w_c)$. Fixed-function hardware then performs the following, in order:

```
 vertex shader output  (x_c, y_c, z_c, w_c)
          │
          ▼
 ┌─────────────────────┐   10.2  discard / split primitives against the clip volume
 │  Homogeneous clip   │
 └─────────┬───────────┘
           ▼
 ┌─────────────────────┐   10.3  (x_n, y_n, z_n) = (x_c, y_c, z_c) / w_c
 │  Perspective divide │
 └─────────┬───────────┘
           ▼
 ┌─────────────────────┐   10.4  NDC -> window coordinates (pixels, depth in [0,1])
 │  Viewport transform │
 └─────────┬───────────┘
           ▼
 ┌─────────────────────┐   10.5  signed area, face culling, edge-function coefficients
 │   Triangle setup    │
 └─────────┬───────────┘
           ▼
 ┌─────────────────────┐   10.6-10.7  coverage: which samples lie inside?
 │    Rasterization    │
 └─────────┬───────────┘
           ▼
 ┌─────────────────────┐   10.8-10.10 barycentrics, perspective-correct attributes, depth
 │  Attribute / depth  │
 │    interpolation    │
 └─────────┬───────────┘
           ▼
   early-Z -> fragment shader (pixel quads) -> late-Z -> blend
```

### 10.1.1 Clip-space conventions in Tycho

Different APIs disagree about what "inside the clip volume" means in $z$ and about whether $+y$ points up or down in NDC. Tycho's math library makes the choice explicit through the enum `@tmath.ClipSpace`:

| `ClipSpace` variant | Depth range $z_n$ | NDC $+y$ | Typical backend |
|---|---|---|---|
| `Vulkan` | $[0, 1]$ | down (`is_y_down() == true`) | Vulkan |
| `ZeroToOne` | $[0, 1]$ | up | Direct3D 12, Metal, WebGPU |
| `NegOneToOne` | $[-1, 1]$ | up | OpenGL-style |

The projection builders (`@tmath.perspective_rh`, `perspective_lh`, `perspective_rh_reverse`, `perspective_infinite_reverse_rh`, `orthographic_*`) take an optional `clip? : ClipSpace` argument so that the same camera code produces the right matrix for each backend. The two queries `ClipSpace::depth_zero_to_one()` and `ClipSpace::is_y_down()` are what the builders use to pick the matrix entries.

::: tip
Never hand-flip $y$ in your shaders to "fix" an upside-down image. Pass the proper `ClipSpace` to the projection builder once, and the viewport transform of Section 10.4 will do the rest.
:::

---

## 10.2 Clip Space and Homogeneous Clipping

### 10.2.1 The clip volume

A homogeneous point $(x_c, y_c, z_c, w_c)$ with $w_c > 0$ projects to NDC $(x_c/w_c,\ y_c/w_c,\ z_c/w_c)$. The point is **visible** if its NDC lies in the canonical view volume. Multiplying through by $w_c > 0$ gives *division-free* inequalities:

$$-w_c \le x_c \le w_c, \qquad -w_c \le y_c \le w_c, \qquad 0 \le z_c \le w_c \quad(\text{ZeroToOne / Vulkan})$$

For `NegOneToOne` the last pair becomes $-w_c \le z_c \le w_c$. Each inequality is a **half-space** in 4D homogeneous space of the form $\mathbf{a}\cdot\mathbf{p}_c \ge 0$:

| Plane | Inequality | Plane vector $\mathbf{a}$ |
|---|---|---|
| Left | $w + x \ge 0$ | $(1, 0, 0, 1)$ |
| Right | $w - x \ge 0$ | $(-1, 0, 0, 1)$ |
| Bottom | $w + y \ge 0$ | $(0, 1, 0, 1)$ |
| Top | $w - y \ge 0$ | $(0, -1, 0, 1)$ |
| Near (ZeroToOne) | $z \ge 0$ | $(0, 0, 1, 0)$ |
| Far | $w - z \ge 0$ | $(0, 0, -1, 1)$ |

Six dot products decide a vertex's **outcode**. A primitive is trivially rejected if all its vertices fail the *same* plane, and trivially accepted if all vertices pass all planes. This is the same extraction used by `@tmath.Frustum::from_view_proj` for CPU-side culling, only applied here to a single point.

### 10.2.2 Why clip in homogeneous space (before the divide)?

Dividing by $w_c$ and clipping afterwards fails for two reasons:

1. When $w_c \to 0$ the divide blows up, and for $w_c < 0$ (points *behind* the eye) the sign flip maps them in front of the camera: a vertex behind the eye would reappear mirrored.
2. A triangle that straddles the $w=0$ plane has no valid image as a triangle in NDC at all; its projection is an unbounded region.

Clipping in $\mathbb{R}^4$ against $z_c \ge 0$ (or $z_c \ge -w_c$) *before* the divide removes every point with $w_c \le 0$, because the near-plane inequality together with $z_c \le w_c$ implies $w_c \ge 0$.

### 10.2.3 Sutherland–Hodgman against one plane

Sutherland–Hodgman clips a convex polygon against one half-space at a time. Define the **signed distance** $d(\mathbf{p}) = \mathbf{a}\cdot\mathbf{p}_c$; the point is inside when $d \ge 0$. For each polygon edge $S \to E$:

```
for each edge (S -> E):
  if d(E) >= 0:                    # E inside
      if d(S) < 0: emit intersect(S, E)
      emit E
  elif d(S) >= 0:                  # S inside, E outside
      emit intersect(S, E)
```

The intersection point exploits linearity of $d$. Along $\mathbf{p}(t) = S + t(E-S)$ we have $d(t) = d_S + t(d_E - d_S)$, which vanishes at

$$t^* = \frac{d_S}{d_S - d_E}, \qquad \mathbf{p}^* = S + t^*(E - S).$$

Because the interpolation is performed on the **homogeneous 4-vector plus all varyings**, the new vertex has *exactly* the clip-space coordinates and attributes it would have had if the artist had placed it there. Attributes are interpolated linearly in clip space, which is the correct (perspective-correct) parameterization, as proved in Section 10.9.

Clipping a triangle against one plane yields 0, 3 or 4 vertices; against six planes at most 9. A convex $n$-gon is re-triangulated as a fan.

### 10.2.4 Worked example: clipping against the near plane

Take the ZeroToOne near plane $z_c \ge 0$, so $d = z_c$. A triangle has vertices

$$P_0 = (0, 0, 2, 4),\quad P_1 = (2, 2, -1, 1),\quad P_2 = (-2, 2, 1, 3).$$

$d_0 = 2$ (in), $d_1 = -1$ (out), $d_2 = 1$ (in). Process edges starting with $S = P_2$:

| Edge | $d_S, d_E$ | Action | Output |
|---|---|---|---|
| $P_2 \to P_0$ | $1, 2$ | both inside | $P_0$ |
| $P_0 \to P_1$ | $2, -1$ | leaving: $t^* = 2/3$ | $I_1$ |
| $P_1 \to P_2$ | $-1, 1$ | entering: $t^* = 1/2$ | $I_2,\ P_2$ |

$$I_1 = P_0 + \tfrac23 (P_1 - P_0) = \left(\tfrac43, \tfrac43, 0, 2\right), \qquad I_2 = P_1 + \tfrac12 (P_2 - P_1) = (0, 2, 0, 2).$$

Output polygon: $P_0, I_1, I_2, P_2$, a quad that is re-triangulated into $(P_0, I_1, I_2)$ and $(P_0, I_2, P_2)$. Note both new vertices have $z_c = 0$ (on the plane) and positive $w_c$; after the divide they have $z_n = 0$ exactly, as required.

### 10.2.5 Guard-band clipping

Clipping is expensive and generates extra triangles. Real hardware therefore avoids it whenever it can. Rasterizers work with fixed-point window coordinates of limited range (e.g. $\pm 32768$ pixels for 16.8 fixed point). Provided a triangle fits in that range, the **edge functions of Section 10.6 can be evaluated correctly even if the triangle extends far outside the viewport**; the scissor then removes invisible pixels. The *guard band* is the larger rectangle (e.g. $x_c \in [-8w, 8w]$) inside which no $x/y$ clipping is performed. Only triangles crossing the **near plane** ($w \to 0$) or leaving the guard band are clipped geometrically. Consequences:

- Large floor quads that merely overflow the screen are *not* split, so no extra vertex shader or setup work occurs.
- Triangles crossing the near plane must still be clipped, which is why very large ground planes with a tiny near plane remain a (minor) cost.
- The **far plane** can instead be handled by *depth clamp* (`depth_clip` disabled), commonly used for shadow maps, so that casters behind the light's near plane still write depth.

::: warning
If you give a mesh vertices with huge coordinates (say $10^7$) the guard band cannot save you: the vertex shader result overflows the fixed-point window range after the divide, producing flickering or missing triangles. Keep scene scale and the near/far ratio sane (Section 10.11).
:::

---

## 10.3 The Perspective Divide

After clipping, every surviving vertex has $w_c > 0$ and the hardware computes

$$x_n = \frac{x_c}{w_c},\quad y_n = \frac{y_c}{w_c},\quad z_n = \frac{z_c}{w_c},$$

and **keeps $1/w_c$** as a fourth output (call it $\omega$), since attribute interpolation in Section 10.9 needs it. For a standard right-handed perspective matrix looking down $-z_e$ we have $w_c = -z_e = d$ (the *eye-space depth*). Hence $w_c$ *is* the distance along the view axis, which is why $1/w$ is also the natural quantity to interpolate.

---

## 10.4 The Viewport Transform

`RenderPass::set_viewport(x, y, width, height)` (four `Float`s) selects the pixel rectangle to which NDC is mapped, and `RenderPass::set_scissor(x, y, w, h)` (four `Int32`s) clips pixel writes to an integer rectangle. For a viewport with origin $(x_0, y_0)$, size $(W, H)$ and depth range $[z_{\min}, z_{\max}]$ (Tycho uses $[0,1]$):

**Y up (D3D, Metal, WebGPU: `ClipSpace::ZeroToOne`), window origin top-left:**

$$x_w = x_0 + \frac{x_n + 1}{2} W,\qquad y_w = y_0 + \frac{1 - y_n}{2} H,\qquad z_w = z_{\min} + z_n (z_{\max} - z_{\min}).$$

The $1 - y_n$ appears because NDC $+y$ is *up* while window $y$ grows *downward*.

**Vulkan (`ClipSpace::Vulkan`, NDC $+y$ already down):**

$$y_w = y_0 + \frac{y_n + 1}{2} H.$$

Vulkan's NDC has its $y$ axis pointing down, so no flip is required in the viewport transform; the flip is baked into the projection matrix instead (`is_y_down()` makes the projection builder negate its $y$ scale). The result: the *same* scene code and winding convention yields the same picture on all backends.

### 10.4.1 Worked example

Viewport $800 \times 600$ at origin $(0,0)$. The NDC vertex $(x_n, y_n, z_n) = (0.5, 0.5, 0.25)$ on a Y-up backend maps to

$$x_w = \tfrac{1.5}{2}\cdot 800 = 600,\quad y_w = \tfrac{0.5}{2}\cdot 600 = 150,\quad z_w = 0.25.$$

The same *logical* point on Vulkan has $y_n = -0.5$ (projection matrix flipped), giving $y_w = \tfrac{0.5}{2}\cdot 600 = 150$ as well.

::: tip Pixel centers
Window coordinates are continuous: pixel $(i, j)$ covers $[i, i+1)\times[j, j+1)$ and its **sample location** is its *center* $(i + \tfrac12, j + \tfrac12)$. This half-pixel convention is shared by all four backends and is critical in Section 10.6.
:::

### 10.4.2 Viewport vs scissor

| | Viewport | Scissor |
|---|---|---|
| Type | Float, affects the *transform* | Integer, affects only *writes* |
| Effect on geometry | scales/offsets the picture | none (clips after rasterization) |
| Typical use | split screen, render at lower res | UI clipping, partial updates |

---

## 10.5 Triangle Setup, Winding and Face Culling

For window-space vertices $\mathbf{v}_0, \mathbf{v}_1, \mathbf{v}_2$ the hardware computes the **signed area**

$$A = \frac12\big[(x_1 - x_0)(y_2 - y_0) - (x_2 - x_0)(y_1 - y_0)\big].$$

The sign of $A$ is the winding of the triangle *in window space*. With $y$ pointing down, a counter-clockwise triangle as seen by a human (y up) has the *opposite* sign. This is why the `front_face` setting must be understood relative to the backend's window convention; Tycho's pipeline description normalizes it so `FrontFace::CounterClockwise` (the default) means counter-clockwise **in the Y-up NDC** convention everywhere.

Culling logic:

| `CullMode` | Triangle discarded when |
|---|---|
| `None` | never |
| `Back` | facing away: $A$ has the sign of the *back* face |
| `Front` | facing the camera |

A triangle with $A = 0$ is **degenerate** (collinear or coincident vertices) and is always discarded, because it covers no area. Back-face culling halves the load for closed meshes (see Chapter 11), but is *wrong* for single-sided planes (leaves, cloth), thin shells and shadow-map rendering with peter-panning fixes. Select it via `PipelineDesc`'s `cull_mode` and `front_face`.

::: warning
Mirroring a model with a negative scale (for example `scale = (-1, 1, 1)`) flips the winding of every triangle. Either flip `front_face` for those draws or reverse the index order, otherwise the visible faces are culled and you see the inside of the model.
:::

Setup also produces the **edge equation coefficients** and **plane equations** for attributes (next sections) so that per-pixel work is reduced to adds and multiplies.

---

## 10.6 Line Rasterization

Although triangles dominate, lines (`PrimitiveTopology` line lists, used by debug drawing such as `examples/3d/debug-lines`) show the principle of **incremental evaluation** in its simplest form.

### 10.6.1 DDA (Digital Differential Analyzer)

For a line from $(x_0, y_0)$ to $(x_1, y_1)$ with $|\Delta x| \ge |\Delta y|$, step $x$ by $1$ and add the constant slope $m = \Delta y/\Delta x$:

```
m = dy/dx;  y = y0
for x in x0..=x1:
    plot(x, round(y));  y += m
```

It needs a floating-point add and a round per pixel, and accumulated error is bounded but non-zero.

### 10.6.2 Bresenham: derivation

Consider the first octant ($0 \le m \le 1$). The ideal line is $y = y_0 + m(x - x_0)$. At column $x_k + 1$ we choose between $y_k$ and $y_k + 1$, whichever is closer to the ideal value. Define the decision variable via the implicit line function

$$F(x, y) = \Delta y\,(x - x_0) - \Delta x\,(y - y_0),$$

which is $0$ on the line, positive below it, and negative above it (for $\Delta x > 0$). Evaluate $F$ at the midpoint $M = (x_k + 1,\ y_k + \tfrac12)$ and let $d_k = 2F(M)$:

$$d_k = 2\Delta y\,(x_k + 1 - x_0) - \Delta x\,(2 y_k + 1 - 2 y_0).$$

If $d_k < 0$ the midpoint is above the line, so the line passes *below* it and we keep $y_{k+1} = y_k$; otherwise $y_{k+1} = y_k + 1$. Subtracting consecutive values:

$$d_{k+1} - d_k = 2\Delta y - 2\Delta x\,(y_{k+1} - y_k) = \begin{cases} 2\Delta y & y \text{ unchanged}\\ 2(\Delta y - \Delta x) & y \text{ incremented}\end{cases}$$

and the initial value is $d_0 = 2\Delta y - \Delta x$. Only integer additions are required:

```moonbit
fn bresenham(x0 : Int, y0 : Int, x1 : Int, y1 : Int, plot : (Int, Int) -> Unit) -> Unit {
  // first octant only; other octants swap/negate coordinates
  let dx = x1 - x0
  let dy = y1 - y0
  let mut d = 2 * dy - dx
  let mut y = y0
  for x = x0; x <= x1; x = x + 1 {
    plot(x, y)
    if d > 0 {
      y = y + 1
      d = d + 2 * (dy - dx)
    } else {
      d = d + 2 * dy
    }
  }
}
```

GPUs do not literally run Bresenham; they use the *diamond-exit rule* (a pixel is lit if the line exits its diamond) or, for wide lines, rasterize a rectangle with the triangle machinery below. Line width other than 1 is poorly supported across backends, so generate thick lines as camera-facing quads.

---

## 10.7 Triangle Rasterization with Edge Functions

### 10.7.1 The edge function

For an edge from $\mathbf{a}$ to $\mathbf{b}$ and a point $\mathbf{p}$, Pineda's **edge function** is the 2D cross product

$$E_{ab}(\mathbf{p}) = (p_x - a_x)(b_y - a_y) - (p_y - a_y)(b_x - a_x).$$

Geometrically, $E_{ab}(\mathbf{p})$ equals *twice the signed area* of triangle $(\mathbf{a}, \mathbf{b}, \mathbf{p})$ (up to sign convention) and is $0$ on the line through $\mathbf{a},\mathbf{b}$. It is **affine** in $\mathbf{p}$:

$$E_{ab}(\mathbf{p}) = A_{ab}\,p_x + B_{ab}\,p_y + C_{ab},\quad A_{ab} = a_y - b_y,\ B_{ab} = b_x - a_x,\ C_{ab} = a_x b_y - a_y b_x.$$

(The sign is chosen here so that $E>0$ lies to the left of $\mathbf{a}\to\mathbf{b}$ with $y$ up.)

A pixel center $\mathbf{p}$ is **inside** a triangle with consistent winding if all three edge functions have the same sign:

$$\text{inside}(\mathbf{p}) \iff E_{12}(\mathbf{p}) \ge 0 \ \wedge\ E_{20}(\mathbf{p}) \ge 0 \ \wedge\ E_{01}(\mathbf{p}) \ge 0 \quad(\text{for } A > 0).$$

*Proof sketch.* Each inequality defines a half-plane bounded by one triangle edge, containing the third vertex. The triangle is the intersection of three half-planes; each test is a point-vs-half-plane test.

### 10.7.2 Bounding box and incremental stepping

Testing every pixel in the framebuffer is wasteful, so the rasterizer visits only the integer **bounding box** of the triangle, intersected with the scissor:

$$x \in [\lfloor \min x_i \rfloor,\ \lceil \max x_i \rceil),\quad y \in [\lfloor \min y_i \rfloor,\ \lceil \max y_i \rceil).$$

Because $E$ is affine, moving one pixel in $x$ changes it by the constant $A$, and one pixel in $y$ by $B$:

$$E(x+1, y) = E(x, y) + A,\qquad E(x, y+1) = E(x, y) + B.$$

```moonbit
struct Edge { a : Float; b : Float; mut row : Float }

fn Edge::new(ax : Float, ay : Float, bx : Float, by : Float, px : Float, py : Float) -> Edge {
  let a = ay - by
  let b = bx - ax
  let c = ax * by - ay * bx
  { a, b, row: a * px + b * py + c }
}

fn rasterize(v : Array[(Float, Float)], x0 : Int, y0 : Int, x1 : Int, y1 : Int,
             shade : (Int, Int, Float, Float, Float) -> Unit) -> Unit {
  let area = edge_fn(v[0], v[1], v[2])        // 2 * signed area
  let px = x0.to_float() + 0.5; let py = y0.to_float() + 0.5   // pixel center
  let e0 = Edge::new(v[1].0, v[1].1, v[2].0, v[2].1, px, py)
  let e1 = Edge::new(v[2].0, v[2].1, v[0].0, v[0].1, px, py)
  let e2 = Edge::new(v[0].0, v[0].1, v[1].0, v[1].1, px, py)
  for y = y0; y < y1; y = y + 1 {
    let mut w0 = e0.row; let mut w1 = e1.row; let mut w2 = e2.row
    for x = x0; x < x1; x = x + 1 {
      if w0 >= 0.0 && w1 >= 0.0 && w2 >= 0.0 {
        shade(x, y, w0 / area, w1 / area, w2 / area)   // barycentrics (10.8)
      }
      w0 = w0 + e0.a; w1 = w1 + e1.a; w2 = w2 + e2.a
    }
    e0.row = e0.row + e0.b; e1.row = e1.row + e1.b; e2.row = e2.row + e2.b
  }
}
```

The inner loop is three adds and three compares per pixel: ideal for hardware, and trivially parallel because each pixel (or SIMD lane) is independent.

### 10.7.3 Fixed-point precision and the top-left rule

Hardware evaluates edge functions in **exact integer arithmetic** on vertices snapped to a sub-pixel grid (e.g. 8 sub-pixel bits, 256 positions per pixel). Exactness guarantees that the same edge, evaluated for the two triangles that share it, gives *exactly opposite* values, so a pixel center is never missed by both triangles ("cracks") unless it lies exactly on the edge.

A center lying *exactly* on a shared edge ($E = 0$) would be shaded twice (double blending) if both triangles accepted $\ge 0$. The **top-left fill rule** breaks the tie deterministically:

- A pixel on the **top edge** (horizontal, with the triangle below it) or **left edge** (edge on the left side) of a triangle *is* covered.
- A pixel on a **bottom** or **right** edge is *not* covered.

In code, the comparison for each edge becomes $E > 0$ or ($E = 0$ and the edge is top-left). A common trick adds a bias of $-1$ ULP to non-top-left edges so the test stays a uniform `>= 0`:

```moonbit
fn is_top_left(ax : Int, ay : Int, bx : Int, by : Int) -> Bool {
  // y down, clockwise-in-window winding: top edge is horizontal going right, left edge goes up
  (ay == by && bx > ax) || (by < ay)
}
// bias = if is_top_left(...) { 0 } else { -1 }   // then test (E + bias) >= 0
```

Each pixel is therefore shaded by **exactly one** triangle of a watertight mesh, the property that makes alpha-blended meshes and MSAA coverage artifact-free.

### 10.7.4 Tiled and hierarchical rasterization

A modern GPU does not scan the bounding box pixel by pixel. It uses **hierarchical (coarse-to-fine) rasterization**:

```
 screen divided in 16x16 or 32x32 tiles (rasterizer / bin)
   │   evaluate the 3 edge functions at the 4 corners of each tile
   ▼
 tile fully OUTSIDE any edge   -> reject (skip 256 pixels with 3 tests)
 tile fully INSIDE all edges   -> accept all, no per-pixel edge test
 tile PARTIAL                  -> subdivide into 8x8 -> 4x4 -> 2x2 quads
```

The rejection test uses the monotonicity of an affine function: for edge $(A, B)$ the *trivial-reject corner* of a tile is the corner with the most positive $E$, chosen from the signs of $A$ and $B$. This is the same idea as hierarchical culling with bounding boxes: cheap tests on large regions prune most work. **Tile-based** (mobile) GPUs go one step further: they bin triangles per tile *after* the vertex stage and then rasterize one tile at a time entirely in on-chip memory, which is why `store_op`/`load_op` choices in your render pass matter so much on mobile.

---

## 10.8 Barycentric Coordinates and Attribute Interpolation

The edge-function values are directly the **barycentric coordinates** of the sample point:

$$\lambda_0 = \frac{E_{12}(\mathbf{p})}{2A},\quad \lambda_1 = \frac{E_{20}(\mathbf{p})}{2A},\quad \lambda_2 = \frac{E_{01}(\mathbf{p})}{2A},\qquad \lambda_0 + \lambda_1 + \lambda_2 = 1.$$

($\lambda_i$ is the ratio of the area of the sub-triangle opposite vertex $i$ to the whole.) A point is inside iff all $\lambda_i \ge 0$. For any scalar attribute $q$ defined at the vertices, **screen-space affine interpolation** is

$$q(\mathbf{p}) = \lambda_0 q_0 + \lambda_1 q_1 + \lambda_2 q_2.$$

This is an affine function of the pixel position $(x, y)$. Setup therefore precomputes the plane equation $q(x,y) = q_x x + q_y y + q_0'$, and each pixel needs two multiply-adds. It is **only correct for quantities that are linear in window space**, which (as we will prove) is *not* true of most varyings.

---

## 10.9 Perspective-Correct Interpolation

### 10.9.1 The problem

Consider a texture mapped to a long road receding to the horizon. Equal steps in **screen space** correspond to ever larger steps along the road, but equal steps in **world/eye space** correspond to ever smaller screen steps. Linearly interpolating $u$ in screen space makes the texture look like it is stretched along the diagonals of each triangle, the classic *affine texture warping* of the PlayStation 1.

### 10.9.2 Derivation

Let a triangle have vertices with clip-space $w$ values $w_0, w_1, w_2$ and attribute values $q_i$. Parametrize a point on the 3D triangle by **eye-space barycentrics** $(\beta_0, \beta_1, \beta_2)$ with $\sum \beta_i = 1$. In **clip space**, the attribute is truly linear:

$$q = \sum_i \beta_i q_i, \qquad \mathbf{p}_c = \sum_i \beta_i \mathbf{p}_{c,i}.$$

Since $\mathbf{p}_c$ is a linear function of $\beta$, so is its component $w = \sum_i \beta_i w_i$ and $x_c = \sum \beta_i x_{c,i}$ etc. The screen position is the *ratio*

$$x_n = \frac{\sum_i \beta_i x_{c,i}}{\sum_i \beta_i w_i}.$$

The screen-space (affine) barycentrics $\lambda_i$ are the barycentrics of the projected 2D triangle, i.e. they satisfy $x_n = \sum \lambda_i x_{n,i}$ with $x_{n,i} = x_{c,i}/w_i$. Matching terms,

$$\sum_i \lambda_i \frac{x_{c,i}}{w_i} = \frac{\sum_i \beta_i x_{c,i}}{w}, \quad w = \sum_j \beta_j w_j .$$

This holds for all vertex positions, so term-by-term

$$\lambda_i \frac{1}{w_i} = \frac{\beta_i}{w} \quad\Longrightarrow\quad \boxed{\beta_i = \frac{\lambda_i / w_i}{\sum_j \lambda_j / w_j}}$$

using $\sum\beta_i = 1$ to find $w$: $\;\sum_i \beta_i = w\sum_i \lambda_i/w_i = 1$, so $w = 1/\sum_j \lambda_j/w_j$. Substituting $\beta_i$ into $q = \sum\beta_i q_i$ gives the **perspective-correct interpolation formula**:

$$\boxed{q = \frac{\sum_i \lambda_i\, q_i / w_i}{\sum_i \lambda_i / w_i}}$$

In words: *the quantities $q/w$ and $1/w$ are affine in screen space; interpolate both linearly with the screen-space $\lambda_i$, then divide.* This is exactly what GPUs do for every `out`/`in` varying not qualified with `noperspective`; the division happens per pixel using a reciprocal.

*Corollary.* $1/w$ itself is screen-linear: $\frac1w = \sum_i \lambda_i \frac{1}{w_i}$, which is the reason the hardware stores $1/w$ per vertex (Section 10.3).

### 10.9.3 Numeric example: texture warping

An edge runs from $A$ ($w_A = 1$, $u_A = 0$) to $B$ ($w_B = 4$, $u_B = 1$). Take the pixel exactly at screen-space midpoint, $\lambda_A = \lambda_B = 0.5$.

| Quantity | Value |
|---|---|
| Affine (wrong) $u$ | $0.5\cdot 0 + 0.5\cdot 1 = \mathbf{0.5}$ |
| $u/w$ at $A, B$ | $0,\ 0.25$ |
| $1/w$ at $A, B$ | $1,\ 0.25$ |
| Interpolated $u/w$, $1/w$ | $0.125,\ 0.625$ |
| Perspective-correct $u$ | $0.125 / 0.625 = \mathbf{0.2}$ |

Check by construction: with $x_c(t) = 4t$ and $w(t) = 1 + 3t$ (so $x_n$ runs from 0 to 1), the screen midpoint $x_n = 0.5$ satisfies $4t/(1 + 3t) = 0.5 \Rightarrow t = 0.2$, and $u(t) = t = 0.2$. ✓. The affine result is off by 150%: the far half of the edge occupies *more* of the texture per pixel... visibly warping a checkerboard.

```glsl
// Qualifiers on varyings
layout(location = 0) in vec2 vUV;                   // perspective-correct (default)
layout(location = 1) noperspective in vec2 vScr;    // affine in screen space (e.g. wireframe distance)
layout(location = 2) flat in uint vMaterialId;      // provoking vertex, no interpolation
```

::: tip Where to use `noperspective`
Screen-space distances for anti-aliased wireframes, and fullscreen triangles whose attributes are generated from `gl_VertexIndex` and need no perspective, are legitimate uses. For anything defined in world or texture space, keep the default.
:::

---

## 10.10 Depth Interpolation and the Depth Buffer

### 10.10.1 $z/w$ is linear in screen space

Depth is the one attribute the hardware interpolates *affinely*. Proof: the perspective matrix makes $z_c$ and $w_c$ linear functions of eye-space $z_e$, i.e. $z_c = a z_e + b$ and $w_c = -z_e$. Then

$$z_n = \frac{z_c}{w_c} = -a - \frac{b}{z_e}\ = \ -a + \frac{b}{d}\cdot(-1)\ \ \Rightarrow\ \ z_n = \alpha + \frac{\beta}{w},$$

i.e. $z_n$ is affine in $1/w$. Since $1/w$ is affine in screen space (Section 10.9.2, corollary), so is $z_n$. Hence per-pixel depth is just $z_n(x, y) = \sum \lambda_i z_{n,i}$, with **no per-pixel divide**. That is the practical reason the depth buffer stores $z/w$ instead of eye distance.

### 10.10.2 Deriving $z_n$ (standard and reversed)

For the right-handed ZeroToOne projection with eye depth $d = -z_e$ (near $n$, far $f$):

$$z_c = \frac{f}{f-n}\,(d - n),\qquad w_c = d \quad\Longrightarrow\quad z_{\text{std}} = \frac{f\,(d - n)}{d\,(f - n)}.$$

(Check: $d = n \Rightarrow 0$, $d = f \Rightarrow 1$.) The **reversed-Z** matrix (`@tmath.perspective_rh_reverse`) swaps the roles of near and far, so that $z = 1$ at the near plane:

$$z_{\text{rev}} = \frac{n\,(f - d)}{d\,(f - n)} = 1 - z_{\text{std}}.$$

`perspective_infinite_reverse_rh` takes $f \to \infty$: $z_{\text{rev}} = n/d$, a particularly clean form.

### 10.10.3 Why precision is non-linear

Writing $z_{\text{std}} = \dfrac{f}{f-n}\left(1 - \dfrac{n}{d}\right)$ shows the buffer value depends on $1/d$. Table for $n = 0.1,\ f = 100$:

| Eye depth $d$ | $z_{\text{std}}$ | $z_{\text{rev}}$ |
|---:|---:|---:|
| 0.1 | 0.00000 | 1.00000 |
| 0.2 | 0.50050 | 0.49950 |
| 0.5 | 0.80080 | 0.19920 |
| 1 | 0.90090 | 0.10000 |
| 2 | 0.95095 | 0.04905 |
| 10 | 0.99099 | 0.00901 |
| 50 | 0.99900 | 0.00100 |
| 100 | 1.00000 | 0.00000 |

Half the $[0,1]$ range is spent between $d = 0.1$ and $d = 0.2$, and 90% of the range in $d < 1$. Meanwhile everything from $d = 10$ to $100$ is squeezed into the last $0.9\%$. With a 24-bit integer depth buffer ($\Delta z = 2^{-24}$ constant) the resolvable eye-distance step at depth $d$ is

$$\Delta d \approx \frac{d^2 (f - n)}{f\,n}\cdot \Delta z \approx \frac{d^2}{n}\,\Delta z \quad (f \gg n),$$

growing with $d^2$. At $d = 50$, $n = 0.1$: $\Delta d \approx 2500/0.1 \cdot 6\times 10^{-8} \approx 1.5\ \text{m}$: **z-fighting** between surfaces closer than 1.5 m!

### 10.10.4 Why reversed-Z with a float depth buffer is better

A 32-bit float has a *non-uniform* representable-value density: roughly $2^{-24}\cdot|x|$ spacing, i.e. extremely dense near $0$. The standard mapping already puts the *far* region at $z \approx 1$ where floats are sparse (spacing $\approx 6\times10^{-8}$), compounding the $1/d$ crunch. Reversed-Z maps the far region to $z \approx 0$ where float resolution is finest, which almost exactly cancels the hyperbola:

| Mapping | Buffer | Effective resolution at $d \gg n$ |
|---|---|---|
| standard | `Depth24` / `Depth32F` | $\propto d^2$ (bad) |
| standard | fixed 24-bit, uniform $\Delta z$ | $\propto d^2$ |
| reversed | `Depth32F` | nearly *constant* relative error, $\approx 2^{-24}\,d$ |

Using reversed-Z in Tycho means three coordinated changes:

```moonbit
let proj = @tmath.perspective_rh_reverse(fov_y, aspect, near, far, clip=@tmath.ClipSpace::Vulkan)
// 1) clear depth to 0.0 (the *far* value) instead of 1.0
// 2) depth compare = GreaterEqual (nearer fragments have larger z)
// 3) use a floating-point depth format (Depth32F), not Depth24
```

::: warning
Reversed-Z with an integer `Depth24` buffer gives almost no benefit, and forgetting to flip the compare function renders *only the far-most* surfaces. Do all three changes together.
:::

### 10.10.5 Depth bias

Triangles rendered into shadow maps, or decals drawn on coplanar surfaces, need an offset to prevent self-shadowing and z-fighting. Hardware depth bias adds $\text{bias} = \text{constant}\cdot r + \text{slope}\cdot m$, where $r$ is the smallest resolvable depth step and $m = \max(|\partial z/\partial x|, |\partial z/\partial y|)$. The slope term is essential because the depth discretization error grows with triangle slope.

---

## 10.11 Early-Z, Hi-Z and Where the Depth Test Lives

Logically the depth test occurs *after* the fragment shader. Physically that would waste the shader work for occluded pixels, so GPUs reorder:

```
Rasterizer ─► Hi-Z (coarse tile) ─► Early-Z (per pixel) ─► Fragment shader ─► Late-Z ─► Blend
              reject whole tiles     reject fragments       (expensive)        (fallback)
```

- **Hi-Z / Z-cull**: per tile (e.g. 8×8) the hardware keeps conservative min/max depth. If the triangle's minimum depth over the tile is behind the tile's stored max, the whole tile is discarded without reading the depth buffer.
- **Early-Z**: the per-pixel test is done *before* shading. Allowed only when the shader cannot change the outcome.
- **Early-Z is disabled** (late-Z used) when the fragment shader writes `gl_FragDepth`, uses `discard` (alpha-test), or has side effects such as storage image writes.

Practical rules:

1. Draw opaque geometry **front to back** (see sorting in `examples/3d/transparency`) so early-Z rejects hidden fragments.
2. A *depth pre-pass* (depth-only draw, then shade with `Equal` compare) trades extra vertex work for zero overdraw in the expensive pass; it is worthwhile with heavy shaders (see `examples/3d/ssao` and the scene-geometry chapter).
3. Keep `discard`-based alpha-tested geometry separate from solid geometry.

**Overdraw** is the average number of fragments shaded per pixel; Early-Z, front-to-back sorting and occlusion culling attack it. Alpha-blended particles are the typical offender since blending forbids rejection.

---

## 10.12 Pixel Quads, Derivatives and Mip Selection

### 10.12.1 2×2 quads

Hardware shades fragments in groups of $2\times2$ pixels called **quads**, so that screen-space derivatives can be estimated by finite differences between neighbors:

```
   (0,0) (1,0)        dFdx(q) at (0,0) = q(1,0) - q(0,0)      (coarse: one value per quad)
   (0,1) (1,1)        dFdy(q) at (0,0) = q(0,1) - q(0,0)
```

`dFdx`, `dFdy` and `fwidth(q) = |dFdx| + |dFdy|` are exactly these differences (`dFdxFine` / `dFdyFine` use per-pixel neighbors). Because $q/w$ interpolation is exact, these differences are accurate to first order for smooth attributes.

### 10.12.2 Helper invocations

A triangle edge rarely covers all four pixels of a quad. The missing pixels are still executed as **helper invocations**: their results are discarded, but their *input attributes* participate in derivatives. Consequences:

- Tiny triangles (a pixel or less) cost **four invocations** for one visible pixel: quad efficiency may fall to 25%. Dense meshes far away therefore need LOD (`examples/3d/lod`).
- Derivatives are undefined inside **non-uniform control flow**: a texture sample with implicit LOD after a divergent `if` or `discard` may read garbage. Sample first, branch afterwards, or use `textureLod` / `textureGrad`.

### 10.12.3 Mip level selection

Let the texture have size $T$ texels and the fragment's UV derivatives be $\partial\mathbf{u}/\partial x$ and $\partial\mathbf{u}/\partial y$ (in UV units per pixel). The footprint of one pixel in texel space is the parallelogram spanned by

$$\mathbf{p}_x = T\,\frac{\partial \mathbf{u}}{\partial x},\qquad \mathbf{p}_y = T\,\frac{\partial \mathbf{u}}{\partial y}.$$

Isotropic filtering picks the mip level whose texel size matches the **longer** footprint axis (each mip halves the resolution, hence $\log_2$):

$$\boxed{\lambda = \log_2\!\Big(\max\big(\|\mathbf{p}_x\|,\ \|\mathbf{p}_y\|\big)\Big) = \log_2\!\Big(\max\Big(\Big\|\tfrac{\partial \mathbf{u}}{\partial x}\Big\|, \Big\|\tfrac{\partial \mathbf{u}}{\partial y}\Big\|\Big)\cdot T\Big)}$$

clamped to $[0, N_{\text{mips}} - 1]$ plus an optional LOD bias from the sampler. Trilinear filtering blends levels $\lfloor\lambda\rfloor$ and $\lceil\lambda\rceil$ by $\text{frac}(\lambda)$.

**Example.** A 1024² texture, $\partial u/\partial x = 1/256$, $\partial v/\partial x = 0$, and $\partial \mathbf{u}/\partial y = (0, 1/512)$: $\|\mathbf{p}_x\| = 4$, $\|\mathbf{p}_y\| = 2$, $\lambda = \log_2 4 = 2$: mip 2 (256² texels).

### 10.12.4 Anisotropic footprint

On a ground plane viewed at a grazing angle the footprint is a long thin ellipse with major axis $P_{\max}$ and minor axis $P_{\min}$. Isotropic filtering takes $\lambda = \log_2 P_{\max}$ (blurry along the minor axis); using $P_{\min}$ would alias. **Anisotropic filtering** takes

$$N = \min\!\Big(\big\lceil P_{\max}/P_{\min}\big\rceil,\ N_{\max}\Big),\qquad \lambda = \log_2\!\big(P_{\max}/N\big),$$

and averages $N$ trilinear taps along the major axis. A ratio of 16 needs up to 16 taps, which is why the sampler's `max_anisotropy` is a quality/bandwidth knob (see Chapter 13).

---

## 10.13 Multisample Anti-Aliasing (MSAA)

Point-sampling coverage at pixel centers yields staircase edges. MSAA tests **coverage** at $N$ sample positions inside each pixel (typically $N = 2, 4, 8$) but runs the fragment shader **once per pixel per triangle** (at the pixel center or *centroid*), replicating the color to all covered samples.

Standard $4\times$ pattern (rotated grid, positions in a pixel $[0,1]^2$, Direct3D/Vulkan standard layout):

```
  +---------------+        sample 0 = (0.375, 0.125)
  |       0       |        sample 1 = (0.875, 0.375)
  |           1   |        sample 2 = (0.125, 0.625)
  |   2           |        sample 3 = (0.625, 0.875)
  |           3   |
  +---------------+
```

The rotated grid gives 4 distinct $x$ and 4 distinct $y$ values, so near-vertical and near-horizontal edges (the worst-aliased) get 4 intensity levels instead of 2 for an ordered grid.

Per sample, the pipeline stores its own **depth and color**; at resolve time the 4 samples are averaged (in linear HDR space *before* tone-mapping, otherwise bright pixels alias, a well-known pitfall). The edge pixel's coverage fraction $c = \tfrac{k}{N}$ where $k$ is the number of covered samples gives the blend between the two surfaces.

| Mode | Shader runs | Cost | Fixes |
|---|---|---|---|
| none | 1 per pixel | 1× | nothing |
| MSAA N× | 1 per pixel per triangle | memory/bandwidth N× | geometric edges only |
| Sample shading | N per pixel | shader N× | + shader (specular) aliasing |
| Alpha-to-coverage | 1 | cheap | alpha-tested foliage edges |

MSAA cannot fix aliasing *inside* a shader (sharp specular highlights, alpha-tested textures), hence temporal anti-aliasing (`examples/3d/taa`) in modern pipelines. See Chapter 14 for creating multisampled attachments and `examples/3d/msaa` for the working example.

**Centroid sampling** places the interpolation point inside the covered area, avoiding extrapolation artifacts (colour bleeding of the texture outside its edge) on edge pixels whose center is outside the triangle. **Conservative rasterization**, an optional extension, instead marks a pixel covered if the triangle overlaps *any* part of it; it is useful for voxelization and occlusion culling but is not exposed in the portable Tycho RHI subset.

---

## 10.14 Mapping the Theory to Tycho

| Concept | Where you set it | Notes |
|---|---|---|
| Clip-space convention | `@tmath.ClipSpace` argument of `perspective_*`/`orthographic_*` | Match the backend (`Vulkan`, `ZeroToOne`, `NegOneToOne`) |
| Reversed-Z | `@tmath.perspective_rh_reverse`, `perspective_infinite_reverse_rh` | Clear to 0, compare `GreaterEqual`, `Depth32F` |
| Back-face culling | `PipelineDesc` field `cull_mode` (`@rhi.CullMode`) | Default: `Back` for opaque meshes |
| Winding | `PipelineDesc` field `front_face` (`@rhi.FrontFace`) | `CounterClockwise` default |
| Viewport | `RenderPass::set_viewport(x, y, w, h)` | Floats, continuous |
| Scissor | `RenderPass::set_scissor(x, y, w, h)` | Integers, UI clipping |
| MSAA | multisampled attachments (Chapter 14) | `examples/3d/msaa` |
| Mip selection | sampler min/mag/mip filter + anisotropy (Chapter 13) | Hardware `\lambda` formula above |

Minimal render-pass snippet:

```moonbit
pass.set_pipeline(pipeline)                       // carries cull_mode, front_face, depth state
pass.set_viewport(0.0, 0.0, width.to_float(), height.to_float())
pass.set_scissor(0, 0, width, height)
pass.draw(3, 1, 0, 0)                             // fullscreen triangle, see examples/rhi/triangle
```

::: tip The fullscreen triangle
Post-processing passes draw **one** oversized triangle `(-1,-1), (3,-1), (-1,3)` instead of two triangles forming a quad. The triangle is clipped by the guard band logic of Section 10.2.5, there is no diagonal seam where quad-efficiency drops (Section 10.12.2), and no vertex buffer is needed.
:::

---

## 10.15 Summary

- Clipping happens in **homogeneous clip space** against $-w \le x, y \le w$ and $0 \le z \le w$ (or $-w \le z \le w$); Sutherland–Hodgman produces new vertices at $t^* = d_S/(d_S - d_E)$. A guard band avoids most $x/y$ clipping.
- The perspective divide and viewport transform produce window coordinates; Vulkan's Y-down NDC is handled by `ClipSpace::Vulkan` in the projection.
- Triangle **edge functions** are affine; incremental stepping, bounding boxes, hierarchical tiles and the **top-left rule** give watertight, efficient coverage.
- Barycentrics $\lambda_i$ interpolate screen-linear quantities. Varyings must use $\;q = \dfrac{\sum \lambda_i q_i/w_i}{\sum \lambda_i/w_i}$ to be perspective-correct; $z/w$ and $1/w$ are screen-linear.
- $z_{\text{std}} = \dfrac{f(d-n)}{d(f-n)}$ is hyperbolic in $d$; reversed-Z with `Depth32F` restores nearly uniform precision.
- Early-Z/Hi-Z cut overdraw but are disabled by `discard` and depth writes. Pixel quads and helper invocations power derivatives and the mip formula $\lambda = \log_2(\max(\|\partial\mathbf{u}/\partial x\|, \|\partial\mathbf{u}/\partial y\|)\,T)$.
- MSAA samples coverage and depth at $N$ positions but shades once per pixel.

---

## 10.16 Exercises

1. **Clipping.** Clip the triangle $(0,0,0.5,1),\ (1,0,-0.5,2),\ (0,1,2,1)$ against the near plane $z_c \ge 0$. Give the output polygon and its triangulation.
2. **Viewport.** On a $1280\times720$ viewport with origin $(100, 50)$ compute the window position of NDC $(-0.25, 0.8, 0.5)$ for (a) a Y-up backend and (b) Vulkan with its Y-down NDC (what is $y_n$ for the same logical point?).
3. **Bresenham.** Trace Bresenham from $(0,0)$ to $(8,3)$ and list the plotted pixels and the decision variable at each step. Then adapt the algorithm for slopes $> 1$.
4. **Edge functions.** For triangle $(1,1), (7,2), (3,6)$ compute $E_{01}, E_{12}, E_{20}$ at the pixel center $(3.5, 3.5)$, the barycentrics, and decide whether the point is inside. Which edges are "top-left"?
5. **Perspective-correct.** An edge has $w_A = 2,\ w_B = 8$ and $u_A = 0,\ u_B = 1$. Compute the perspective-correct $u$ at screen-space $\lambda_B = 0.25$ and $0.75$. At what $\lambda_B$ does the correct $u$ equal $0.5$?
6. **Depth precision.** With $n = 0.5$ and $f = 1000$, compute $z_{\text{std}}$ and $z_{\text{rev}}$ at $d = 1, 10, 100, 500$. For a 24-bit fixed depth buffer, estimate $\Delta d$ at $d = 100$. Show $z_{\text{rev}} = n/d$ for the infinite far plane.
7. **Mip selection.** A $2048^2$ texture on a wall has $\|\partial \mathbf{u}/\partial x\| = 1/512$ and $\|\partial\mathbf{u}/\partial y\| = 1/4096$. Compute $\lambda$ with isotropic filtering, and with 8× anisotropic filtering find $N$ and the resulting $\lambda$.
8. **Experiment.** Using `examples/rhi/triangle` as a base, (a) set `cull_mode=Front` and observe, (b) swap the vertex order, (c) change `set_viewport` to render only the left half of the window, and explain each result using the equations of this chapter.
