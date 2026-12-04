# Chapter 5: Curves, Splines & Interpolation

> **Modules**: `laplaceliu/tycho_math` (`@tmath.lerp_f`, `@tmath.smoothstep`), `laplaceliu/tycho_geometry` (`@tgeo.catmull_rom_chain`), `laplaceliu/tycho_nurbs` (`KnotVector`, `BSpline[V]`, `NurbsCurve3`, `NurbsSurface3`), `laplaceliu/tycho_3d` (tube/sweep meshes, animation paths).
> **Related**: Chapter 4 (quaternion slerp/squad), the `nurbs`/`nurbs_mesh` examples.

Almost everything that moves smoothly, or looks smooth, is a curve: camera rails, animation tracks, vector fonts, CAD surfaces, easing functions, procedural tubes and roads. This chapter builds the theory bottom-up — from a simple `lerp` to rational tensor-product surfaces — and ties each concept to a `tycho` API.

---

## 5.1 Parametric Curves

### 5.1.1 Definition

A **parametric curve** is a function $\mathbf{C}:[a,b]\to\mathbb{R}^n$, $u\mapsto\mathbf{C}(u)$. Compared with implicit ($f(x,y)=0$) or explicit ($y=f(x)$) forms, the parametric form handles closed curves, vertical tangents and self-intersections, and works unchanged in any dimension.

The **velocity** (tangent vector) is $\mathbf{C}'(u)$; the **unit tangent** is $\mathbf{T}=\mathbf{C}'/\lVert\mathbf{C}'\rVert$. The **speed** $\lVert\mathbf{C}'(u)\rVert$ tells how fast the parameter sweeps arc length. A curve is **regular** where $\mathbf{C}'\ne0$.

### 5.1.2 Continuity

| Class | Meaning |
|---|---|
| $C^0$ | Segments join (positions match) |
| $C^1$ | Derivatives match (velocity continuous) |
| $C^2$ | Second derivatives match (acceleration continuous; smooth curvature) |
| $G^1$ | Tangent *directions* match (speeds may differ) |
| $G^2$ | Curvature matches |

$C^k\Rightarrow G^k$ but not conversely. Camera paths want $C^1$ (no sudden velocity jumps); lighting-quality CAD surfaces want $G^2$ or $C^2$.

### 5.1.3 Polynomial curves

A degree-$p$ polynomial curve is $\mathbf{C}(u)=\sum_{i=0}^p\mathbf{a}_iu^i$. The monomial basis is numerically poor and its coefficients have no geometric meaning. Most of this chapter is the search for better bases: Hermite, Bernstein, B-spline.

---

## 5.2 Linear Interpolation and Smoothstep

### 5.2.1 Lerp

$$\operatorname{lerp}(a,b,t)=(1-t)a+tb=a+t(b-a).$$

It is the unique degree-1 polynomial with $f(0)=a$, $f(1)=b$. Two weights $(1-t,t)$ are **affine** (sum to 1), so the result is a point on the line through $a,b$. For vectors it works component-wise.

```moonbit
let x = @tmath.lerp_f(10.0, 20.0, 0.25) // 12.5
let p = @tmath.Vec3::zero().lerp(@tmath.Vec3::new(4.0, 0.0, 0.0), 0.5) // (2,0,0)
```

::: tip Precision
$a+t(b-a)$ is monotone but may not return exactly $b$ at $t=1$ in floating point; $(1-t)a+tb$ does hit both endpoints exactly. Choose accordingly (the second is safer for ranges that must be exactly closed).
:::

### 5.2.2 Smoothstep derivation

Lerp has constant speed, hence velocity jumps at the ends. We want an easing $s(t)$ on $[0,1]$ with $s(0)=0$, $s(1)=1$ and zero slope at both ends: $s'(0)=s'(1)=0$. A cubic $s=at^3+bt^2+ct+d$:

- $s(0)=0\Rightarrow d=0$; $s'(0)=0\Rightarrow c=0$.
- $s(1)=a+b=1$; $s'(1)=3a+2b=0$.

Solving: $a=-2$, $b=3$:

$$\boxed{s(t)=3t^2-2t^3=t^2(3-2t).}$$

With edges: $\operatorname{smoothstep}(e_0,e_1,x)=s\big(\operatorname{clamp}\tfrac{x-e_0}{e_1-e_0}\big)$.

### 5.2.3 Smootherstep

Also require $s''(0)=s''(1)=0$ (continuous acceleration). A quintic with six constraints gives

$$s(t)=6t^5-15t^4+10t^3.$$

Check: $s'(t)=30t^2(t-1)^2$, $s''(t)=60t(t-1)(2t-1)$, zero at $0$ and $1$ ✓.

| $t$ | lerp | smoothstep | smootherstep |
|---|---|---|---|
| 0.00 | 0.000 | 0.000 | 0.000 |
| 0.25 | 0.250 | 0.156 | 0.104 |
| 0.50 | 0.500 | 0.500 | 0.500 |
| 0.75 | 0.750 | 0.844 | 0.896 |
| 1.00 | 1.000 | 1.000 | 1.000 |

```moonbit
let a = @tmath.smoothstep(0.0, 10.0, 2.5) // t = 0.25 → 0.15625
```

---

## 5.3 Polynomial Interpolation: Lagrange

Given $n+1$ points $(u_i,\mathbf{P}_i)$ with distinct $u_i$, there is a unique degree-$n$ polynomial passing through them:

$$\mathbf{C}(u)=\sum_{i=0}^n\mathbf{P}_i\,L_i(u),\qquad L_i(u)=\prod_{j\ne i}\frac{u-u_j}{u_i-u_j}.$$

