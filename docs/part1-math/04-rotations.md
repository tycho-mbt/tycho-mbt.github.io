# Chapter 4: Rotations in Depth

> **Modules**: `laplaceliu/tycho_math` (`@tmath.Quat`, `@tmath.Mat3`, `@tmath.EulerOrder`, `@tmath.Transform`), `laplaceliu/tycho_3d` (`@t3d` node transforms, camera controllers).
> **Related**: Chapter 3 (Transformations & Projections), Chapter 5 (rotation-minimizing frames), the `examples/` camera and skeletal-animation demos.

Rotations are the part of 3D math where intuition fails most often. Translation and scale commute and compose additively; rotations do not. Three numbers are *almost* enough to describe an orientation, but no continuous, singularity-free three-number parameterization of $SO(3)$ exists. This chapter derives every common representation from first principles, shows how to convert between them, and maps each idea to a concrete `tycho_math` function.

By the end you will be able to:

- derive the 2D and 3D rotation matrices and explain why they are orthogonal with determinant $+1$;
- explain Euler angles, the six `EulerOrder` variants, and work through a gimbal-lock example numerically;
- derive Rodrigues' formula and the quaternion rotation formula $\mathbf{v}' = \mathbf{q}\mathbf{v}\mathbf{q}^{-1}$;
- convert among matrices, quaternions, axis-angle, and Euler angles;
- derive `slerp`, know when `nlerp` is good enough, and integrate angular velocity without drift.

---

## 4.1 Rotations in the Plane

### 4.1.1 Derivation

Let $\mathbf{p} = (x, y) = r(\cos\phi, \sin\phi)$ be a point at polar angle $\phi$. Rotating it counter-clockwise by $\theta$ about the origin yields a point with the same radius and angle $\phi + \theta$:

$$
\begin{aligned}
x' &= r\cos(\phi+\theta) = r\cos\phi\cos\theta - r\sin\phi\sin\theta = x\cos\theta - y\sin\theta,\\
y' &= r\sin(\phi+\theta) = r\sin\phi\cos\theta + r\cos\phi\sin\theta = x\sin\theta + y\cos\theta.
\end{aligned}
$$

In matrix form (column vectors):

$$
R(\theta) = \begin{bmatrix}\cos\theta & -\sin\theta\\ \sin\theta & \cos\theta\end{bmatrix}.
$$

An equivalent geometric derivation: the columns of $R$ are the images of the basis vectors, $R\mathbf{e}_1 = (\cos\theta, \sin\theta)$ and $R\mathbf{e}_2 = (-\sin\theta, \cos\theta)$. This "columns are the transformed basis" view is the most useful way to build any linear map by hand.

```
        y
        |        R e1 = (cos θ, sin θ)
        |      /
        |    /
        |  /  θ
        |/_________ x
```

### 4.1.2 Properties

1. **Orthogonality**: $R^TR = I$, because the columns are orthonormal: $\cos^2\theta+\sin^2\theta = 1$ and $-\cos\theta\sin\theta + \sin\theta\cos\theta = 0$.
2. **Determinant**: $\det R = \cos^2\theta + \sin^2\theta = 1$ (orientation preserving).
3. **Inverse**: $R(\theta)^{-1} = R(\theta)^T = R(-\theta)$.
4. **Composition**: $R(\alpha)R(\beta) = R(\alpha+\beta)$ — 2D rotations *commute*. This is the last time rotations will be this friendly.

Using the angle-sum identities, property 4 is exactly the cosine/sine addition formulas written as a matrix product.

### 4.1.3 Rotation about an arbitrary point

To rotate about a pivot $\mathbf{c}$: translate the pivot to the origin, rotate, translate back:

$$\mathbf{p}' = R(\theta)(\mathbf{p}-\mathbf{c}) + \mathbf{c}.$$

---

## 4.2 Elementary 3D Rotations

A rotation about a coordinate axis leaves that axis coordinate fixed and applies $R(\theta)$ to the other two. Using the right-handed convention (positive angle is counter-clockwise when looking down the axis toward the origin):

$$
R_x(\theta)=\begin{bmatrix}1&0&0\\0&\cos\theta&-\sin\theta\\0&\sin\theta&\cos\theta\end{bmatrix},\quad
R_y(\theta)=\begin{bmatrix}\cos\theta&0&\sin\theta\\0&1&0\\-\sin\theta&0&\cos\theta\end{bmatrix},\quad
R_z(\theta)=\begin{bmatrix}\cos\theta&-\sin\theta&0\\\sin\theta&\cos\theta&0\\0&0&1\end{bmatrix}.
$$

::: warning The sign flip in $R_y$
$R_y$ looks "backwards" because the cyclic order $x\to y\to z\to x$ makes the pair acted upon by $R_y$ be $(z, x)$, not $(x, z)$. Writing it as the 2D rotation in the $(z,x)$ plane gives the sign you see above.
:::

### 4.2.1 The group $SO(3)$

All 3D rotation matrices satisfy $R^TR = I$ and $\det R = +1$. They form the **special orthogonal group** $SO(3)$. Key facts:

| Property | Statement |
|---|---|
| Closure | $R_1R_2 \in SO(3)$ |
| Inverse | $R^{-1} = R^T$ (no general inversion needed) |
| Non-commutative | $R_xR_y \ne R_yR_x$ in general |
| Dimension | 3 degrees of freedom (9 numbers, 6 constraints) |
| Length preserving | $\lVert R\mathbf{v}\rVert = \lVert\mathbf{v}\rVert$ |

### 4.2.2 Non-commutativity: a numeric example

Take $\mathbf{v} = (1,0,0)$, $A = R_x(90^\circ)$, $B = R_z(90^\circ)$.

- $AB\mathbf{v}$: first $B\mathbf{v} = (0,1,0)$; then $A(0,1,0) = (0,0,1)$.
- $BA\mathbf{v}$: first $A\mathbf{v} = (1,0,0)$; then $B(1,0,0) = (0,1,0)$.

Different results: $(0,0,1)\neq(0,1,0)$. The order of multiplication matters, and with column vectors the *rightmost* matrix acts first.

```moonbit
let rx = @tmath.Quat::from_rotation_x(@tmath.FRAC_PI_2)
let rz = @tmath.Quat::from_rotation_z(@tmath.FRAC_PI_2)
let v = @tmath.Vec3::new(1.0, 0.0, 0.0)
let a = (rx * rz).mul_vec3(v) // (0, 0, 1): rz first, then rx
let b = (rz * rx).mul_vec3(v) // (0, 1, 0): rx first, then rz
```

---

## 4.3 Euler Angles

### 4.3.1 Definition

An **Euler-angle** parameterization writes any rotation as a product of three elementary rotations about coordinate axes. With three angles $(a, b, c)$ and an axis ordering such as $XYZ$:

