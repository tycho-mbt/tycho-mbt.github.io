# Chapter 1: Vector Algebra

> **Module**: `laplaceliu/tycho_math` (`math/`) — Zero-dependency pure-MoonBit graphics math.  
> **Double-precision variant**: `laplaceliu/tycho_math/f64` (`DVec2`, `DVec3`, `DVec4`).

Vectors are the fundamental building blocks of 3D computer graphics. Every vertex position, surface normal, light direction, velocity, and ray in a rendering engine is represented as a vector. In this chapter, we review the geometric and algebraic properties of vectors—mirroring Chapter 1 of *Introduction to 3D Game Programming with DirectX 12*—and show how each operation maps directly to `laplaceliu/tycho_math`.

---

## 1.1 Geometric vs. Algebraic Vectors

Geometrically, a vector $\mathbf{v}$ is a directed line segment characterized by two properties:
1. **Magnitude (Length)**: $\|\mathbf{v}\| \ge 0$
2. **Direction**: Where the arrow points in space.

Crucially, **vectors do not have a fixed position**. Two arrows with the same length and direction represent the exact same vector, regardless of where they are drawn. When we want to represent a *position* (point) in space, we represent it as a **position vector** whose tail is anchored at the origin $(0, 0, 0)$ of a coordinate system.

### Coordinate Systems & Handedness