Each $L_i$ satisfies $L_i(u_j)=\delta_{ij}$, hence the interpolation property; $\sum_iL_i\equiv1$.

**Why it is rarely used for graphics**:

1. **Runge's phenomenon**: for equispaced nodes the error between the interpolant and a smooth function can *grow* with $n$ (the classic $1/(1+25x^2)$ example oscillates wildly near the ends).
2. **Global support**: moving one point changes the entire curve.
3. **Cost and conditioning** worsen with degree.

The remedy is *piecewise low-degree* curves with local control: splines.

---

## 5.4 Cubic Hermite Curves

### 5.4.1 Derivation

A cubic segment on $t\in[0,1]$ is specified by endpoints $\mathbf{P}_0,\mathbf{P}_1$ and tangents $\mathbf{m}_0,\mathbf{m}_1$:

$$\mathbf{H}(0)=\mathbf{P}_0,\quad\mathbf{H}(1)=\mathbf{P}_1,\quad\mathbf{H}'(0)=\mathbf{m}_0,\quad\mathbf{H}'(1)=\mathbf{m}_1.$$

Write $\mathbf{H}(t)=\mathbf{a}t^3+\mathbf{b}t^2+\mathbf{c}t+\mathbf{d}$ and $\mathbf{H}'(t)=3\mathbf{a}t^2+2\mathbf{b}t+\mathbf{c}$:

$$
\begin{aligned}
\mathbf{d}&=\mathbf{P}_0, & \mathbf{c}&=\mathbf{m}_0,\\
\mathbf{a}+\mathbf{b}+\mathbf{c}+\mathbf{d}&=\mathbf{P}_1, & 3\mathbf{a}+2\mathbf{b}+\mathbf{c}&=\mathbf{m}_1.
\end{aligned}
$$

Substitute: $\mathbf{a}+\mathbf{b}=\mathbf{P}_1-\mathbf{P}_0-\mathbf{m}_0$ and $3\mathbf{a}+2\mathbf{b}=\mathbf{m}_1-\mathbf{m}_0$, giving

$$\mathbf{a}=\mathbf{m}_0+\mathbf{m}_1-2(\mathbf{P}_1-\mathbf{P}_0),\qquad\mathbf{b}=3(\mathbf{P}_1-\mathbf{P}_0)-2\mathbf{m}_0-\mathbf{m}_1.$$

Regroup by the four data items to read off the **Hermite basis functions**:

$$
\begin{aligned}
h_{00}(t)&=2t^3-3t^2+1, & h_{10}(t)&=t^3-2t^2+t,\\
h_{01}(t)&=-2t^3+3t^2, & h_{11}(t)&=t^3-t^2,
\end{aligned}
\qquad
\mathbf{H}(t)=h_{00}\mathbf{P}_0+h_{10}\mathbf{m}_0+h_{01}\mathbf{P}_1+h_{11}\mathbf{m}_1.
$$

Note $h_{01}=s(t)$ is exactly the smoothstep of Section 5.2.2 and $h_{00}=1-s(t)$: smoothstep is the Hermite curve with zero tangents.

In matrix form $\mathbf{H}(t)=[t^3\ t^2\ t\ 1]\,M_H\,[\mathbf{P}_0\ \mathbf{P}_1\ \mathbf{m}_0\ \mathbf{m}_1]^T$ with

$$M_H=\begin{bmatrix}2&-2&1&1\\-3&3&-2&-1\\0&0&1&0\\1&0&0&0\end{bmatrix}.$$

### 5.4.2 Tangent scaling

If a segment's parameter interval is $[u_i,u_{i+1}]$ with length $\Delta=u_{i+1}-u_i$, tangents (derivatives with respect to $u$) must be scaled: use $\Delta\cdot\mathbf{m}$ in the unit-parameter formula. Forgetting this causes visible speed pops where segment durations differ.

---

## 5.5 Catmull–Rom Splines

### 5.5.1 Uniform Catmull–Rom

Given a sequence of points $\mathbf{P}_i$ and no tangent data, choose tangents from neighbors (a *finite difference*): $\mathbf{m}_i=\tfrac12(\mathbf{P}_{i+1}-\mathbf{P}_{i-1})$. Plug into Hermite on $[\mathbf{P}_i,\mathbf{P}_{i+1}]$ with $t\in[0,1]$:

$$
\mathbf{C}(t)=\tfrac12\begin{bmatrix}t^3&t^2&t&1\end{bmatrix}\begin{bmatrix}-1&3&-3&1\\2&-5&4&-1\\-1&0&1&0\\0&2&0&0\end{bmatrix}\begin{bmatrix}\mathbf{P}_{i-1}\\\mathbf{P}_i\\\mathbf{P}_{i+1}\\\mathbf{P}_{i+2}\end{bmatrix}.
$$

It **interpolates** all points, is $C^1$ globally and has local support (a point influences 4 segments). It does not guarantee no overshoot or loops.

### 5.5.2 Parameterization problem and the $\alpha$-family

Uniform parameterization ignores spacing: if $\mathbf{P}_{i+1}$ is far from $\mathbf{P}_i$ but $\mathbf{P}_{i+2}$ is near, the curve overshoots or forms cusps/loops. The general **Barry–Goldman** formulation uses knots

$$t_{i+1}=t_i+\lVert\mathbf{P}_{i+1}-\mathbf{P}_i\rVert^{\alpha},$$

- $\alpha=0$: **uniform** (the matrix form above).
- $\alpha=\tfrac12$: **centripetal** — proven (Yuksel et al.) to produce no cusps or self-intersections inside a segment.
- $\alpha=1$: **chordal** — arc-length-like knots, avoids overshoot but can look "tight" at sharp corners.

