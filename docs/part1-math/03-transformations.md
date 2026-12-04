# Chapter 3: Transformations & Projections

> **Module**: `laplaceliu/tycho_math` (`Transform`, `Affine3`, `Quat`, `ClipSpace`).

## 3.1 Scaling, Rotation, and Translation

An affine transformation combines linear operations (scale, rotation) with translation. In `tycho_math`, you can represent transforms in three ways depending on the use case:

1. **`Transform`** (`translation: Vec3`, `rotation: Quat`, `scale: Vec3`): Ideal for scene-graph nodes and keyframe interpolation (`Transform::lerp`).
2. **`Affine3`** (`matrix3: Mat3`, `translation: Vec3`): Compact $3 \times 4$ representation for fast point/vector transforms (`transform_point3`, `transform_vector3`) and Vulkan ray-tracing instance matrices (`to_vk_transform_3x4`).
3. **`Mat4`**: Full $4 \times 4$ homogeneous matrix for view-projection chains and GPU upload.

```moonbit
let t = @tmath.Transform::new(
  @tmath.Vec3::new(0.0, 1.0, 0.0),
  @tmath.Quat::from_axis_angle(@tmath.Vec3::unit_y(), @tmath.FRAC_PI_4),
  @tmath.Vec3::splat(1.5),
)
let model = t.to_mat4()
```

## 3.2 Quaternions (`Quat`)

Euler angles suffer from gimbal lock and awkward interpolation. Tycho represents 3D orientations with unit quaternions $\mathbf{q} = (x, y, z, w)$ where $q_w = \cos(\theta/2)$ and $(q_x, q_y, q_z) = \hat{\mathbf{u}}\sin(\theta/2)$:

- `Quat::from_axis_angle(axis, radians)`
- `Quat::from_euler(EulerOrder::YXZ, a, b, c)`
- `Quat::from_rotation_arc(from_dir, to_dir)`
- `q1.slerp(q2, t)` and `q1.nlerp(q2, t)` for smooth spherical animation interpolation
- `q.mul_vec3(v)` to rotate a vector directly without building a matrix

## 3.3 View & Clip-Space-Aware Projections

### View Matrix

`look_at_rh(eye, target, up)` constructs a right-handed view matrix mapping world coordinates into camera (view) space where the camera sits at the origin looking down $-Z$:

```moonbit
let view = @tmath.look_at_rh(
  @tmath.Vec3::new(0.0, 2.0, 5.0),
  @tmath.Vec3::zero(),
  @tmath.Vec3::unit_y(),
)
```

### Clip-Space Conventions (`ClipSpace`)

Different graphics APIs use different normalized device coordinate (NDC) conventions:

| Backend | Depth Range | Y-Axis in NDC | `ClipSpace` |
|---|---|---|---|
| Vulkan | $[0, 1]$ | Down ($-Y$ flip) | `ClipSpace::Vulkan` |
| Direct3D 12 / Metal / WebGPU | $[0, 1]$ | Up | `ClipSpace::ZeroToOne` |
| OpenGL | $[-1, 1]$ | Up | `ClipSpace::NegOneToOne` |

In `tycho_math`, `perspective_rh` and `perspective_rh_reverse` accept a `ClipSpace` (or use the device's `clip_space`), and `tycho_3d` uses **reversed-Z** (`perspective_rh_reverse` / `perspective_infinite_reverse_rh`) by default to maximize floating-point depth precision at far distances.

```moonbit
let proj = @tmath.perspective_rh_reverse(
  @tmath.deg_to_rad(60.0), // vertical FOV
  800.0 / 600.0,           // aspect ratio
  0.1,                     // near plane
  1000.0,                  // far plane
  @tmath.ClipSpace::ZeroToOne,
)
let view_proj = proj * view
```

### Frustum Culling & Screen Unprojection

Once you have `view_proj`, `Frustum::from_view_proj(view_proj)` extracts the 6 frustum planes for `intersects_aabb` / `batch_frustum_cull`, while `project` and `unproject` map between 3D world space and 2D screen pixels (used for mouse picking in Chapter 12).
