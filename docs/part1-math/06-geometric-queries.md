# Chapter 6: Geometric Queries & Intersection Tests

> **Modules**: `laplaceliu/tycho_math` (`Ray`, `Plane`, `Aabb2`, `Aabb3`, `Sphere`, `Frustum`, `batch_frustum_cull`), `laplaceliu/tycho_3d` (`picker.mbt`, `MeshBvh`)

Every real-time 3D engine relies on fast, numerically robust geometric queries: frustum culling skips invisible meshes before draw submission, ray-triangle intersection powers mouse picking and ray-traced shadows, and bounding-volume overlap tests drive collision broadphases. In this chapter, we derive the core intersection algorithms from first principles and map them to `tycho_math`.

---

## 6.1 Planes & Signed Distance

A plane in $\mathbb{R}^3$ is defined by a unit normal $\hat{\mathbf{n}}$ and a scalar offset $d$ satisfying the implicit equation:

$$\hat{\mathbf{n}} \cdot \mathbf{p} + d = 0$$

For any point $\mathbf{q} \in \mathbb{R}^3$, the **signed distance** from the plane is simply:

$$s(\mathbf{q}) = \hat{\mathbf{n}} \cdot \mathbf{q} + d$$

- $s(\mathbf{q}) > 0$: $\mathbf{q}$ lies in the **positive half-space** (the side $\hat{\mathbf{n}}$ points toward).
- $s(\mathbf{q}) = 0$: $\mathbf{q}$ lies **on** the plane.
- $s(\mathbf{q}) < 0$: $\mathbf{q}$ lies in the **negative half-space**.

Projecting $\mathbf{q}$ orthogonally onto the plane subtracts the signed distance along $\hat{\mathbf{n}}$:

$$\mathbf{q}_{\perp} = \mathbf{q} - s(\mathbf{q})\hat{\mathbf{n}}$$

```moonbit
let plane = @tmath.Plane::from_point_normal(
  @tmath.Vec3::new(0.0, 1.0, 0.0),
  @tmath.Vec3::unit_y(),
)
let dist = plane.signed_distance(@tmath.Vec3::new(3.0, 4.0, -2.0)) // 3.0
let on_plane = plane.project_point(@tmath.Vec3::new(3.0, 4.0, -2.0)) // (3, 1, -2)
```

---

## 6.2 Ray-Plane & Ray-Sphere Intersection

A ray is parameterized by origin $\mathbf{o}$ and direction $\mathbf{d}$ for $t \ge 0$:

$$\mathbf{r}(t) = \mathbf{o} + t\mathbf{d}$$

### Ray-Plane
Substituting $\mathbf{r}(t)$ into $\hat{\mathbf{n}} \cdot \mathbf{p} + d = 0$:

$$\hat{\mathbf{n}} \cdot (\mathbf{o} + t\mathbf{d}) + d = 0 \implies t = -\frac{\hat{\mathbf{n}} \cdot \mathbf{o} + d}{\hat{\mathbf{n}} \cdot \mathbf{d}}$$

If $|\hat{\mathbf{n}} \cdot \mathbf{d}| < \epsilon$, the ray is parallel to the plane (no unique intersection). If $t < 0$, the intersection lies behind the ray origin.

### Ray-Sphere
A sphere centered at $\mathbf{c}$ with radius $R$ satisfies $\|\mathbf{p} - \mathbf{c}\|^2 = R^2$. Let $\mathbf{m} = \mathbf{o} - \mathbf{c}$. Substituting $\mathbf{r}(t)$ yields a quadratic equation in $t$:

$$(\mathbf{d}\cdot\mathbf{d})t^2 + 2(\mathbf{m}\cdot\mathbf{d})t + (\mathbf{m}\cdot\mathbf{m} - R^2) = 0$$

With unit $\hat{\mathbf{d}}$ ($\mathbf{d}\cdot\mathbf{d} = 1$), let $b = \mathbf{m}\cdot\hat{\mathbf{d}}$ and $c = \mathbf{m}\cdot\mathbf{m} - R^2$. The discriminant is $\Delta = b^2 - c$:
- $\Delta < 0$: Ray misses the sphere.
- $\Delta = 0$: Ray grazes the sphere tangentially at $t = -b$.
- $\Delta > 0$: Two roots $t_{\pm} = -b \pm \sqrt{\Delta}$. The nearest positive root is $t = -b - \sqrt{\Delta}$ (or $-b + \sqrt{\Delta}$ if the origin is inside the sphere, where $t_- < 0 < t_+$).

```moonbit
let ray = @tmath.Ray::new_normalized(
  @tmath.Vec3::new(0.0, 0.0, 5.0),
  @tmath.Vec3::neg_z(),
)
let sphere = @tmath.Sphere::new(@tmath.Vec3::zero(), 1.5)
let hit_t = ray.intersect_sphere(sphere) // Some(3.5)
```

---

## 6.3 Ray-AABB: The Slab Method