$$R = R_z(c)\,R_y(b)\,R_x(a)\quad\text{(apply } x \text{ first, then } y\text{, then } z\text{ — extrinsic/fixed axes).}$$

The same product read the other way is the *intrinsic* interpretation: rotate about $z$, then about the *new* $y$, then about the *new* $x$. Extrinsic $XYZ$ equals intrinsic $ZYX$ with angles reversed; this duality is the source of endless convention bugs.

### 4.3.2 The six orders in `tycho_math`

`@tmath.EulerOrder` has six *Tait–Bryan* variants (three distinct axes each):

| Variant | Rotation applied (rightmost first) | Typical use |
|---|---|---|
| `XYZ` | $R_z R_y R_x$ | Generic, DCC tools |
| `XZY` | $R_y R_z R_x$ | Rare |
| `YXZ` | $R_z R_x R_y$ | **FPS/camera**: yaw ($Y$), then pitch ($X$), then roll ($Z$) |
| `YZX` | $R_x R_z R_y$ | Rare |
| `ZXY` | $R_y R_x R_z$ | Aerospace-like with $Z$ up |
| `ZYX` | $R_x R_y R_z$ | Yaw-pitch-roll with $Z$ up |

```moonbit
let q = @tmath.Quat::from_euler(
  @tmath.EulerOrder::YXZ,
  @tmath.to_radians(30.0), // angle about the first axis in the name
  @tmath.to_radians(15.0),
  0.0,
)
```

::: tip Convention checklist
Whenever you import Euler angles from another tool, verify **four** things: (1) axis order, (2) intrinsic vs extrinsic, (3) handedness / up axis, (4) degrees vs radians. Test with a single non-zero angle and a known vector before trusting a pipeline.
:::

### 4.3.3 Why Euler angles are tempting

- Only three numbers; trivially serializable and editable.
- Natural for UI sliders and for yaw/pitch camera control.
- Pitch can be clamped to avoid flipping.

### 4.3.4 Why they are dangerous

- **Gimbal lock** (next section).
- **No uniform interpolation**: lerping the three angles produces a path that is neither shortest nor constant-speed.
- **Non-unique**: $(a,b,c)$ and $(a+\pi, \pi-b, c+\pi)$ represent the same rotation.
- **Order-dependent** composition.

---

## 4.4 Gimbal Lock

### 4.4.1 Derivation

Take order $XYZ$ with $R = R_z(c)R_y(b)R_x(a)$. Set $b = 90^\circ$ so $\cos b = 0$, $\sin b = 1$:

$$
R_y(90^\circ) = \begin{bmatrix}0&0&1\\0&1&0\\-1&0&0\end{bmatrix}.
$$

Compute $R_y(90^\circ)R_x(a)$:

$$
\begin{bmatrix}0&0&1\\0&1&0\\-1&0&0\end{bmatrix}
\begin{bmatrix}1&0&0\\0&\cos a&-\sin a\\0&\sin a&\cos a\end{bmatrix}
=
\begin{bmatrix}0&\sin a&\cos a\\0&\cos a&-\sin a\\-1&0&0\end{bmatrix}.
$$

Now left-multiply by $R_z(c)$:

$$
R = \begin{bmatrix}
0 & \cos c\sin a - \sin c\cos a & \cos c\cos a + \sin c\sin a\\
0 & \sin c\sin a + \cos c\cos a & \sin c\cos a - \cos c \sin a\\
-1&0&0\end{bmatrix}
=\begin{bmatrix}
0&\sin(a-c)&\cos(a-c)\\
0&\cos(a-c)&-\sin(a-c)\\
-1&0&0\end{bmatrix}.
$$

The matrix depends only on the **difference** $a-c$. Two parameters collapsed into one: a degree of freedom is lost, and the mapping $(a,b,c)\mapsto R$ is no longer a local homeomorphism there.

### 4.4.2 Worked numeric example

Let $b = 90^\circ$.

| $a$ | $c$ | $a-c$ | Resulting $R$ |
|---|---|---|---|
| $30^\circ$ | $10^\circ$ | $20^\circ$ | $\begin{bmatrix}0&0.342&0.940\\0&0.940&-0.342\\-1&0&0\end{bmatrix}$ |
| $50^\circ$ | $30^\circ$ | $20^\circ$ | identical |
| $120^\circ$ | $100^\circ$ | $20^\circ$ | identical |

Three different Euler triples produce the same orientation. An animator who wants to "add a little roll ($a$)" can't: increasing $a$ or $c$ spins about the same physical axis.

```
  Before lock (b = 0)           At lock (b = 90°)
  three independent axes        axis x and axis z coincide

      z                              z == x_rotated
      |   y                          |
      |  /                           |_____ y
      | /
      |/____ x
```

### 4.4.3 Extracting angles near the singularity

For $XYZ$ order, $R_{31} = -\sin b$, so $b = \arcsin(-R_{31})$. If $|R_{31}|\approx 1$, the other two angles are ill-conditioned (`atan2` of near-zero values); one conventionally sets $c = 0$ and solves $a$ from $\operatorname{atan2}(R_{12}, R_{22})$. Always clamp the argument of `asin` to $[-1,1]$ to protect against rounding.

::: warning Gimbal lock is not an interpolation bug
It is a topological fact: $SO(3)$ is not homeomorphic to a 3-torus. No 3-parameter chart covers it without singularities (the *hairy-ball* style obstruction). Quaternions escape by using four parameters.
:::

---

## 4.5 Axis-Angle and Rodrigues' Formula

**Euler's rotation theorem**: every rotation in 3D is a rotation by some angle $\theta$ about some fixed axis $\hat{\mathbf{u}}$. This gives a natural 4-number (3 with the angle folded into the length, $\boldsymbol\omega=\theta\hat{\mathbf{u}}$) representation.

### 4.5.1 Derivation of Rodrigues' formula

Rotate $\mathbf{v}$ about unit axis $\hat{\mathbf{u}}$ by $\theta$. Decompose:

$$\mathbf{v} = \mathbf{v}_\parallel + \mathbf{v}_\perp,\qquad \mathbf{v}_\parallel = (\hat{\mathbf{u}}\cdot\mathbf{v})\hat{\mathbf{u}},\quad \mathbf{v}_\perp = \mathbf{v}-\mathbf{v}_\parallel.$$

The parallel part is unchanged. The perpendicular part rotates in the plane perpendicular to $\hat{\mathbf{u}}$. That plane has orthogonal basis $\mathbf{v}_\perp$ and $\mathbf{w} = \hat{\mathbf{u}}\times\mathbf{v}$ (note $\lVert\mathbf{w}\rVert = \lVert\mathbf{v}_\perp\rVert$, since $\hat{\mathbf{u}}\times\mathbf{v}_\parallel = 0$ so $\mathbf{w}=\hat{\mathbf{u}}\times\mathbf{v}_\perp$). The 2D rotation of Section 4.1 gives