### 5.5.3 Non-uniform tangent derivation

With non-uniform knots, the tangent at $\mathbf{P}_i$ that keeps $C^1$ is

$$\mathbf{m}_i=\frac{\mathbf{P}_i-\mathbf{P}_{i-1}}{t_i-t_{i-1}}-\frac{\mathbf{P}_{i+1}-\mathbf{P}_{i-1}}{t_{i+1}-t_{i-1}}+\frac{\mathbf{P}_{i+1}-\mathbf{P}_i}{t_{i+1}-t_i}.$$

Derivation sketch: $\mathbf{m}_i$ is the derivative at $t_i$ of the quadratic through three points. The Lagrange quadratic through $(t_{i-1},\mathbf P_{i-1}),(t_i,\mathbf P_i),(t_{i+1},\mathbf P_{i+1})$ differentiated at $t_i$ gives exactly the above after simplification. When knots are uniform ($\Delta=1$) it reduces to $\tfrac12(\mathbf{P}_{i+1}-\mathbf{P}_{i-1})$ ✓. The segment is then Hermite with tangents scaled by $(t_{i+1}-t_i)$.

### 5.5.4 Worked example

Points $\mathbf P_0=(0,0)$, $\mathbf P_1=(1,0)$, $\mathbf P_2=(2,1)$, $\mathbf P_3=(3,1)$. Segment $\mathbf P_1\to\mathbf P_2$, uniform: $\mathbf m_1=\tfrac12(\mathbf P_2-\mathbf P_0)=(1,0.5)$, $\mathbf m_2=\tfrac12(\mathbf P_3-\mathbf P_1)=(1,0.5)$. At $t=0.5$: $h_{00}=h_{01}=0.5$, $h_{10}=0.125$, $h_{11}=-0.125$:
$$\mathbf C=0.5(1,0)+0.125(1,0.5)+0.5(2,1)-0.125(1,0.5)=(1.5,0.5).$$
The midpoint is the average of the endpoints because the end tangents are equal (symmetric).

### 5.5.5 In `tycho_geometry`

`@tgeo.catmull_rom_chain` evaluates a chain of Catmull–Rom segments through control points (with the first and last duplicated/reflected as phantom endpoints) and returns a sampled polyline:

```moonbit
let pts : Array[@tmath.Vec3] = [
  @tmath.Vec3::new(0.0, 0.0, 0.0),
  @tmath.Vec3::new(1.0, 0.0, 0.0),
  @tmath.Vec3::new(2.0, 1.0, 0.0),
  @tmath.Vec3::new(3.0, 1.0, 0.0),
]
let samples = @tgeo.catmull_rom_chain(pts, 16) // 16 samples per span
```

::: warning Phantom endpoints
The end spans need a point before $\mathbf P_0$ and after $\mathbf P_n$. Common choices: duplicate the endpoint (zero-ish tangent) or reflect ($\mathbf P_{-1}=2\mathbf P_0-\mathbf P_1$, "natural" end). Check which your chain uses before relying on end tangents.
:::

---

## 5.6 Bézier Curves

### 5.6.1 Bernstein polynomials

$$B_{i,n}(t)=\binom{n}{i}t^i(1-t)^{n-i},\qquad i=0,\dots,n.$$

Properties: non-negative on $[0,1]$; partition of unity (binomial theorem: $\sum_iB_{i,n}=(t+(1-t))^n=1$); symmetry $B_{i,n}(t)=B_{n-i,n}(1-t)$; $B_{i,n}$ peaks at $t=i/n$; recurrence $B_{i,n}=(1-t)B_{i,n-1}+tB_{i-1,n-1}$.

A **Bézier curve** of degree $n$ with control points $\mathbf{P}_0..\mathbf{P}_n$:

$$\mathbf{B}(t)=\sum_{i=0}^n\mathbf{P}_i\,B_{i,n}(t).$$

**Properties**: endpoint interpolation ($\mathbf B(0)=\mathbf P_0$, $\mathbf B(1)=\mathbf P_n$); tangents at ends along first/last edges; **convex hull** (non-negative partition-of-unity weights); **variation diminishing** (a line crosses the curve no more often than the control polygon); affine invariance (transform the control points = transform the curve).

Cubic case ($n=3$):

$$\mathbf B(t)=(1-t)^3\mathbf P_0+3t(1-t)^2\mathbf P_1+3t^2(1-t)\mathbf P_2+t^3\mathbf P_3.$$

Relation to Hermite: $\mathbf m_0=3(\mathbf P_1-\mathbf P_0)$, $\mathbf m_1=3(\mathbf P_3-\mathbf P_2)$. Hence a Catmull–Rom segment converts to Bézier by $\mathbf P_1^B=\mathbf P_i+\mathbf m_i/3$, $\mathbf P_2^B=\mathbf P_{i+1}-\mathbf m_{i+1}/3$.

### 5.6.2 De Casteljau algorithm

Repeated linear interpolation:

$$\mathbf P_i^{(0)}=\mathbf P_i,\qquad\mathbf P_i^{(r)}(t)=(1-t)\mathbf P_i^{(r-1)}+t\,\mathbf P_{i+1}^{(r-1)},\quad r=1..n,$$

and $\mathbf B(t)=\mathbf P_0^{(n)}$. Proof by induction using the Bernstein recurrence. Geometrically: cut each polygon edge at ratio $t$, connect the cut points, repeat.