An Axis-Aligned Bounding Box (`Aabb3`) is the intersection of three orthogonal **slabs** $[x_{\min}, x_{\max}] \times [y_{\min}, y_{\max}] \times [z_{\min}, z_{\max}]$. For each axis $i \in \{x, y, z\}$, the ray enters and exits the slab at:

$$t_{0,i} = \frac{b_{\min,i} - o_i}{d_i}, \qquad t_{1,i} = \frac{b_{\max,i} - o_i}{d_i}$$

If $d_i < 0$, swap $t_{0,i}$ and $t_{1,i}$ so $t_{0,i} \le t_{1,i}$. The ray intersects the box if and only if the three intervals overlap and the exit is non-negative:

$$t_{\text{enter}} = \max(t_{0,x}, t_{0,y}, t_{0,z}), \qquad t_{\text{exit}} = \min(t_{1,x}, t_{1,y}, t_{1,z})$$

$$\text{Hit} \iff t_{\text{enter}} \le t_{\text{exit}} \;\land\; t_{\text{exit}} \ge 0$$

::: warning IEEE 754 Edge Case: $d_i = 0$
Precomputing `inv_d = 1.0 / d` avoids 3 divisions per AABB test in BVH traversal. When $d_i = 0$, `inv_d = ±inf`. If $o_i$ lies inside the slab, `0.0 * inf = NaN`! IEEE 754 `min`/`max` behavior on `NaN` can silently drop valid hits unless you use order-preserving `fmin`/`fmax` or explicit clamping.
:::

---

## 6.4 Ray-Triangle: Möller–Trumbore Algorithm

Given triangle vertices $\mathbf{v}_0, \mathbf{v}_1, \mathbf{v}_2$, any point on the triangle is parameterized by **barycentric coordinates** $(u, v)$:

$$\mathbf{T}(u, v) = (1 - u - v)\mathbf{v}_0 + u\mathbf{v}_1 + v\mathbf{v}_2 = \mathbf{v}_0 + u\mathbf{e}_1 + v\mathbf{e}_2$$

where $\mathbf{e}_1 = \mathbf{v}_1 - \mathbf{v}_0$, $\mathbf{e}_2 = \mathbf{v}_2 - \mathbf{v}_0$, and the point lies inside the triangle iff $u \ge 0$, $v \ge 0$, and $u + v \le 1$.

Setting $\mathbf{r}(t) = \mathbf{T}(u, v)$ gives a $3 \times 3$ linear system in $(t, u, v)$:

$$\begin{bmatrix} -\mathbf{d} & \mathbf{e}_1 & \mathbf{e}_2 \end{bmatrix} \begin{bmatrix} t \\ u \\ v \end{bmatrix} = \mathbf{o} - \mathbf{v}_0 = \mathbf{s}$$

Applying **Cramer's Rule** with the scalar triple product $\det([\mathbf{a}, \mathbf{b}, \mathbf{c}]) = (\mathbf{a} \times \mathbf{b}) \cdot \mathbf{c}$:

Let $\mathbf{p} = \mathbf{d} \times \mathbf{e}_2$, $\mathbf{q} = \mathbf{s} \times \mathbf{e}_1$, and $\text{det} = \mathbf{e}_1 \cdot \mathbf{p}$:

$$u = \frac{\mathbf{s} \cdot \mathbf{p}}{\text{det}}, \qquad v = \frac{\mathbf{d} \cdot \mathbf{q}}{\text{det}}, \qquad t = \frac{\mathbf{e}_2 \cdot \mathbf{q}}{\text{det}}$$

### Worked Numeric Example
Let $\mathbf{v}_0 = (0, 0, 0)$, $\mathbf{v}_1 = (2, 0, 0)$, $\mathbf{v}_2 = (0, 2, 0)$, ray $\mathbf{o} = (0.5, 0.5, 3)$, $\mathbf{d} = (0, 0, -1)$:
- $\mathbf{e}_1 = (2, 0, 0)$, $\mathbf{e}_2 = (0, 2, 0)$, $\mathbf{s} = (0.5, 0.5, 3)$
- $\mathbf{p} = \mathbf{d} \times \mathbf{e}_2 = (2, 0, 0) \implies \text{det} = \mathbf{e}_1 \cdot \mathbf{p} = 4$
- $u = (\mathbf{s} \cdot \mathbf{p}) / 4 = 1.0 / 4 = 0.25$
- $\mathbf{q} = \mathbf{s} \times \mathbf{e}_1 = (0, 6, -1)$
- $v = (\mathbf{d} \cdot \mathbf{q}) / 4 = 1.0 / 4 = 0.25$
- $t = (\mathbf{e}_2 \cdot \mathbf{q}) / 4 = 12 / 4 = 3.0$

Since $u = 0.25 \ge 0$, $v = 0.25 \ge 0$, $u + v = 0.5 \le 1$, and $t = 3.0 \ge 0$, the ray hits at $(0.5, 0.5, 0)$!

