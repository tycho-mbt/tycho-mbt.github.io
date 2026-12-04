# Chapter 3: Transformations & Projections

> **Module**: `laplaceliu/tycho_math` (`Transform`, `Affine3`, `Affine2`, `Quat`, `ClipSpace`, `Frustum`).

In a 3D engine, objects move through a chain of coordinate spaces on their way to the screen:

$$\text{Local Space} \xrightarrow{\text{Model}} \text{World Space} \xrightarrow{\text{View}} \text{Camera Space} \xrightarrow{\text{Projection}} \text{Clip Space} \xrightarrow{\div w} \text{NDC} \xrightarrow{\text{Viewport}} \text{Screen Pixels}$$

This chapter covers rigid/affine transforms, quaternions, camera view matrices, perspective/orthographic projections across Vulkan/DX12/Metal/WebGPU, and view-frustum culling.

---

## 3.1 Scaling, Rotation, and Translation (`Transform` & `Affine3`)

In `tycho_math`, you can choose the representation that best fits each stage of your engine:

1. **`Transform`** (`translation: Vec3, rotation: Quat, scale: Vec3`):
   Best for scene-graph nodes and keyframe animation because translation, rotation, and scale stay cleanly separated and can be interpolated (`Transform::lerp`).
2. **`Affine3`** (`matrix3: Mat3, translation: Vec3`):
   A compact $3 \times 4$ matrix (12 floats instead of 16, assuming bottom row `[0, 0, 0, 1]`). Fast for hierarchical world-transform propagation, ray-instance transforms, and Vulkan `VkTransformMatrixKHR` (`to_vk_transform_3x4`).
3. **`Mat4`**:
   Full $4 \times 4$ matrix required for perspective projection (where the bottom row is `[0, 0, -1, 0]`, not `[0, 0, 0, 1]`).

```moonbit
let t = @tmath.Transform::new(
  @tmath.Vec3::new(0.0, 1.5, -3.0),
  @tmath.Quat::from_axis_angle(@tmath.Vec3::unit_y(), @tmath.FRAC_PI_4),
  @tmath.Vec3::splat(2.0),
)
let affine = t.to_affine3()
let model_mat = t.to_mat4()
```

---

## 3.2 Quaternions (`Quat`) & Gimbal Lock

Representing 3D rotations with Euler angles $(yaw, pitch, roll)$ suffers from two classic problems:
1. **Gimbal Lock**: When pitch reaches $\pm 90^\circ$, two rotation axes align and you lose a degree of freedom.
2. **Poor Interpolation**: Interpolating Euler angles linearly produces wobbly, non-constant-speed paths.

A **unit quaternion** $\mathbf{q} = (x, y, z, w) = (\hat{\mathbf{u}}\sin\frac{\theta}{2},\; \cos\frac{\theta}{2})$ represents a rotation by angle $\theta$ around unit axis $\hat{\mathbf{u}}$ without gimbal lock.

- **Composing rotations**: `q_total = q_outer * q_inner`
- **Rotating a vector**: `q.mul_vec3(v)` (equivalent to $\mathbf{q} \mathbf{v} \mathbf{q}^{-1}$)
- **Spherical Linear Interpolation (`slerp`)**: Interpolates along the shortest great-circle arc on the 4D unit hypersphere at constant angular velocity:

```moonbit
let q0 = @tmath.Quat::from_rotation_y(0.0)
let q1 = @tmath.Quat::from_rotation_y(@tmath.FRAC_PI_2)
let q_mid = q0.slerp(q1, 0.5) // exact 45-degree rotation
let q_fast = q0.nlerp(q1, 0.5) // normalized lerp: faster, nearly identical for small angles
```

---

## 3.3 The View Matrix (`look_at_rh`)

A camera in world space has an eye position $\mathbf{e}$, a target point $\mathbf{t}$, and a world up hint $\mathbf{u}_{\text{world}}$ (usually $(0, 1, 0)$). To transform the world into **camera space** (where the camera sits at the origin looking down $-Z$):

1. Forward (pointing *out* of camera toward $+Z$ in RH): $\hat{\mathbf{z}} = \text{normalize}(\mathbf{e} - \mathbf{t})$
2. Right: $\hat{\mathbf{x}} = \text{normalize}(\mathbf{u}_{\text{world}} \times \hat{\mathbf{z}})$
3. True camera up: $\hat{\mathbf{y}} = \hat{\mathbf{z}} \times \hat{\mathbf{x}}$