```
 P1 ________ P2          t = 0.5, cubic:
   /\      /\            level 0:  P0  P1  P2  P3
  /  \    /  \           level 1:   a   b   c
 /    \  /    \          level 2:     d   e
P0     \/      P3        level 3:       B(0.5)
```

It is numerically stable (only convex combinations), and costs $O(n^2)$.

**Numeric example**: $\mathbf P=(0,0),(0,2),(2,2),(2,0)$ (an arch), $t=\tfrac12$:
level 1: $(0,1),(1,2),(2,1)$; level 2: $(0.5,1.5),(1.5,1.5)$; level 3: $(1,1.5)$. Check with Bernstein: $\tfrac18(0,0)+\tfrac38(0,2)+\tfrac38(2,2)+\tfrac18(2,0)=(1,1.5)$ ✓.

### 5.6.3 Subdivision

The intermediate points are the control points of the two halves. The left curve $[0,t]$ has control points $\mathbf P_0^{(0)},\mathbf P_0^{(1)},\dots,\mathbf P_0^{(n)}$; the right curve $[t,1]$ has $\mathbf P_0^{(n)},\mathbf P_1^{(n-1)},\dots,\mathbf P_n^{(0)}$. In the example above: left $=\{(0,0),(0,1),(0.5,1.5),(1,1.5)\}$, right $=\{(1,1.5),(1.5,1.5),(2,1),(2,0)\}$. Recursive subdivision until a flatness tolerance is met is the standard way to rasterize/tessellate Béziers adaptively:

$$\text{flat}\iff\max_i\operatorname{dist}(\mathbf P_i,\overline{\mathbf P_0\mathbf P_n})<\varepsilon.$$

### 5.6.4 Derivatives

$$\mathbf B'(t)=n\sum_{i=0}^{n-1}(\mathbf P_{i+1}-\mathbf P_i)B_{i,n-1}(t).$$

The derivative is a degree-$(n-1)$ Bézier whose control points are the scaled *forward differences* $\mathbf Q_i=n(\mathbf P_{i+1}-\mathbf P_i)$ (the hodograph). Proof: differentiate $B_{i,n}$: $B_{i,n}'=n(B_{i-1,n-1}-B_{i,n-1})$, then collect terms. End values: $\mathbf B'(0)=n(\mathbf P_1-\mathbf P_0)$ ✓.

### 5.6.5 Degree elevation

A degree-$n$ curve can be expressed exactly in degree $n+1$ (same curve, more control freedom). Multiply by $1=(1-t)+t$:

$$\mathbf P_i^{*}=\frac{i}{n+1}\mathbf P_{i-1}+\Big(1-\frac{i}{n+1}\Big)\mathbf P_i,\qquad i=0..n+1.$$

Example: quadratic $(0,0),(1,2),(2,0)$ → cubic: $\mathbf P_0^*=(0,0)$, $\mathbf P_1^*=\tfrac13(0,0)+\tfrac23(1,2)=(0.667,1.333)$, $\mathbf P_2^*=\tfrac23(1,2)+\tfrac13(2,0)=(1.333,1.333)$, $\mathbf P_3^*=(2,0)$. Elevation is required to join curves of different degrees and to build ruled/lofted surfaces with compatible bases. Repeated elevation makes the control polygon converge to the curve.

### 5.6.6 Limits of single Béziers

High degree = global influence and numerical cost. In practice compose many cubic segments with $G^1$/$C^1$ joins (collinear, equal-length tangent control points for $C^1$). B-splines (next) get the continuity automatically.

---

## 5.7 B-Splines

### 5.7.1 Knot vectors

A B-spline of degree $p$ with $n+1$ control points $\mathbf P_0..\mathbf P_n$ uses a non-decreasing **knot vector** $U=\{u_0,\dots,u_m\}$ with $m=n+p+1$:

$$\mathbf C(u)=\sum_{i=0}^nN_{i,p}(u)\,\mathbf P_i,\quad u\in[u_p,u_{n+1}].$$

### 5.7.2 Cox–de Boor recursion

$$N_{i,0}(u)=\begin{cases}1&u_i\le u<u_{i+1}\\0&\text{otherwise}\end{cases},$$

$$N_{i,p}(u)=\frac{u-u_i}{u_{i+p}-u_i}N_{i,p-1}(u)+\frac{u_{i+p+1}-u}{u_{i+p+1}-u_{i+1}}N_{i+1,p-1}(u),$$

with the convention $0/0=0$. Intuition: $N_{i,p}$ is a blend of two lower-degree functions with linear ramps up and down — a convolution-like smoothing that raises smoothness by one with each degree.

**Properties**: non-negative; **local support** $N_{i,p}\ne0$ only on $[u_i,u_{i+p+1})$; partition of unity on the valid domain; at a knot of multiplicity $k$ the continuity is $C^{p-k}$; at most $p+1$ basis functions are non-zero on any span.

**Worked example** — quadratic ($p=2$) uniform knots $U=\{0,1,2,3,4,5\}$, basis $N_{0,2}$ on $[0,3)$. For $u\in[0,1)$: $N_{0,2}=\tfrac{u^2}{2}$; $u\in[1,2)$: $\tfrac{-2u^2+6u-3}{2}$; $u\in[2,3)$: $\tfrac{(3-u)^2}{2}$. At $u=1.5$: $\tfrac{-4.5+9-3}{2}=0.75$. Hmm — not quite: $N_{0,2}(1.5)=0.75$ and $N_{1,2}(1.5)=0.125$? Check by shifting: all uniform basis functions are translates, so at $u=1.5$ the three active ones are $N_{0,2}(1.5)=0.75$, $N_{-1,2}(1.5)=N_{0,2}(2.5)=0.125$, $N_{1,2}(1.5)=N_{0,2}(0.5)=0.125$; the sum is $1.0$ ✓.