In 3D graphics, there are two ways to orient three mutually perpendicular axes $(X, Y, Z)$:
- **Left-Handed** (classic Direct3D default): $+X$ right, $+Y$ up, $+Z$ *into* the screen.
- **Right-Handed** (Tycho's convention for `tycho_geometry` and `tycho_3d`): $+X$ right, $+Y$ up, $-Z$ *into* the screen ($+Z$ points out toward the viewer).

To check handedness with your right hand: point your fingers along $+X$, curl them toward $+Y$, and your thumb points along $+Z$.

```
        +Y (Up)
        |
        |
        +------ +X (Right)
       /
      +Z (Toward Viewer; -Z is Forward)
```

### Vector Types in `tycho_math`

`tycho_math` provides fixed-dimension `Float` (32-bit IEEE 754) vectors, `Double` (64-bit) vectors in `tycho_math/f64`, and signed/unsigned 32-bit integer vectors:

| Type | Components | Typical Graphics Use |
|---|---|---|
| `Vec2` | `(x, y: Float)` | UV texture coordinates, 2D screen positions, SDF shapes |
| `Vec3` | `(x, y, z: Float)` | 3D positions, normals, tangents, RGB linear colors, Euler angles |
| `Vec4` | `(x, y, z, w: Float)` | Homogeneous clip-space positions, RGBA colors, tangent + handedness |
| `IVec2/3/4` | `Int32` | Pixel coordinates, scissor rects, tile indices |
| `UVec2/3/4` | `UInt32` | Skinning joint indices, compute dispatch IDs, packed RGBA8 |

```moonbit
// Construction & standard basis vectors
let p = @tmath.Vec3::new(3.0, 4.0, 0.0)
let up = @tmath.Vec3::unit_y()       // (0.0, 1.0, 0.0)
let forward = @tmath.Vec3::neg_z()   // (0.0, 0.0, -1.0)
let zero = @tmath.Vec3::zero()
let ones = @tmath.Vec3::splat(1.0)

// Swizzles and dimension conversions
let xy = p.xy()                      // Vec2(3.0, 4.0)
let pos4 = p.extend_w(1.0)           // Homogeneous point: w = 1
let dir4 = forward.extend_w(0.0)     // Homogeneous direction: w = 0
```

---

## 1.2 Vector Operations: Addition, Subtraction & Scaling

Given $\mathbf{u} = (u_x, u_y, u_z)$ and $\mathbf{v} = (v_x, v_y, v_z)$, and a scalar $k \in \mathbb{R}$:

1. **Addition**: $\mathbf{u} + \mathbf{v} = (u_x + v_x,\; u_y + v_y,\; u_z + v_z)$ (parallelogram / tip-to-tail rule).
2. **Subtraction**: $\mathbf{u} - \mathbf{v} = (u_x - v_x,\; u_y - v_y,\; u_z - v_z)$. Geometrically, if $\mathbf{p}$ and $\mathbf{q}$ are position vectors, then $\mathbf{q} - \mathbf{p}$ is the **displacement vector pointing from $\mathbf{p}$ to $\mathbf{q}$**.
3. **Scalar Multiplication**: $k\mathbf{u} = (ku_x,\; ku_y,\; ku_z)$. Negating ($k = -1$) reverses the direction.

```moonbit
let player_pos = @tmath.Vec3::new(2.0, 0.0, 5.0)
let target_pos = @tmath.Vec3::new(6.0, 3.0, 5.0)
let to_target = target_pos - player_pos // (4.0, 3.0, 0.0)
let half_way = player_pos + to_target.scale(0.5)
```

---

## 1.3 Length, Distance, and Normalization

By applying the Pythagorean theorem twice in 3D, the Euclidean length (norm) of $\mathbf{u}$ is:

$$\|\mathbf{u}\| = \sqrt{u_x^2 + u_y^2 + u_z^2}$$

Computing `sqrt` is relatively expensive, so when you only need to *compare* distances (for example, sorting transparent objects back-to-front or checking if a point is within a radius $R$), compare squared lengths instead: $\|\mathbf{u}\|^2 < R^2$.

A **unit vector** has length $1$. Dividing a non-zero vector by its length is called **normalization**:

$$\hat{\mathbf{u}} = \frac{\mathbf{u}}{\|\mathbf{u}\|}$$

```moonbit
let dist_sq = player_pos.distance_sq(target_pos)
let dist = player_pos.distance(target_pos) // 5.0

let dir = to_target.normalize() // (0.8, 0.6, 0.0), length == 1.0
// Safe normalization when a vector might be zero-length (e.g. zero input stick):
match maybe_zero.try_normalize() {
  Some(n) => apply_direction(n)
  None => () // avoid NaN propagation!
}
```

::: warning Avoiding `NaN` in Graphics Pipelines
Normalizing a zero vector `(0, 0, 0)` divides by `0.0`, producing `NaN`. Once a `NaN` enters a transform or lighting calculation, it can poison an entire pixel or bloom pass! Always use `try_normalize()` when input vectors may have zero length.
:::

---

## 1.4 The Dot Product & Projections

The dot product (scalar product) of $\mathbf{u}$ and $\mathbf{v}$ is:

$$\mathbf{u} \cdot \mathbf{v} = u_x v_x + u_y v_y + u_z v_z$$

Its geometric meaning comes from the Law of Cosines:

$$\mathbf{u} \cdot \mathbf{v} = \|\mathbf{u}\|\|\mathbf{v}\|\cos\theta$$

where $\theta \in [0, \pi]$ is the angle between $\mathbf{u}$ and $\mathbf{v}$. If $\hat{\mathbf{u}}$ and $\hat{\mathbf{v}}$ are unit vectors, then $\hat{\mathbf{u}} \cdot \hat{\mathbf{v}} = \cos\theta$ directly!

### Geometric Interpretation of the Sign
- $\mathbf{u} \cdot \mathbf{v} > 0$: $\theta < 90^\circ$ (pointing in the same general direction)
- $\mathbf{u} \cdot \mathbf{v} = 0$: $\theta = 90^\circ$ (**orthogonal / perpendicular**)
- $\mathbf{u} \cdot \mathbf{v} < 0$: $\theta > 90^\circ$ (pointing in opposite general directions)

### Orthogonal Projection
Given a vector $\mathbf{v}$ and a unit vector $\hat{\mathbf{n}}$, the component of $\mathbf{v}$ along $\hat{\mathbf{n}}$ is:

$$\text{proj}_{\hat{\mathbf{n}}}(\mathbf{v}) = (\mathbf{v} \cdot \hat{\mathbf{n}})\hat{\mathbf{n}}$$

The remaining perpendicular component is $\mathbf{v}_{\perp} = \mathbf{v} - \text{proj}_{\hat{\mathbf{n}}}(\mathbf{v})$. This is the basis of **Gram-Schmidt orthogonalization** (re-orthogonalizing camera basis vectors or tangent frames) and **specular reflection**:

$$\mathbf{r} = \mathbf{i} - 2(\mathbf{i} \cdot \hat{\mathbf{n}})\hat{\mathbf{n}}$$

```moonbit
let n = @tmath.Vec3::unit_y()
let incoming = @tmath.Vec3::new(1.0, -1.0, 0.0).normalize()
let reflected = incoming.reflect(n)          // bounces upward: (0.707, 0.707, 0)
let refracted = incoming.refract(n, 1.0 / 1.5) // Snell's law for glass (IOR 1.5)
let parallel = incoming.project_onto(n)
```

---

## 1.5 The Cross Product

In 3D, the cross product $\mathbf{w} = \mathbf{u} \times \mathbf{v}$ produces a vector perpendicular to the plane containing $\mathbf{u}$ and $\mathbf{v}$:

$$\mathbf{u} \times \mathbf{v} = \begin{bmatrix} u_y v_z - u_z v_y \\ u_z v_x - u_x v_z \\ u_x v_y - u_y v_x \end{bmatrix}$$

Unlike the dot product, the cross product is **anti-commutative**: $\mathbf{u} \times \mathbf{v} = -(\mathbf{v} \times \mathbf{u})$. Its magnitude is:

$$\|\mathbf{u} \times \mathbf{v}\| = \|\mathbf{u}\|\|\mathbf{v}\|\sin\theta$$

which equals the area of the parallelogram formed by $\mathbf{u}$ and $\mathbf{v}$ (and twice the area of the triangle $(\mathbf{0}, \mathbf{u}, \mathbf{v})$).

### Common Graphics Applications
1. **Computing Triangle Normals**: Given counter-clockwise vertices $\mathbf{v}_0, \mathbf{v}_1, \mathbf{v}_2$, let $\mathbf{e}_1 = \mathbf{v}_1 - \mathbf{v}_0$ and $\mathbf{e}_2 = \mathbf{v}_2 - \mathbf{v}_0$. Then $\hat{\mathbf{n}} = \text{normalize}(\mathbf{e}_1 \times \mathbf{e}_2)$.
2. **Building an Orthonormal Basis (e.g., Camera or TBN Frame)**: Given a forward direction $\hat{\mathbf{f}}$ and world up $\mathbf{u}_{\text{world}}$, the right vector is $\hat{\mathbf{r}} = \text{normalize}(\mathbf{f} \times \mathbf{u}_{\text{world}})$ and the true up vector is $\hat{\mathbf{u}} = \hat{\mathbf{r}} \times \hat{\mathbf{f}}$.
3. **2D Winding Test**: `Vec2::cross(a, b)` computes $a_x b_y - a_y b_x$. Its sign tells you whether `b` is counter-clockwise (`> 0`) or clockwise (`< 0`) relative to `a`.

```moonbit
// Build an orthonormal tangent frame from a single normal
let n = @tmath.Vec3::new(0.0, 0.8, 0.6).normalize()
let t = n.any_orthonormal()
let b = n.cross(t)
// Now (t, b, n) are mutually perpendicular unit vectors!
```

---

## 1.6 Bounding Volumes & Ray Intersection Primitives

`tycho_math` includes geometric primitives built directly on vector algebra:
- **`Aabb2` / `Aabb3`**: Axis-Aligned Bounding Boxes (`from_points`, `from_center_half_extents`, `expand`, `union`, `intersects`, `contains_point`).
- **`Sphere`**: Bounding sphere (`new(center, radius)`, `intersects_aabb`, `intersects_sphere`).
- **`Plane`**: Defined by $\hat{\mathbf{n}} \cdot \mathbf{p} + d = 0$ (`from_point_normal`, `signed_distance(p)`).
- **`Ray`**: Parametric line $\mathbf{r}(t) = \mathbf{o} + t\hat{\mathbf{d}}$ for $t \ge 0$ (`intersect_aabb`, `intersect_plane`, `intersect_sphere`, `intersect_triangle`).

```moonbit
let ray = @tmath.Ray::new_normalized(
  @tmath.Vec3::new(0.0, 2.0, 5.0),
  @tmath.Vec3::new(0.0, -0.3, -1.0),
)
let box = @tmath.Aabb3::from_center_half_extents(
  @tmath.Vec3::zero(),
  @tmath.Vec3::splat(1.0),
)
match ray.intersect_aabb(box) {
  Some(t) => {
    let hit_point = ray.at(t)
    // ...
  }
  None => ()
}
```

---

## 1.7 Summary & Exercises

### Summary
- Use `Vec3` for 3D positions and directions; keep track of right-handedness ($+X$ right, $+Y$ up, $-Z$ forward).
- Use `length_sq()` / `distance_sq()` for comparisons and `try_normalize()` when vectors may be zero.
- Use `dot` for angles, projections, lighting, and plane tests; use `cross` for triangle normals and orthonormal frames.

### Exercises
1. Given triangle vertices $\mathbf{v}_0 = (0, 0, 0)$, $\mathbf{v}_1 = (1, 0, 0)$, $\mathbf{v}_2 = (0, 1, 0)$, compute the unit face normal using `Vec3::cross` and `normalize`. Which axis does it point along?
2. Write a MoonBit function `is_in_fov(cam_pos: Vec3, cam_forward: Vec3, target_pos: Vec3, half_fov_rad: Float) -> Bool` using `dot` and `cos`.
3. Explain why `Ray::intersect_triangle` can return `None` even when `Ray::intersect_aabb` for the same mesh's bounding box returns `Some(t)`.