The view matrix is the inverse of the camera's world transform: $V = R^T T^{-1}$:

```moonbit
let view = @tmath.look_at_rh(
  @tmath.Vec3::new(0.0, 2.0, 6.0), // eye
  @tmath.Vec3::zero(),             // target
  @tmath.Vec3::unit_y(),           // up
)
```

---

## 3.4 Perspective Projection, Reversed-Z & `ClipSpace`

A perspective frustum maps a 3D pyramid (defined by vertical field-of-view $\alpha$, aspect ratio $r = w/h$, near plane $n$, and far plane $f$) into a normalized clip box. The key trick is setting $w_{\text{clip}} = -z_{\text{view}}$ so that after the GPU performs **perspective divide** $(x/w, y/w, z/w)$, objects farther away shrink proportionally to $1/z$.

### Multi-Backend NDC Differences (`ClipSpace`)

Graphics APIs disagree on two NDC conventions:
1. **Depth Range**: $[0, 1]$ (Vulkan, DX12, Metal, WebGPU) vs. $[-1, 1]$ (OpenGL).
2. **Y-Axis Direction**: $+Y$ down in Vulkan NDC vs. $+Y$ up in DX12/Metal/WebGPU NDC.

`tycho_math` encodes this cleanly in the `ClipSpace` enum:

| Backend | `ClipSpace` | Depth $[z_{\text{min}}, z_{\text{max}}]$ | `is_y_down()` |
|---|---|---|---|
| Vulkan | `ClipSpace::Vulkan` | $[0, 1]$ | `true` |
| Direct3D 12 / Metal / WebGPU | `ClipSpace::ZeroToOne` | $[0, 1]$ | `false` |
| OpenGL | `ClipSpace::NegOneToOne` | $[-1, 1]$ | `false` |

### Why Tycho Uses Reversed-Z

In standard depth $[0, 1]$, `near` maps to $0.0$ and `far` maps to $1.0$. Because perspective depth is proportional to $1/z$, almost all floating-point precision is wasted near the near plane, causing **Z-fighting** on distant geometry.

With **Reversed-Z** (`perspective_rh_reverse` / `perspective_infinite_reverse_rh`), `near` maps to $1.0$ and `far` maps to $0.0$! Since IEEE 754 `Float` has exponentially more representable values near $0.0$ than near $1.0$, the $1/z$ non-linearity and floating-point distribution **cancel out**, giving nearly uniform depth precision across the entire scene.

```moonbit
let proj = @tmath.perspective_rh_reverse(
  @tmath.deg_to_rad(60.0),
  800.0 / 600.0,
  0.1,
  1000.0,
  dev.clip_space(), // automatically handles Vulkan Y-down vs ZeroToOne!
)
```

---

## 3.5 Frustum Culling & Screen Unprojection

Once you have `view_proj = proj * view`, you can extract the 6 bounding planes of the view frustum via Gribb-Hartmann plane extraction:

```moonbit
let frustum = @tmath.Frustum::from_view_proj(view_proj)
if frustum.intersects_aabb(mesh_world_aabb) {
  // Visible — submit draw call
}
```

For many objects, `@tmath.batch_frustum_cull` tests an entire array of `Aabb3` bounds in one tight loop.

To convert a mouse click `(px, py)` into a 3D picking ray, `unproject` maps NDC coordinates back through $(PV)^{-1}$ (`invert_view_proj`).

---

## 3.6 Summary & Exercises

### Summary
- Prefer `Transform` for animation/scene graphs, `Affine3` for compact 3D transforms, and `Mat4` for projections.
- Use `Quat::slerp` for smooth orientation interpolation free of gimbal lock.
- Always pass `ClipSpace` (or `dev.clip_space()`) to projection functions, and prefer reversed-Z (`perspective_rh_reverse` with `CompareOp::Greater`) for 3D scenes.

### Exercises
1. Compute `perspective_rh_reverse` with `near = 0.1, far = 100.0` and project points at $z = -0.1$, $z = -10.0$, and $z = -100.0$ using `project_point3`. Verify their NDC $z$ values are $1.0$, $\approx 0.009$, and $0.0$.
2. Explain why `Frustum::intersects_aabb` is a conservative test (it never produces false negatives, but can occasionally return `true` when an AABB straddles a corner outside the frustum).