### 5.7.3 Clamped (open uniform) knots

To make the curve start at $\mathbf P_0$ and end at $\mathbf P_n$ repeat the first and last knots $p+1$ times:

$$U=\{\underbrace{0,\dots,0}_{p+1},u_{p+1},\dots,u_{m-p-1},\underbrace{1,\dots,1}_{p+1}\}.$$

A clamped B-spline with no interior knots is exactly a Bézier curve. Interior knots of multiplicity $p$ create a $C^0$ corner that passes through a control point.

### 5.7.4 Evaluation and the `KnotVector` API

Efficient evaluation (Piegl & Tiller, *The NURBS Book*):

1. `find_span(u)` — binary search for $i$ with $u_i\le u<u_{i+1}$ (clamping $u=u_{\max}$ to the last non-empty span).
2. `basis_funs(span, u)` — compute the $p+1$ non-zero $N_{i,p}$ in $O(p^2)$ with the triangular Cox–de Boor scheme (stable, no division by zero except guarded).
3. Dot with $p+1$ control points.
4. `ders_basis_funs(span, u, k)` — values and derivatives up to order $k$.

```moonbit
// degree 3, 6 control points: clamped uniform knots
let kv = @nurbs.KnotVector::clamped_uniform(6, 3)
let span = kv.find_span(0.4)
let n = kv.basis_funs(span, 0.4)            // 4 non-zero basis values
let d = kv.ders_basis_funs(span, 0.4, 2)   // N, N', N''
```

Generic curve over any vector type `V` (scalars, `Vec2`, `Vec3`, colors, quaternions-as-vec4):

```moonbit
let spline = @nurbs.BSpline::new(3, kv, ctrl_points) // BSpline[Vec3]
let p = spline.eval(0.4)
```

### 5.7.5 Derivative of a B-spline

$$\mathbf C'(u)=\sum_{i=0}^{n-1}N_{i+1,p-1}(u)\,\mathbf Q_i,\qquad\mathbf Q_i=\frac{p}{u_{i+p+1}-u_{i+1}}(\mathbf P_{i+1}-\mathbf P_i)$$

on the knot vector with first and last knots removed. NURBS code uses `ders_basis_funs` instead of constructing the hodograph.

### 5.7.6 Knot insertion (Boehm)

Insert $\bar u\in[u_k,u_{k+1})$ without changing the curve: new control points $\mathbf Q_i=\alpha_i\mathbf P_i+(1-\alpha_i)\mathbf P_{i-1}$ with

$$\alpha_i=\begin{cases}1&i\le k-p\\\dfrac{\bar u-u_i}{u_{i+p}-u_i}&k-p+1\le i\le k\\0&i\ge k+1\end{cases}.$$

Inserting a knot $p$ times at a parameter splits the curve into Bézier pieces — an alternative to de Casteljau. Knot insertion refines the control polygon (it converges to the curve) and enables local editing and splitting.

---

## 5.8 NURBS: Rational B-Splines

### 5.8.1 Homogeneous projection

Polynomials cannot represent circles exactly. A **NURBS** curve is a B-spline in 4D homogeneous coordinates, projected back to 3D by dividing by $w$:

$$\mathbf C^w(u)=\sum_iN_{i,p}(u)\,(w_i\mathbf P_i,\ w_i),\qquad\mathbf C(u)=\frac{\sum_iN_{i,p}(u)\,w_i\mathbf P_i}{\sum_iN_{i,p}(u)\,w_i}.$$

Equivalently, with the **rational basis** $R_{i,p}(u)=\dfrac{N_{i,p}w_i}{\sum_jN_{j,p}w_j}$, $\mathbf C=\sum R_{i,p}\mathbf P_i$. The $R_{i,p}$ keep partition of unity and non-negativity. Setting all $w_i=1$ recovers B-splines. Increasing $w_i$ pulls the curve toward $\mathbf P_i$. The perspective-division idea is the same as in Chapter 3: NURBS are to splines what the projective transform is to affine ones, and they are therefore **invariant under perspective projection** of the control points.

### 5.8.2 Rational derivative

With $\mathbf A(u)=\sum N_iw_i\mathbf P_i$ and $W(u)=\sum N_iw_i$, $\mathbf C=\mathbf A/W$, so

$$\mathbf C'=\frac{\mathbf A'-W'\mathbf C}{W}.$$

Higher derivatives follow the same recurrence (`NurbsCurve3` computes these from homogeneous derivatives).

### 5.8.3 Exact circle — worked example

A quarter circle of radius 1 is a rational quadratic Bézier with

$$\mathbf P_0=(1,0),\ \mathbf P_1=(1,1),\ \mathbf P_2=(0,1),\quad w=(1,\ \cos\tfrac\pi4,\ 1)=(1,\ \tfrac{\sqrt2}2,\ 1).$$

Verify at $t=\tfrac12$: $B_{i,2}=(\tfrac14,\tfrac12,\tfrac14)$. Numerator: $\tfrac14(1,0)+\tfrac12\cdot0.7071(1,1)+\tfrac14(0,1)=(0.25+0.3536,\ 0.3536+0.25)=(0.6036,0.6036)$. Denominator: $\tfrac14+\tfrac12\cdot0.7071+\tfrac14=0.8536$. Point $=(0.7071,0.7071)$, radius $=1.0000$ ✓ — exactly on the circle at $45^\circ$.