```moonbit
match ray.intersect_triangle(v0, v1, v2) {
  Some(t) => { /* hit at ray.at(t) */ }
  None => ()
}
```

---

## 6.5 Separating Axis Theorem (SAT) & Bounding Overlaps

- **Sphere–Sphere**: $\|\mathbf{c}_1 - \mathbf{c}_2\|^2 \le (r_1 + r_2)^2$.
- **AABB–AABB**: Overlap on all three axes simultaneously.
- **Sphere–AABB**: Find the closest point $\mathbf{q}$ on the AABB to the sphere center $\mathbf{c}$ by clamping each coordinate $q_i = \text{clamp}(c_i, b_{\min,i}, b_{\max,i})$, then check $\|\mathbf{q} - \mathbf{c}\|^2 \le r^2$.
- **OBB–OBB (Separating Axis Theorem)**: Two convex polyhedra do *not* intersect if and only if there exists a separating axis along which their 1D interval projections are disjoint. For two Oriented Bounding Boxes (OBBs), there are **15 candidate axes**: 3 face normals from A, 3 face normals from B, and $3 \times 3 = 9$ cross products of edges from A and B.

---

## 6.6 Frustum Plane Extraction (Gribb–Hartmann)

Given a column-major view-projection matrix $M = PV$, a clip-space point $\mathbf{p}_{\text{clip}} = M\mathbf{p}_{\text{world}}$ is inside the frustum iff:

$$-w_c \le x_c \le w_c, \qquad -w_c \le y_c \le w_c, \qquad 0 \le z_c \le w_c \quad (\text{for } [0, 1]\text{ depth})$$

Rewriting each inequality in terms of the rows $\mathbf{r}_0, \mathbf{r}_1, \mathbf{r}_2, \mathbf{r}_3$ of $M$ directly yields the 6 frustum planes in **world space**:
- Left: $\mathbf{r}_3 + \mathbf{r}_0$, Right: $\mathbf{r}_3 - \mathbf{r}_0$
- Bottom: $\mathbf{r}_3 + \mathbf{r}_1$, Top: $\mathbf{r}_3 - \mathbf{r}_1$
- Near: $\mathbf{r}_2$ (or $\mathbf{r}_3 + \mathbf{r}_2$ for $[-1, 1]$), Far: $\mathbf{r}_3 - \mathbf{r}_2$

To test an `Aabb3` against a plane $\hat{\mathbf{n}} \cdot \mathbf{p} + d = 0$ in $O(1)$ time, find the **positive vertex** $\mathbf{p}_+$ (the corner of the AABB furthest in the direction of $\hat{\mathbf{n}}$, chosen per-axis by the sign of $n_i$). If $\hat{\mathbf{n}} \cdot \mathbf{p}_+ + d < 0$, the entire box lies outside that plane!

```moonbit
let frustum = @tmath.Frustum::from_view_proj(view_proj)
let visible = @tmath.batch_frustum_cull(frustum, world_aabbs)
```

---

## 6.7 Transforming AABBs & Screen-Space Picking

### Transforming an AABB
Never transform only the `min` and `max` corners—rotation can make another corner the new minimum! Instead, transform the center $\mathbf{c}' = A\mathbf{c}$ and accumulate absolute basis extents for half-extents $\mathbf{h}$:

$$h'_i = \sum_{j=0}^{2} |A_{ij}| h_j$$

`aabb.transform(affine)` computes this tight world-space AABB in 9 multiplies.

### The Picking Pipeline (`tycho_3d`)
1. Convert pixel `(px, py)` to NDC, accounting for `clip.is_y_down()`.
2. Unproject near/far NDC points using `@tmath.invert_view_proj` / `Camera::screen_ray_pixels`.
3. Transform the world ray into each candidate mesh's local space via `Affine3::inverse` (without renormalizing the direction vector so `t` remains world distance) and traverse `MeshBvh`.

---

## 6.8 Summary & Exercises

### Summary
- Planes give $O(1)$ signed-distance and half-space tests; the slab method and Möller–Trumbore form the core of ray-box and ray-triangle intersection.
- Gribb–Hartmann plane extraction turns any `view_proj` matrix into 6 world-space frustum planes for `batch_frustum_cull`.

### Exercises
1. Derive why transforming a ray into mesh-local space *without* normalizing the transformed direction preserves world-space hit distance $t$.
2. Implement a `point_in_triangle_2d(p: Vec2, a: Vec2, b: Vec2, c: Vec2) -> Bool` helper using 2D cross-product barycentric signs.
3. Why does `aabb.transform(affine)` inflate the bounding box volume when rotated by $45^\circ$?
4. Under what condition does the slab method fail if `d.x == 0.0` and `o.x == box.min.x`?
5. Show that for a sphere centered at $(0, 0, 0)$ of radius $1$, a ray from $(0, 0, 0)$ in any direction produces one negative root $t_- = -1$ and one positive root $t_+ = 1$.