$$\mathbf{v}'_\perp = \cos\theta\,\mathbf{v}_\perp + \sin\theta\,\mathbf{w}.$$

Therefore

$$\mathbf{v}' = (\hat{\mathbf{u}}\cdot\mathbf{v})\hat{\mathbf{u}} + \cos\theta\,[\mathbf{v}-(\hat{\mathbf{u}}\cdot\mathbf{v})\hat{\mathbf{u}}] + \sin\theta\,(\hat{\mathbf{u}}\times\mathbf{v}),$$

$$\boxed{\mathbf{v}' = \mathbf{v}\cos\theta + (\hat{\mathbf{u}}\times\mathbf{v})\sin\theta + \hat{\mathbf{u}}(\hat{\mathbf{u}}\cdot\mathbf{v})(1-\cos\theta).}$$

### 4.5.2 Matrix form

Let $[\hat{\mathbf{u}}]_\times$ be the skew-symmetric cross-product matrix

$$
[\hat{\mathbf{u}}]_\times = \begin{bmatrix}0&-u_z&u_y\\u_z&0&-u_x\\-u_y&u_x&0\end{bmatrix},\qquad [\hat{\mathbf{u}}]_\times\mathbf{v} = \hat{\mathbf{u}}\times\mathbf{v}.
$$

Using $\hat{\mathbf{u}}\times(\hat{\mathbf{u}}\times\mathbf{v}) = \hat{\mathbf{u}}(\hat{\mathbf{u}}\cdot\mathbf{v})-\mathbf{v}$, i.e. $[\hat{\mathbf{u}}]_\times^2 = \hat{\mathbf{u}}\hat{\mathbf{u}}^T - I$, we obtain

$$R = I + \sin\theta\,[\hat{\mathbf{u}}]_\times + (1-\cos\theta)\,[\hat{\mathbf{u}}]_\times^2.$$

This is also the matrix exponential $R = \exp(\theta[\hat{\mathbf{u}}]_\times)$ (the Taylor series collapses because $[\hat{\mathbf{u}}]_\times^3 = -[\hat{\mathbf{u}}]_\times$).

### 4.5.3 Worked example

Rotate $\mathbf{v}=(1,0,0)$ by $\theta = 90^\circ$ about $\hat{\mathbf{u}} = (0,0,1)$: $\cos\theta=0$, $\sin\theta=1$, $\hat{\mathbf{u}}\cdot\mathbf{v}=0$, $\hat{\mathbf{u}}\times\mathbf{v} = (0,1,0)$. So $\mathbf{v}' = (0,1,0)$, as expected.

### 4.5.4 Recovering axis and angle from a matrix

From $R = I + \sin\theta[\hat{\mathbf{u}}]_\times + (1-\cos\theta)[\hat{\mathbf{u}}]_\times^2$:

- Trace: $\operatorname{tr}R = 1 + 2\cos\theta \Rightarrow \theta = \arccos\frac{\operatorname{tr}R - 1}{2}$.
- Antisymmetric part: $R - R^T = 2\sin\theta[\hat{\mathbf{u}}]_\times$, so $\hat{\mathbf{u}} = \frac{1}{2\sin\theta}(R_{32}-R_{23},\,R_{13}-R_{31},\,R_{21}-R_{12})$.
- Singular cases: $\theta\approx 0$ (axis arbitrary) and $\theta\approx\pi$ (antisymmetric part vanishes; use the symmetric part $R+R^T = 2\hat{\mathbf{u}}\hat{\mathbf{u}}^T + 2\cos\theta(I-\hat{\mathbf{u}}\hat{\mathbf{u}}^T)$).

```moonbit
let q = @tmath.Quat::from_axis_angle(@tmath.Vec3::unit_z(), @tmath.FRAC_PI_2)
let (axis, angle) = q.to_axis_angle() // ((0,0,1), π/2)
```

`Quat::from_axis_angle` expects a **unit** axis; normalize user input first.

---

## 4.6 Quaternion Algebra

### 4.6.1 Definition

A **quaternion** is $\mathbf{q} = w + x\mathbf{i} + y\mathbf{j} + z\mathbf{k}$ with

$$\mathbf{i}^2=\mathbf{j}^2=\mathbf{k}^2=\mathbf{ijk}=-1,\qquad \mathbf{ij}=\mathbf{k},\ \mathbf{jk}=\mathbf{i},\ \mathbf{ki}=\mathbf{j},\ \mathbf{ji}=-\mathbf{k}\text{ etc.}$$

Write $\mathbf{q}=(\mathbf{v}, w)$ with vector part $\mathbf{v}=(x,y,z)$ and scalar part $w$. `Quat` stores components in the order `(x, y, z, w)` (see `Quat::from_xyzw`).

### 4.6.2 The Hamilton product

Expanding the product with the relations above yields the compact form

$$\mathbf{q}_1\mathbf{q}_2 = (w_1\mathbf{v}_2 + w_2\mathbf{v}_1 + \mathbf{v}_1\times\mathbf{v}_2,\ \ w_1w_2 - \mathbf{v}_1\cdot\mathbf{v}_2).$$

The cross-product term makes it **non-commutative**; it is associative. Component form:

$$
\begin{aligned}
w &= w_1w_2 - x_1x_2 - y_1y_2 - z_1z_2\\
x &= w_1x_2 + x_1w_2 + y_1z_2 - z_1y_2\\
y &= w_1y_2 - x_1z_2 + y_1w_2 + z_1x_2\\
z &= w_1z_2 + x_1y_2 - y_1x_2 + z_1w_2
\end{aligned}
$$

### 4.6.3 Conjugate, norm, inverse

| Operation | Definition | API |
|---|---|---|
| Conjugate | $\mathbf{q}^*=(-\mathbf{v},w)$ | `q.conjugate()` |
| Norm$^2$ | $\mathbf{q}\mathbf{q}^*=w^2+x^2+y^2+z^2$ | `q.length_sq()` |
| Norm | $\lVert\mathbf{q}\rVert=\sqrt{\mathbf{q}\mathbf{q}^*}$ | `q.length()` |
| Inverse | $\mathbf{q}^{-1}=\mathbf{q}^*/\lVert\mathbf{q}\rVert^2$ | `q.inverse()` |
| Normalize | $\mathbf{q}/\lVert\mathbf{q}\rVert$ | `q.normalize()` |

Verify: $\mathbf{q}\mathbf{q}^* = (w\cdot(-\mathbf{v}) + w\mathbf{v} + \mathbf{v}\times(-\mathbf{v}),\ w^2+\mathbf{v}\cdot\mathbf{v}) = (\mathbf{0},\lVert\mathbf{q}\rVert^2)$. Also $(\mathbf{q}_1\mathbf{q}_2)^* = \mathbf{q}_2^*\mathbf{q}_1^*$ and $\lVert\mathbf{q}_1\mathbf{q}_2\rVert = \lVert\mathbf{q}_1\rVert\lVert\mathbf{q}_2\rVert$. For unit quaternions the inverse equals the conjugate — a free inversion.

### 4.6.4 Unit quaternions as rotations

Set $\mathbf{q} = (\sin\tfrac\theta2\,\hat{\mathbf{u}},\ \cos\tfrac\theta2)$. Then $\lVert\mathbf{q}\rVert=1$ automatically. Unit quaternions form the 3-sphere $S^3\subset\mathbb{R}^4$ — a smooth, singularity-free manifold.

### 4.6.5 Derivation of $\mathbf{v}'=\mathbf{q}\mathbf{v}\mathbf{q}^{-1}$

Embed $\mathbf{v}$ as the pure quaternion $(\mathbf{v},0)$. Let $s=\sin\frac\theta2$, $c=\cos\frac\theta2$, $\mathbf{q}=(s\hat{\mathbf{u}}, c)$, $\mathbf{q}^{-1}=(-s\hat{\mathbf{u}},c)$.

*Step 1* — $\mathbf{q}\mathbf{v}$:

$$\mathbf{q}(\mathbf{v},0) = (c\mathbf{v} + s\hat{\mathbf{u}}\times\mathbf{v},\ -s\,\hat{\mathbf{u}}\cdot\mathbf{v}).$$

*Step 2* — multiply by $\mathbf{q}^{-1}=(-s\hat{\mathbf{u}},c)$. The scalar part is
$$-s\,(\hat{\mathbf{u}}\cdot\mathbf{v})\,c + (c\mathbf{v}+s\hat{\mathbf{u}}\times\mathbf{v})\cdot s\hat{\mathbf{u}} = -sc(\hat{\mathbf{u}}\cdot\mathbf{v}) + sc(\hat{\mathbf{u}}\cdot\mathbf{v}) = 0,$$
so the result is again a pure quaternion. The vector part is

$$
\begin{aligned}
\mathbf{v}' &= c(c\mathbf{v}+s\hat{\mathbf{u}}\times\mathbf{v}) + (-s\hat{\mathbf{u}}\cdot\mathbf{v})(-s\hat{\mathbf{u}}) + (c\mathbf{v}+s\hat{\mathbf{u}}\times\mathbf{v})\times(-s\hat{\mathbf{u}})\\
&= c^2\mathbf{v} + cs\,\hat{\mathbf{u}}\times\mathbf{v} + s^2(\hat{\mathbf{u}}\cdot\mathbf{v})\hat{\mathbf{u}} - cs\,\mathbf{v}\times\hat{\mathbf{u}} - s^2(\hat{\mathbf{u}}\times\mathbf{v})\times\hat{\mathbf{u}}.
\end{aligned}
$$

Use $\mathbf{v}\times\hat{\mathbf{u}} = -\hat{\mathbf{u}}\times\mathbf{v}$ and $(\hat{\mathbf{u}}\times\mathbf{v})\times\hat{\mathbf{u}} = \mathbf{v}-(\hat{\mathbf{u}}\cdot\mathbf{v})\hat{\mathbf{u}}$:

$$\mathbf{v}'=(c^2-s^2)\mathbf{v} + 2cs\,\hat{\mathbf{u}}\times\mathbf{v} + 2s^2(\hat{\mathbf{u}}\cdot\mathbf{v})\hat{\mathbf{u}}.$$

With the double-angle identities $c^2-s^2=\cos\theta$, $2cs=\sin\theta$, $2s^2=1-\cos\theta$ this is *exactly* Rodrigues' formula. The half-angle appears because the sandwich product applies $\mathbf{q}$ twice (once on each side).

### 4.6.6 Efficient vector rotation

The expansion above can be rearranged to avoid building full quaternions. With $\mathbf{t}=2(\mathbf{v}_q\times\mathbf{v})$:

$$\mathbf{v}' = \mathbf{v} + w\,\mathbf{t} + \mathbf{v}_q\times\mathbf{t}.$$

This costs two cross products and a few adds — it is what `Quat::mul_vec3` implements conceptually.

### 4.6.7 Double cover

$\mathbf{q}$ and $-\mathbf{q}$ give the same rotation: $(-\mathbf{q})\mathbf{v}(-\mathbf{q})^{-1} = \mathbf{q}\mathbf{v}\mathbf{q}^{-1}$. Equivalently, $\theta$ and $\theta+2\pi$ about the same axis give $\mathbf{q}$ and $-\mathbf{q}$ (because $\cos\frac{\theta+2\pi}{2}=-\cos\frac\theta2$). Hence $S^3\to SO(3)$ is a 2-to-1 covering map. Consequences: (1) comparing orientations needs $|\mathbf{q}_1\cdot\mathbf{q}_2|$; (2) interpolation must choose the correct sign (Section 4.9.3).

### 4.6.8 Composition

Rotating by $\mathbf{q}_1$ then $\mathbf{q}_2$: $\mathbf{v}'' = \mathbf{q}_2(\mathbf{q}_1\mathbf{v}\mathbf{q}_1^{-1})\mathbf{q}_2^{-1} = (\mathbf{q}_2\mathbf{q}_1)\mathbf{v}(\mathbf{q}_2\mathbf{q}_1)^{-1}$. So the composite is `q2 * q1`, matching matrix order $R_2R_1$.

---

## 4.7 Conversions

### 4.7.1 Quaternion → matrix

Substituting the Hamilton product into $\mathbf{q}\mathbf{v}\mathbf{q}^*$ and reading off the coefficients (for unit $\mathbf{q}$):

$$
R=\begin{bmatrix}
1-2(y^2+z^2) & 2(xy-zw) & 2(xz+yw)\\
2(xy+zw) & 1-2(x^2+z^2) & 2(yz-xw)\\
2(xz-yw) & 2(yz+xw) & 1-2(x^2+y^2)
\end{bmatrix}.
$$

API: `q.to_mat3()` and `q.to_mat4()` (the latter embeds into a homogeneous matrix).

**Check**: $\mathbf{q}=(0,0,\sin45^\circ,\cos45^\circ)$ ($90^\circ$ about $Z$): $z=w=\tfrac{\sqrt2}{2}$, so $2zw=1$, $1-2z^2=0$. $R=\begin{bmatrix}0&-1&0\\1&0&0\\0&0&1\end{bmatrix}$ ✓.

### 4.7.2 Matrix → quaternion (Shepperd's method)

From the matrix formula: $\operatorname{tr}R = 3-4(x^2+y^2+z^2)=4w^2-1$. And diagonal combinations give $4x^2 = 1+R_{11}-R_{22}-R_{33}$, etc. Off-diagonal differences give products:

$$R_{32}-R_{23} = 4xw,\quad R_{13}-R_{31}=4yw,\quad R_{21}-R_{12}=4zw.$$

**Algorithm**: pick the largest of $\{w^2, x^2, y^2, z^2\}$ (via trace and diagonal entries) to divide by, avoiding catastrophic cancellation.

- If $\operatorname{tr}R>0$: $s=2\sqrt{1+\operatorname{tr}R}$ ($=4w$), $w=s/4$, $x=(R_{32}-R_{23})/s$, $y=(R_{13}-R_{31})/s$, $z=(R_{21}-R_{12})/s$.
- Else if $R_{11}$ is the largest diagonal: $s=2\sqrt{1+R_{11}-R_{22}-R_{33}}$, $x=s/4$, $y=(R_{12}+R_{21})/s$, $z=(R_{13}+R_{31})/s$, $w=(R_{32}-R_{23})/s$.
- Analogous for $y$ and $z$.

```moonbit
let m = @tmath.Mat3::from_rotation_z(@tmath.FRAC_PI_2) // 3x3 rotation
let q1 = @tmath.Quat::from_mat3(m)
let q2 = m.to_quat() // same thing via Mat3
```

::: warning Input must be a proper rotation
`from_mat3`/`to_quat` assume an orthonormal matrix with $\det=+1$. A matrix with scale or shear (e.g. a model matrix) must be decomposed first (see `Transform`), otherwise the result is not meaningful.
:::

### 4.7.3 Quaternion ↔ axis-angle

$$\theta = 2\operatorname{atan2}(\lVert\mathbf{v}\rVert, w),\qquad \hat{\mathbf{u}}=\mathbf{v}/\lVert\mathbf{v}\rVert.$$

`atan2` is better than `acos(w)` because `acos` loses precision near $w=\pm1$. When $\lVert\mathbf{v}\rVert\approx0$ the rotation is the identity and the axis is arbitrary; `to_axis_angle` returns a safe default axis in that case.

### 4.7.4 Quaternion ↔ Euler

`Quat::from_euler(order, a, b, c)` composes three axis quaternions in the order given by the table of Section 4.3.2. The reverse, from a rotation matrix, follows the extraction formulas of Section 4.4.3 specialized per order. E.g. for $YXZ$ ($R=R_zR_xR_y$): $\sin(\text{pitch}) = -R_{23}$, and yaw $=\operatorname{atan2}(R_{13},R_{33})$, roll $=\operatorname{atan2}(R_{21},R_{22})$.

### 4.7.5 Summary of conversion costs

| Representation | Numbers | Compose | Rotate vec | Interpolate | Singularities |
|---|---|---|---|---|---|
| Euler | 3 | expensive | 3 matrix mults | poor | gimbal lock |
| Axis-angle | 3–4 | expensive | Rodrigues | poor | $\theta=0$ axis |
| Matrix | 9 | 27 mul | 9 mul | not closed | none (redundant) |
| Quaternion | 4 | 16 mul | ~18 mul | slerp | none (double cover) |

---

## 4.8 Worked Example: Composing and Converting

Rotate $\mathbf{v}=(1,0,0)$ first by $90^\circ$ about $Z$ then by $90^\circ$ about $X$.

1. $\mathbf{q}_z = (0,0,0.7071,0.7071)$, $\mathbf{q}_x=(0.7071,0,0,0.7071)$.
2. $\mathbf{q}=\mathbf{q}_x\mathbf{q}_z$ using the component formulas, with $a=0.7071$: 
   - $w = a\cdot a - a\cdot 0 - 0 - 0\cdot a = 0.5$,
   - $x = w_1x_2+x_1w_2+y_1z_2-z_1y_2$ with $\mathbf{q}_1=\mathbf{q}_x$: $a\cdot0 + a\cdot a + 0 - 0 = 0.5$,
   - $y = w_1y_2-x_1z_2+y_1w_2+z_1x_2 = 0 - a\cdot a + 0 + 0 = -0.5$,
   - $z = w_1z_2+x_1y_2-y_1x_2+z_1w_2 = a\cdot a + 0 - 0 + 0 = 0.5$.
   So $\mathbf{q}=(0.5,-0.5,0.5,0.5)$, norm $=1$ ✓.
3. Angle: $\theta = 2\arccos0.5 = 120^\circ$; axis $\propto(0.5,-0.5,0.5)$, i.e. $\tfrac{1}{\sqrt3}(1,-1,1)$.
4. Rotate $\mathbf{v}$ via $\mathbf{t}=2(\mathbf{v}_q\times\mathbf{v})$: $\mathbf{v}_q\times(1,0,0) = (0.5,-0.5,0.5)\times(1,0,0)=(0,0.5,0.5)$; $\mathbf{t}=(0,1,1)$. $\mathbf{v}'=\mathbf{v}+0.5\mathbf{t}+\mathbf{v}_q\times\mathbf{t} = (1,0,0)+(0,0.5,0.5)+(-0.5\cdot1-0.5\cdot1,\ 0.5\cdot0-0.5\cdot1,\ 0.5\cdot1-0)=(1,0.5,0.5)+(-1,-0.5,0.5)=(0,0,1)$.

Matches the earlier direct computation $R_xR_z\mathbf{v}=(0,0,1)$ ✓.

```moonbit
let qz = @tmath.Quat::from_rotation_z(@tmath.FRAC_PI_2)
let qx = @tmath.Quat::from_rotation_x(@tmath.FRAC_PI_2)
let q = qx * qz
let v = q.mul_vec3(@tmath.Vec3::new(1.0, 0.0, 0.0)) // (0, 0, 1)
let (axis, angle) = q.to_axis_angle() // axis ≈ (0.577,-0.577,0.577), angle ≈ 2π/3
```

---

## 4.9 Interpolating Rotations

### 4.9.1 Why not lerp matrices or Euler angles?

Linear interpolation of rotation matrices leaves $SO(3)$: the midpoint of $I$ and $R_z(180^\circ)$ is $\operatorname{diag}(0,0,1)$, which collapses space. Euler angle lerp ignores the geometry of the group.

### 4.9.2 Derivation of slerp

We want the constant-speed great-circle arc on $S^3$ from unit $\mathbf{q}_0$ to unit $\mathbf{q}_1$. Let $\cos\Omega = \mathbf{q}_0\cdot\mathbf{q}_1$ (4D dot). The arc lies in the 2D plane spanned by $\mathbf{q}_0,\mathbf{q}_1$. Seek $\mathbf{q}(t)=a(t)\mathbf{q}_0+b(t)\mathbf{q}_1$ with $\angle(\mathbf{q}_0,\mathbf{q}(t)) = t\Omega$ and $\angle(\mathbf{q}(t),\mathbf{q}_1)=(1-t)\Omega$.

Take dot products with $\mathbf{q}_0$ and $\mathbf{q}_1$:

$$
\begin{aligned}
\cos t\Omega &= a + b\cos\Omega\\
\cos(1-t)\Omega &= a\cos\Omega + b
\end{aligned}
$$

Solving this $2\times2$ system (determinant $1-\cos^2\Omega=\sin^2\Omega$):

$$a=\frac{\cos t\Omega - \cos\Omega\cos(1-t)\Omega}{\sin^2\Omega}.$$

Use $\cos t\Omega = \cos(\Omega-(1-t)\Omega) = \cos\Omega\cos(1-t)\Omega+\sin\Omega\sin(1-t)\Omega$; the numerator reduces to $\sin\Omega\sin(1-t)\Omega$, so $a=\frac{\sin((1-t)\Omega)}{\sin\Omega}$. By symmetry $b=\frac{\sin(t\Omega)}{\sin\Omega}$:

$$\boxed{\operatorname{slerp}(\mathbf{q}_0,\mathbf{q}_1,t)=\frac{\sin((1-t)\Omega)}{\sin\Omega}\mathbf{q}_0+\frac{\sin(t\Omega)}{\sin\Omega}\mathbf{q}_1.}$$

Properties: constant angular velocity $\Omega\,/\,\text{unit }t$ (in quaternion space; physical rotation speed is $2\Omega$); stays on the unit sphere; $\operatorname{slerp}(\mathbf{q}_0,\mathbf{q}_1,t)=\mathbf{q}_0(\mathbf{q}_0^{-1}\mathbf{q}_1)^t$.

### 4.9.3 Shortest path

Because $\mathbf{q}_1$ and $-\mathbf{q}_1$ are the same rotation, there are two arcs. If $\mathbf{q}_0\cdot\mathbf{q}_1<0$, negate $\mathbf{q}_1$ first so $\Omega\le 90^\circ$. This yields the shorter rotation (at most $180^\circ$ physical). `Quat::slerp` performs this flip internally.

### 4.9.4 Small angles and nlerp

When $\sin\Omega\to0$ the formula is $0/0$. Implementations fall back to nlerp for $\cos\Omega > 1-\epsilon$. **Normalized lerp**:

$$\operatorname{nlerp}(\mathbf{q}_0,\mathbf{q}_1,t)=\frac{(1-t)\mathbf{q}_0+t\mathbf{q}_1}{\lVert(1-t)\mathbf{q}_0+t\mathbf{q}_1\rVert}.$$

It follows the same great circle, but with non-constant speed (slower near the ends, up to ~$\Omega/2$ faster mid-way in angle terms). For $\Omega<30^\circ$ the speed error is below a few percent, which is why nlerp is popular for animation blending where cost matters.

| Method | Path | Constant speed | Cost |
|---|---|---|---|
| `slerp` | great circle | yes | `sin`, `acos`, 2 div |
| `nlerp` | great circle | no | one `sqrt` |
| lerp (unnormalized) | chord | no | leaves $S^3$ |

```moonbit
let a = @tmath.Quat::identity()
let b = @tmath.Quat::from_rotation_y(@tmath.PI * 0.99)
let m1 = a.slerp(b, 0.5)
let m2 = a.nlerp(b, 0.5)
let step = a.rotate_towards(b, @tmath.to_radians(5.0)) // capped angular step
```

`rotate_towards(other, max_angle)` is the constant-rate "turn toward" used by cameras and AI turrets: it never overshoots `other`.

### 4.9.5 Squad (cubic quaternion splines)

Chaining slerps gives $C^0$ orientation paths — angular velocity jumps at keys. **Squad** (spherical and quadrangle) gives $C^1$ continuity:

$$\operatorname{squad}(\mathbf{q}_i,\mathbf{q}_{i+1},\mathbf{s}_i,\mathbf{s}_{i+1},t)=\operatorname{slerp}\big(\operatorname{slerp}(\mathbf{q}_i,\mathbf{q}_{i+1},t),\ \operatorname{slerp}(\mathbf{s}_i,\mathbf{s}_{i+1},t),\ 2t(1-t)\big),$$

with inner control quaternions $\mathbf{s}_i=\mathbf{q}_i\exp\!\left(-\tfrac{\log(\mathbf{q}_i^{-1}\mathbf{q}_{i+1})+\log(\mathbf{q}_i^{-1}\mathbf{q}_{i-1})}{4}\right)$. It is a spherical analogue of the Bézier/Catmull-Rom splines of Chapter 5. `tycho_math` does not ship `squad` itself, but it is a few lines on top of `slerp`.

---

## 4.10 Angular Velocity and Integrating Orientation

### 4.10.1 Angular velocity

A rigid body rotating with angular velocity $\boldsymbol\omega$ (axis $\hat{\boldsymbol\omega}$, rate $\lVert\boldsymbol\omega\rVert$ rad/s) moves a point $\mathbf{r}$ at $\dot{\mathbf{r}}=\boldsymbol\omega\times\mathbf{r}$. For orientation matrix $R$: $\dot R = [\boldsymbol\omega]_\times R$.

### 4.10.2 Quaternion derivative

Let $\mathbf{q}(t+\Delta t)=\Delta\mathbf{q}\,\mathbf{q}(t)$ where $\Delta\mathbf{q}$ is the rotation by $\lVert\boldsymbol\omega\rVert\Delta t$ about $\hat{\boldsymbol\omega}$ (world-space $\omega$): $\Delta\mathbf{q} = (\hat{\boldsymbol\omega}\sin\tfrac{\lVert\boldsymbol\omega\rVert\Delta t}{2},\cos\tfrac{\lVert\boldsymbol\omega\rVert\Delta t}{2})\approx(\tfrac{\Delta t}{2}\boldsymbol\omega,\ 1)$. Hence

$$\dot{\mathbf{q}}=\lim_{\Delta t\to0}\frac{\Delta\mathbf{q}-1}{\Delta t}\mathbf{q}=\tfrac12\,\boldsymbol\omega_q\,\mathbf{q},\qquad\boldsymbol\omega_q=(\boldsymbol\omega,0).$$

For body-space angular velocity the order flips: $\dot{\mathbf{q}}=\tfrac12\mathbf{q}\,\boldsymbol\omega_q^{\text{body}}$.

### 4.10.3 Integration schemes

**Explicit Euler** (cheap, drifts off $S^3$):

$$\mathbf{q}_{n+1}=\operatorname{normalize}\left(\mathbf{q}_n+\tfrac12\Delta t\,\boldsymbol\omega_q\mathbf{q}_n\right).$$

**Exponential map** (exact for constant $\boldsymbol\omega$, stays on $S^3$ analytically):

$$\mathbf{q}_{n+1}=\exp\!\left(\tfrac12\Delta t\,\boldsymbol\omega_q\right)\mathbf{q}_n=\Delta\mathbf{q}\,\mathbf{q}_n.$$

```moonbit
fn integrate(q : @tmath.Quat, omega : @tmath.Vec3, dt : Float) -> @tmath.Quat {
  let angle = omega.length() * dt
  if angle < 1.0e-8 {
    // first-order update + renormalize
    let w = @tmath.Quat::from_xyzw(omega.x, omega.y, omega.z, 0.0)
    let dq = (w * q).scale(0.5 * dt)
    @tmath.Quat::from_xyzw(q.x + dq.x, q.y + dq.y, q.z + dq.z, q.w + dq.w).normalize()
  } else {
    (@tmath.Quat::from_axis_angle(omega.normalize(), angle) * q).normalize()
  }
}
```

### 4.10.4 Numeric example

$\mathbf{q}_0 = (0,0,0,1)$, $\boldsymbol\omega=(0,0,\pi)$ rad/s (half-turn per second), $\Delta t = 0.5$ s (one step). Explicit Euler: $\tfrac12\Delta t\,\boldsymbol\omega_q\mathbf{q}_0 = 0.25\cdot(0,0,\pi,0)\cdot(0,0,0,1)=(0,0,0.785,0)$. So $\mathbf{q}_1=(0,0,0.785,1)/1.271 = (0,0,0.618,0.787)$, i.e. angle $2\operatorname{atan2}(0.618,0.787)=76.0^\circ$. The exact answer is $90^\circ$ — explicit Euler *under-rotates* because it uses the chord $\tan(\theta/2)\approx\theta/2$ rather than the true arc. The exponential map gives exactly $\mathbf{q}_1=(0,0,0.7071,0.7071)$.

::: tip Pick the right step
For frame-rate steps ($\lVert\boldsymbol\omega\rVert\Delta t<0.1$ rad) first-order + normalize is fine; for large steps (fast spinners, physics sub-steps) use the exponential map.
:::

---

## 4.11 Look Rotations and `from_rotation_arc`

### 4.11.1 Shortest arc between two directions

Given unit vectors $\mathbf{a},\mathbf{b}$, find the minimal rotation taking $\mathbf{a}$ to $\mathbf{b}$. The axis is $\mathbf{a}\times\mathbf{b}$ and the angle satisfies $\cos\theta=\mathbf{a}\cdot\mathbf{b}$, $\sin\theta=\lVert\mathbf{a}\times\mathbf{b}\rVert$. Then the (unnormalized) quaternion is

$$\mathbf{q}=\left(\sin\tfrac\theta2\,\hat{\mathbf{n}},\cos\tfrac\theta2\right).$$

Avoid trigonometry with the half-angle identity: $\cos\tfrac\theta2=\sqrt{\tfrac{1+\cos\theta}{2}}$ and $\sin\tfrac\theta2\hat{\mathbf n} = \frac{\mathbf{a}\times\mathbf{b}}{2\cos(\theta/2)}$ because $\lVert\mathbf a\times\mathbf b\rVert=2\sin\tfrac\theta2\cos\tfrac\theta2$. Therefore

$$\mathbf{q}\propto(\mathbf{a}\times\mathbf{b},\ 1+\mathbf{a}\cdot\mathbf{b}).$$

Proof of the proportionality: the vector part is $\sin\tfrac\theta2\hat{\mathbf{n}}\cdot 2\cos\tfrac\theta2$ and the scalar part $2\cos^2\tfrac\theta2=1+\cos\theta$, both scaled by the same $2\cos\tfrac\theta2$. Normalize at the end.

**Edge cases**

- $\mathbf{a}\approx\mathbf{b}$: $\mathbf{q}\to(\mathbf0,2)$ → identity, fine.
- $\mathbf{a}\approx-\mathbf{b}$: $1+\mathbf{a}\cdot\mathbf{b}\to0$ and the cross product vanishes; the axis is undefined. Choose any axis perpendicular to $\mathbf{a}$ (e.g. cross with the least-aligned basis vector) and rotate by $\pi$.

```moonbit
let from = @tmath.Vec3::unit_x()
let to = @tmath.Vec3::new(0.0, 1.0, 1.0).normalize()
let q = @tmath.Quat::from_rotation_arc(from, to)
// q.mul_vec3(from) ≈ to
```

::: warning Shortest arc ≠ unique orientation
`from_rotation_arc` leaves roll about the target direction unconstrained — it picks the *minimal* twist. If you need a specific "up", use a look rotation.
:::

### 4.11.2 Look rotation

Given a forward direction $\mathbf{f}$ and an up hint $\mathbf{u}$, build an orthonormal basis (the same recipe as `look_at` in Chapter 3):

$$\hat{\mathbf{z}}=-\hat{\mathbf{f}}\ (\text{RH, camera looks down }-Z),\quad \hat{\mathbf{x}}=\widehat{\mathbf{u}\times\hat{\mathbf{z}}},\quad\hat{\mathbf{y}}=\hat{\mathbf{z}}\times\hat{\mathbf{x}}.$$

Stack $[\hat{\mathbf{x}}\ \hat{\mathbf{y}}\ \hat{\mathbf{z}}]$ as columns into a `Mat3` and convert with `Mat3::to_quat`. This is the numerically sturdy route; degenerate when $\mathbf{f}\parallel\mathbf{u}$ (cross product vanishes) — pick a fallback up vector.

A two-step alternative: first `from_rotation_arc(forward_local, f)`, then twist about $\mathbf{f}$ to align the up vector (swing–twist decomposition).

### 4.11.3 Swing–twist decomposition

For a unit axis $\hat{\mathbf{d}}$ and quaternion $\mathbf{q}=(\mathbf{v},w)$, project $\mathbf{v}$ on the axis: $\mathbf{p}=(\mathbf{v}\cdot\hat{\mathbf{d}})\hat{\mathbf{d}}$, twist $\mathbf{q}_t=\operatorname{normalize}(\mathbf{p},w)$, swing $\mathbf{q}_s=\mathbf{q}\mathbf{q}_t^{-1}$. This separates "where does the axis point" (swing) from "how much does it spin about itself" (twist) — essential for joint limits in skeletal animation.

---

## 4.12 Numerical Drift and Renormalization

### 4.12.1 The problem

Every quaternion multiply introduces $\sim10^{-7}$ relative error in 32-bit floats. After thousands of frame-by-frame composes (`q = dq * q`), $\lVert\mathbf{q}\rVert$ random-walks away from 1. A non-unit $\mathbf{q}$ applied via $\mathbf{q}\mathbf{v}\mathbf{q}^{-1}$ (with the true inverse) is still a rotation, but the shortcut $\mathbf{q}^*$ or the matrix formula of Section 4.7.1 now **scales** vectors by $\lVert\mathbf{q}\rVert^2$ (and may shear in matrix form).

Quantitatively, after $n$ multiplications, the norm error grows like $\epsilon\sqrt n$ (random walk) to $\epsilon n$ (worst case): for $\epsilon=6\times10^{-8}$ and $n=10^5$ steps, worst-case drift $\approx 6\times10^{-3}$ — visible as a 0.6% scale pulse.

### 4.12.2 The fix

Renormalize periodically (or every frame — it is cheap):

$$\mathbf{q}\leftarrow\mathbf{q}/\lVert\mathbf{q}\rVert.$$

The first-order correction $\mathbf{q}\leftarrow\mathbf{q}\,\tfrac{3-\mathbf{q}\cdot\mathbf{q}}{2}$ avoids the `sqrt` when already close to unit (a Newton step for $1/\sqrt{x}$ at $x\approx1$).

For matrices, drift destroys orthogonality; fix by re-orthonormalizing (Gram–Schmidt on columns, or the polar decomposition). It is usually simpler to hold orientation as a `Quat` and rebuild matrices on demand.

```moonbit
if !q.is_normalized(eps=1.0e-4) {
  q = q.normalize()
}
let m = q.to_mat4() // always rebuild from the normalized quaternion
```

### 4.12.3 Choosing a representation

| Task | Recommendation |
|---|---|
| Storing node orientation | `Quat` inside `Transform` |
| Camera yaw/pitch control | Keep two floats (yaw, pitch), clamp pitch, build `Quat` with `from_euler(YXZ, ...)` each frame |
| Animation blending | `slerp`/`nlerp` between `Quat`s |
| GPU upload | `to_mat4()` (or `Affine3`) |
| File format / UI | Euler or axis-angle; convert at the boundary |
| Physics integration | `Quat` + exponential map; renormalize each step |

---

## 4.13 API Cheat-Sheet

| Concept | Function |
|---|---|
| Identity | `Quat::identity()` |
| Raw construction | `Quat::from_xyzw(x, y, z, w)` |
| Axis-angle | `Quat::from_axis_angle(axis, angle)` / `q.to_axis_angle()` |
| Elementary | `Quat::from_rotation_x/y/z(angle)` |
| Euler | `Quat::from_euler(EulerOrder::YXZ, a, b, c)` |
| Matrix | `Quat::from_mat3(m)` / `m.to_quat()` / `q.to_mat3()` / `q.to_mat4()` |
| Direction → direction | `Quat::from_rotation_arc(from, to)` |
| Apply | `q.mul_vec3(v)` or `q1 * q2` |
| Invert | `q.conjugate()` (unit) / `q.inverse()` (any) |
| Normalize | `q.normalize()`, `q.is_normalized(eps=...)` |
| Interpolate | `q.slerp(o, t)`, `q.nlerp(o, t)`, `q.rotate_towards(o, max_angle)` |
| Compare | `q.dot(o)`, `q.approx_eq(o, eps=...)` |

---

## 4.14 Summary

- 2D rotations commute; 3D rotations form the non-commutative group $SO(3)$ with $R^{-1}=R^T$.
- Euler angles are three-number and editable but suffer gimbal lock (the matrix at pitch $=90^\circ$ depends only on $a-c$), non-uniform interpolation, and convention ambiguity across the six `EulerOrder` variants.
- Rodrigues' formula $R=I+\sin\theta[\mathbf u]_\times+(1-\cos\theta)[\mathbf u]_\times^2$ links axis-angle to matrices.
- Unit quaternions $(\hat{\mathbf u}\sin\tfrac\theta2,\cos\tfrac\theta2)$ rotate by $\mathbf q\mathbf v\mathbf q^{-1}$; they double-cover $SO(3)$ ($\mathbf q\equiv-\mathbf q$).
- `slerp` $=\frac{\sin((1-t)\Omega)}{\sin\Omega}\mathbf q_0+\frac{\sin t\Omega}{\sin\Omega}\mathbf q_1$ gives constant-speed shortest paths when $\mathbf q_0\cdot\mathbf q_1\ge0$; `nlerp` is the cheap approximation.
- Orientation integrates as $\dot{\mathbf q}=\tfrac12\boldsymbol\omega\mathbf q$; renormalize to fight drift.
- `from_rotation_arc` uses $\mathbf q\propto(\mathbf a\times\mathbf b,1+\mathbf a\cdot\mathbf b)$.

---

## 4.15 Exercises

1. **Derive** $R_y(\theta)$ by treating the $(z,x)$ plane as a 2D rotation. Verify that $R_y(90^\circ)\mathbf e_z=\mathbf e_x$.
2. **Gimbal lock.** For order $ZYX$ ($R=R_xR_yR_z$) find the pitch value at which gimbal lock occurs and show which combination of the outer angles survives.
3. **Rodrigues.** Rotate $\mathbf v=(1,2,3)$ by $60^\circ$ about $\hat{\mathbf u}=\tfrac1{\sqrt3}(1,1,1)$ using the vector form of Rodrigues, and confirm the result with `Quat::from_axis_angle(...).mul_vec3(v)`. (Hint: a $120^\circ$ rotation about this axis cyclically permutes the coordinates.)
4. **Quaternion product.** Compute $\mathbf q_y(90^\circ)\mathbf q_x(90^\circ)$ by hand, extract axis and angle, and compare with `to_axis_angle()`.
5. **Double cover.** Prove $\mathbf q\mathbf v\mathbf q^{-1}$ is unchanged by $\mathbf q\to-\mathbf q$ and explain what happens to `slerp(q0, q1, t)` if you pass $-\mathbf q_1$ in place of $\mathbf q_1$ when `q0.dot(q1) > 0`.
6. **Slerp vs nlerp.** For $\Omega=120^\circ$, compute the actual rotation angle of `nlerp` at $t=0.25$ and compare it to the ideal $0.25\cdot\Omega$. How large is the relative speed error?
7. **Integration.** Repeat the example in 4.10.4 with four steps of $\Delta t=0.125$ using explicit Euler plus normalize. How close is the final angle to $90^\circ$? Plot error versus step count.
8. **Rotation arc.** Implement your own `rotation_arc(a, b)` including the antiparallel case, and test it on 1000 random pairs: check $\lVert q\mathbf a-\mathbf b\rVert<10^{-5}$.