General rule: for an arc of angle $2\alpha\le\pi$ the middle weight is $\cos\alpha$ with the middle control point at the intersection of end tangents. A full circle uses 9 control points (four quarter arcs; knots $\{0,0,0,\tfrac14,\tfrac14,\tfrac12,\tfrac12,\tfrac34,\tfrac34,1,1,1\}$) with weights $1,\tfrac{\sqrt2}2,1,\tfrac{\sqrt2}2,1,\dots$. Note that the parametrization is not uniform in angle (rational curves can't be); only the shape is exact.

```moonbit
let pts = [
  @tmath.Vec3::new(1.0, 0.0, 0.0),
  @tmath.Vec3::new(1.0, 1.0, 0.0),
  @tmath.Vec3::new(0.0, 1.0, 0.0),
]
let w = [1.0, 0.70710678, 1.0]
let arc = @nurbs.NurbsCurve3::new(2, kv, pts, w)
let mid = arc.point_at(0.5) // ≈ (0.7071, 0.7071, 0)
```

### 5.8.4 Building NURBS curves with the API

| Constructor / method | Purpose |
|---|---|
| `NurbsCurve3::from_points(pts, degree)` | Control points → clamped uniform curve (approximating, not interpolating) |
| `NurbsCurve3::interpolate(pts, degree)` | Global interpolation: solve the linear system $\sum N_j(\bar u_k)\mathbf P_j=\mathbf Q_k$ with chord-length parameters $\bar u_k$ |
| `NurbsCurve3::fit(pts, degree, n_ctrl)` | Least-squares approximation with fewer control points than data |
| `curve.point_at(u)` | Evaluate $\mathbf C(u)$ |
| `curve.derivatives(u, k)` | $\mathbf C(u),\mathbf C'(u),\dots$ |
| `curve.arc_length()` | Numerical integral of speed (Section 5.9) |
| `curve.insert_knot(u)` | Boehm insertion, shape-preserving |
| `curve.degree_elevate(t)` | Raise degree by $t$ without shape change |

**Interpolation** solves a banded linear system: given points $\mathbf Q_0..\mathbf Q_n$ with parameters $\bar u_k$ (chord-length: $\bar u_k=\bar u_{k-1}+\lVert\mathbf Q_k-\mathbf Q_{k-1}\rVert/L$) and knots obtained by *averaging* $u_{j+p}=\tfrac1p\sum_{i=j}^{j+p-1}\bar u_i$ (this guarantees the Schoenberg–Whitney condition so the matrix is non-singular).

**Fit** minimizes $\sum_k\lVert\mathbf Q_k-\mathbf C(\bar u_k)\rVert^2$ with endpoints fixed, via the normal equations $N^TN\,\mathbf P=N^T\mathbf Q$ — smoother and cheaper for noisy data (e.g. mouse strokes).

```moonbit
let samples : Array[@tmath.Vec3] = load_points()
let through = @nurbs.NurbsCurve3::interpolate(samples, 3) // passes through all
let smooth = @nurbs.NurbsCurve3::fit(samples, 3, 8)       // 8 control points
```

::: tip Interpolating vs approximating
Use `interpolate` for authored waypoints (must pass through), `fit` for noisy or dense data, and `from_points` when the points are *control* points in a modeling tool.
:::

---

## 5.9 Arc Length and Reparametrization

### 5.9.1 Arc length

$$s(u)=\int_a^u\lVert\mathbf C'(\xi)\rVert\,d\xi.$$

No closed form for cubic curves; use Gauss–Legendre quadrature per span (a 5-point rule is accurate for typical cubic speeds), or adaptive Simpson. The total length is $s(b)$ and `NurbsCurve3::arc_length` returns it.

### 5.9.2 Constant-speed motion

Moving a camera with $u=vt$ yields varying physical speed $\lVert\mathbf C'\rVert v$ — sudden speed changes where control points are dense. To move at constant speed, invert $s(u)$:

1. Build a table $(u_k,s_k)$ by sampling $s$ at $N$ parameters.
2. For a requested distance $s^*$, binary-search the table and linearly interpolate $u$ (or refine with Newton: $u\leftarrow u-\dfrac{s(u)-s^*}{\lVert\mathbf C'(u)\rVert}$, which converges quadratically because $ds/du=\lVert\mathbf C'\rVert$).

```moonbit
fn param_at_length(table : Array[(Float, Float)], s : Float) -> Float {
  // table sorted by length; binary search + lerp
  let mut lo = 0
  let mut hi = table.length() - 1
  while hi - lo > 1 {
    let mid = (lo + hi) / 2
    if table[mid].1 <= s { lo = mid } else { hi = mid }
  }
  let (u0, s0) = table[lo]
  let (u1, s1) = table[hi]
  @tmath.lerp_f(u0, u1, (s - s0) / (s1 - s0))
}
```

### 5.9.3 Curvature

$$\kappa(u)=\frac{\lVert\mathbf C'\times\mathbf C''\rVert}{\lVert\mathbf C'\rVert^3},$$

and the radius of curvature $1/\kappa$. For a circle of radius $r$, $\kappa=1/r$. Useful for slowing a vehicle on tight turns and for adaptive tessellation.

---

## 5.10 Frames Along a Curve

Tube meshes, ribbons, roads and camera rails need an orthonormal frame $(\mathbf T,\mathbf N,\mathbf B)$ at each sample.

### 5.10.1 Frenet–Serret frame

$$\mathbf T=\frac{\mathbf C'}{\lVert\mathbf C'\rVert},\qquad\mathbf B=\frac{\mathbf C'\times\mathbf C''}{\lVert\mathbf C'\times\mathbf C''\rVert},\qquad\mathbf N=\mathbf B\times\mathbf T.$$

The Frenet equations: $\mathbf T'=\kappa\mathbf N$, $\mathbf N'=-\kappa\mathbf T+\tau\mathbf B$, $\mathbf B'=-\tau\mathbf N$ (arc-length derivatives), where $\tau$ is torsion.

**Problems**:

- **Undefined at inflection points / straight segments** where $\mathbf C''\parallel\mathbf C'$ ($\kappa=0$): $\mathbf B$ is $0/0$.
- **Sudden 180° flips** of $\mathbf N$ when $\mathbf C''$ passes through the tangent line.
- **Unwanted twist**: the frame rotates about $\mathbf T$ at rate $\tau$ even when the curve is merely bending.

Result: a tube swept with a Frenet frame visibly twists or flips.

### 5.10.2 Rotation-minimizing frames (RMF)

We want $\mathbf N,\mathbf B$ to have **zero angular velocity about $\mathbf T$**: only the minimum rotation that carries $\mathbf T_i$ to $\mathbf T_{i+1}$. This is the swing without twist of Chapter 4: the **double reflection method** (Wang et al. 2008) does it with two reflections.

Given frame $(\mathbf T_i,\mathbf R_i)$ at $\mathbf x_i$ ($\mathbf R$ = a normal), and next point $\mathbf x_{i+1}$, $\mathbf T_{i+1}$:

1. $\mathbf v_1=\mathbf x_{i+1}-\mathbf x_i$, $c_1=\mathbf v_1\cdot\mathbf v_1$.
2. $\mathbf r_i^L=\mathbf R_i-\tfrac{2}{c_1}(\mathbf v_1\cdot\mathbf R_i)\mathbf v_1$ (reflect the normal in the bisector plane of the chord).
3. $\mathbf t_i^L=\mathbf T_i-\tfrac2{c_1}(\mathbf v_1\cdot\mathbf T_i)\mathbf v_1$.
4. $\mathbf v_2=\mathbf T_{i+1}-\mathbf t_i^L$, $c_2=\mathbf v_2\cdot\mathbf v_2$.
5. $\mathbf R_{i+1}=\mathbf r_i^L-\tfrac2{c_2}(\mathbf v_2\cdot\mathbf r_i^L)\mathbf v_2$, $\mathbf S_{i+1}=\mathbf T_{i+1}\times\mathbf R_{i+1}$.

It is a third-order accurate approximation of the true RMF, needs only positions and tangents (no $\mathbf C''$) and has no singularities. Equivalent formulation: $\mathbf q_{i+1}=\texttt{from\_rotation\_arc}(\mathbf T_i,\mathbf T_{i+1})\,\mathbf q_i$ — transport the frame by the shortest-arc quaternion each step.

```moonbit
fn transport(n : @tmath.Vec3, t0 : @tmath.Vec3, t1 : @tmath.Vec3) -> @tmath.Vec3 {
  @tmath.Quat::from_rotation_arc(t0, t1).mul_vec3(n)
}
```

::: warning Closed curves
RMFs accumulate a net twist (holonomy) after one loop, so the final frame will not match the initial one. Distribute the residual twist angle evenly along the curve (rotate each frame by $-\phi\,s_i/L$ about $\mathbf T_i$) before closing a tube mesh.
:::

`nurbs_mesh` sweeps use RMFs (via arc-shortest rotations) to avoid Frenet flips; `NurbsSurface3::sweep` takes a profile and a trajectory and orients the profile with such a frame.

---

## 5.11 Surfaces

### 5.11.1 Tensor-product surfaces

A **tensor-product** surface blends a grid of control points with products of univariate bases:

$$\mathbf S(u,v)=\sum_{i=0}^m\sum_{j=0}^nB_i(u)\,B_j(v)\,\mathbf P_{ij}.$$

Fix $v$ → an *iso-curve* in $u$ (and vice versa). Evaluation = evaluate rows into a curve, then evaluate that curve.

### 5.11.2 Bilinear patch

With four corners ($m=n=1$): $\mathbf S(u,v)=(1-u)(1-v)\mathbf P_{00}+u(1-v)\mathbf P_{10}+(1-u)v\mathbf P_{01}+uv\mathbf P_{11}$. If the corners aren't coplanar it is a hyperbolic paraboloid (a ruled surface; every iso-line is straight).

### 5.11.3 Bicubic Bézier patch

$16$ control points, $\mathbf S(u,v)=\sum_{i=0}^3\sum_{j=0}^3B_{i,3}(u)B_{j,3}(v)\mathbf P_{ij}$. Corners are interpolated, edges are the cubic Béziers of the boundary rows/columns, and the four central points shape the interior (the "twist" terms). Joining patches with $G^1$ needs co-linear control point triples across the shared boundary. The Utah teapot is 32 such patches.

### 5.11.4 NURBS surfaces

Rational tensor product:

$$\mathbf S(u,v)=\frac{\sum_i\sum_jN_{i,p}(u)N_{j,q}(v)\,w_{ij}\mathbf P_{ij}}{\sum_i\sum_jN_{i,p}(u)N_{j,q}(v)\,w_{ij}}.$$

Two knot vectors $U,V$ and a weight per control point. Exact quadrics: a **surface of revolution** of a rational profile about an axis (profile × circle weights) gives exact spheres, cylinders, cones and tori.

### 5.11.5 Surface normals

Partial derivatives span the tangent plane:

$$\mathbf S_u=\frac{\partial\mathbf S}{\partial u},\quad\mathbf S_v=\frac{\partial\mathbf S}{\partial v},\qquad\mathbf n=\frac{\mathbf S_u\times\mathbf S_v}{\lVert\mathbf S_u\times\mathbf S_v\rVert}.$$

**Degenerate points**: where $\mathbf S_u\times\mathbf S_v=0$ — poles of a sphere of revolution, collapsed patch edges (a cone tip). Fall back to a neighboring sample or to the profile normal. The orientation of $\mathbf n$ follows the parameter orientation: swapping $u,v$ flips it.

For bicubic Bézier, $\mathbf S_u$ is a $(3\times3)$-by-$4$ patch with control points $3(\mathbf P_{i+1,j}-\mathbf P_{ij})$ — the surface hodograph.

### 5.11.6 `NurbsSurface3` constructors

| Method | Construction | Math |
|---|---|---|
| `extrude(profile, dir)` | translate a curve along a vector | $\mathbf S(u,v)=\mathbf C(u)+v\,\mathbf d$ (degree 1 in $v$) |
| `revolve(profile, axis, angle)` | rotate a curve about an axis | exact rational arcs (weights $\cos\tfrac\theta2$ per segment) |
| `sweep(profile, trajectory)` | profile moved along a path with a frame | $\mathbf S=\mathbf T(v)+R(v)\mathbf C(u)$; $R$ from an RMF |
| `loft(curves)` | skin through a set of section curves | interpolate across sections in $v$ (compatible degree/knots required — elevate & insert knots first) |
| `tessellate(nu, nv)` | sample to a triangle mesh | evaluate position+normal on a grid; two triangles per cell |

```moonbit
let profile = @nurbs.NurbsCurve3::interpolate(section_pts, 3)
let vase = @nurbs.NurbsSurface3::revolve(profile, @tmath.Vec3::unit_y(), @tmath.TAU)
let mesh = vase.tessellate(64, 32) // positions, normals, uvs, indices
```

::: tip Choosing tessellation density
Choose $(n_u,n_v)$ per patch from curvature or screen-space size: a sample spacing of $h$ gives a chordal error of about $\kappa h^2/8$, so halving $h$ cuts the error 4×.
:::

---

## 5.12 Choosing the Right Tool

| Need | Use | Why |
|---|---|---|
| Ease a UI value | `smoothstep` / smootherstep | zero end-slope |
| Blend two values | `lerp_f`, `Vec3::lerp` | simplest |
| Path through waypoints, no tangents | Catmull–Rom (centripetal) | interpolates, local, $C^1$ |
| Authoring shape | Bézier / B-spline | convex hull, predictable |
| Exact circles/conics, CAD | NURBS | rational |
| Orientation keyframes | `slerp`, squad | $S^3$ geometry (Ch. 4) |
| Constant-speed travel | arc-length table | reparametrize |
| Tubes/sweeps | RMF | no flips or twist |

---

## 5.13 Summary

- Parametric curves are analyzed through tangent, speed, curvature and $C^k/G^k$ continuity.
- `lerp` is degree 1; smoothstep $3t^2-2t^3$ (and smootherstep $6t^5-15t^4+10t^3$) add zero end-derivatives and are the Hermite curve with zero tangents.
- Hermite bases $h_{00},h_{10},h_{01},h_{11}$ follow from four end constraints; Catmull–Rom picks tangents $\tfrac12(\mathbf P_{i+1}-\mathbf P_{i-1})$; the centripetal $\alpha=\tfrac12$ variant avoids cusps.
- Bézier curves use Bernstein polynomials, evaluated stably by de Casteljau, subdivided by its intermediate points, differentiated by forward differences, and degree-elevated exactly.
- B-splines add knot vectors, Cox–de Boor recursion, local support and clamping; NURBS add weights through a homogeneous projection and represent circles exactly (middle weight $\cos\tfrac\pi4$ for a quarter arc).
- Arc-length reparametrization gives constant-speed motion; rotation-minimizing frames beat Frenet frames for sweeps.
- Surfaces are tensor products; normals are $\mathbf S_u\times\mathbf S_v$.

---

## 5.14 Exercises

1. **Smoothstep.** Derive the quartic-free cubic $s(t)$ again but with constraints $s(0)=0$, $s(1)=1$, $s'(0)=s'(1)=0$ replaced by $s'(0)=1$, $s'(1)=0$. Plot it and describe where it would be useful (hint: ease-out).
2. **Hermite.** Show that the four Hermite basis functions sum to $h_{00}+h_{01}=1$ and verify the matrix $M_H$ by evaluating $\mathbf H(1)$.
3. **Catmull–Rom.** For $\mathbf P=(0,0),(1,0),(1.1,0),(3,0)$ compute the centripetal knot values, and compare the tangent at $\mathbf P_2$ with uniform CR. Which one overshoots?
4. **De Casteljau.** Evaluate the cubic Bézier $(0,0),(1,3),(3,3),(4,0)$ at $t=0.25$ and subdivide there; list the control points of both halves and verify that the right half evaluated at $0$ equals the left half at $1$.
5. **Degree elevation.** Elevate the cubic of exercise 4 to degree 4 and show the curves coincide at $t=0.5$.
6. **Cox–de Boor.** For the clamped cubic knots $\{0,0,0,0,\tfrac12,1,1,1,1\}$ compute all non-zero basis functions at $u=0.25$ by the triangular scheme and verify they sum to 1.
7. **NURBS circle.** Use middle weight $\cos\tfrac\pi6$ to represent a $120^\circ$ arc of radius 2. Find the middle control point and verify that the midpoint lies at radius 2.
8. **Frames.** Sweep a square profile along a helix $(\cos s,\sin s,0.3s)$ with (a) Frenet and (b) RMF frames; measure the twist of the profile about $\mathbf T$ over one turn. Then do it along a planar curve with an inflection and observe the Frenet flip.
