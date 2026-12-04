# Chapter 1: Vector Algebra

> **Module**: `laplaceliu/tycho_math` (`math/`) — Zero-dependency pure-MoonBit graphics math.  
> **Double-precision variant**: `laplaceliu/tycho_math/f64` (`DVec2`, `DVec3`, `DVec4`).

In 3D computer graphics, vectors represent both **spatial positions** (points relative to an origin) and **directions/displacements** (velocities, surface normals, light rays). Tycho's `laplaceliu/tycho_math` package provides fixed-dimension `Float` vectors (`Vec2`, `Vec3`, `Vec4`) as well as signed/unsigned integer vectors (`IVec2`/`3`/`4`, `UVec2`/`3`/`4`).

## 1.1 Vectors and Coordinate Systems

Tycho adopts a **right-handed coordinate system** for 3D geometry and scene graphs:
- $+X$ points right
- $+Y$ points up
- $-Z$ points forward (into the screen)

```moonbit
let a = @tmath.Vec3::new(1.0, 2.0, 3.0)
let b = @tmath.Vec3::unit_y() // (0.0, 1.0, 0.0)
let zero = @tmath.Vec3::zero()
let sum = a + b
let scaled = a.scale(2.0)
```

Convenience constructors and swizzles are available across `Vec2`, `Vec3`, and `Vec4`:
- `zero()`, `one()`, `splat(v)`
- `unit_x()`, `unit_y()`, `unit_z()`, `unit_w()`, `neg_x()`, `neg_y()`, `neg_z()`
- Swizzles & dimension conversions: `v3.xy()`, `v3.xz()`, `v3.yz()`, `v3.extend_w(1.0)`, `v3.truncate()`, `v4.perspective_divide()`

## 1.2 Length, Normalization, and Distance

The Euclidean length (magnitude) of $\mathbf{u} = (u_x, u_y, u_z)$ is:

$$\|\mathbf{u}\| = \sqrt{u_x^2 + u_y^2 + u_z^2}$$

Normalizing a vector produces a unit vector $\hat{\mathbf{u}} = \frac{\mathbf{u}}{\|\mathbf{u}\|}$ with length $1$:

```moonbit
let len = a.length()
let len_sq = a.length_sq() // avoids sqrt for distance comparisons
let dir = a.normalize()
let safe_dir = a.try_normalize() // returns Vec3? (None if near-zero)
let dist = a.distance(b)
```

## 1.3 The Dot Product

The dot product of two vectors $\mathbf{u}$ and $\mathbf{v}$ is defined algebraically and geometrically as:

$$\mathbf{u} \cdot \mathbf{v} = u_x v_x + u_y v_y + u_z v_z = \|\mathbf{u}\|\|\mathbf{v}\|\cos\theta$$

In graphics programming, the dot product is used everywhere:
- **Lambertian diffuse lighting**: $\max(\mathbf{n} \cdot \mathbf{l}, 0)$ measures how directly a surface normal $\mathbf{n}$ faces a light $\mathbf{l}$.
- **Back-face / frustum tests**: Determining whether a point lies in front of or behind a plane.
- **Vector projection**: Projecting $\mathbf{u}$ onto $\mathbf{v}$ via `u.project_onto(v)`.

```moonbit
let d = n.dot(l)
let reflected = incoming.reflect(normal)
let refracted = incoming.refract(normal, eta)
```

## 1.4 The Cross Product

For 3D vectors $\mathbf{u}$ and $\mathbf{v}$, the cross product $\mathbf{w} = \mathbf{u} \times \mathbf{v}$ produces a vector perpendicular to both $\mathbf{u}$ and $\mathbf{v}$ following the right-hand rule:

$$\mathbf{u} \times \mathbf{v} = \begin{bmatrix} u_y v_z - u_z v_y \\ u_z v_x - u_x v_z \\ u_x v_y - u_y v_x \end{bmatrix}$$

Its magnitude equals $\|\mathbf{u}\|\|\mathbf{v}\|\sin\theta$, the area of the parallelogram spanned by $\mathbf{u}$ and $\mathbf{v}$.

```moonbit
let tangent = normal.cross(up).normalize()
let basis_v = normal.any_orthonormal() // constructs an arbitrary orthogonal unit vector
```

For 2D vectors, `Vec2::cross` returns the scalar 2D determinant $u_x v_y - u_y v_x$, useful for winding-order tests and triangle area calculation.

## 1.5 Interpolation and Bounds

Linear interpolation (`lerp`), component-wise `min`/`max`, and bounding primitives (`Aabb2`, `Aabb3`, `Sphere`, `Plane`, `Ray`) are built into `tycho_math`:

```moonbit
let mid = a.lerp(b, 0.5)
let box = @tmath.Aabb3::from_points([a, b])
let ray = @tmath.Ray::new_normalized(origin, dir)
let hit_t = ray.intersect_aabb(box) // Float?
```
