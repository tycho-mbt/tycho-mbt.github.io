# 第 3 章：空间变换与投影

> **模块**：`laplaceliu/tycho_math`（`Transform`、`Affine3`、`Affine2`、`Quat`、`ClipSpace`、`Frustum`）。

在 3D 引擎中，顶点从模型局部坐标到达屏幕像素，需依次经过一条完整的空间变换管线：

$$\text{局部空间} \xrightarrow{\text{Model}} \text{世界空间} \xrightarrow{\text{View}} \text{相机空间} \xrightarrow{\text{Projection}} \text{裁剪空间} \xrightarrow{\div w} \text{NDC} \xrightarrow{\text{Viewport}} \text{屏幕像素}$$

---

## 3.1 缩放、旋转与平移（`Transform` 与 `Affine3`）

`tycho_math` 提供了三种各司其职的变换表示：
1. **`Transform`**（`translation: Vec3, rotation: Quat, scale: Vec3`）：最适合场景图节点和关键帧插值（`Transform::lerp`）。
2. **`Affine3`**（`matrix3: Mat3, translation: Vec3`）：紧凑的 $3 \times 4$ 仿射矩阵（12 个 float），适合世界矩阵级联与 Vulkan 光追实例矩阵（`to_vk_transform_3x4`）。
3. **`Mat4`**：透视投影必须使用的完整 $4 \times 4$ 齐次矩阵。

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

## 3.2 四元数（`Quat`）与万向锁

欧拉角存在**万向锁（Gimbal Lock）**和插值路径抖动的问题。单位四元数 $\mathbf{q} = (x, y, z, w) = (\hat{\mathbf{u}}\sin\frac{\theta}{2},\; \cos\frac{\theta}{2})$ 无奇异点地表示绕单位轴 $\hat{\mathbf{u}}$ 旋转角度 $\theta$，并支持恒定角速度的球面线性插值 `slerp`（第 4 章将深入推导）。

---

## 3.3 视图矩阵（`look_at_rh`）

给定相机位置 $\mathbf{e}$、目标点 $\mathbf{t}$ 和世界上方向 $\mathbf{u}_{\text{world}}$，`look_at_rh` 构造将世界变换到相机空间（相机位于原点、朝向 $-Z$）的右手视图矩阵：

```moonbit
let view = @tmath.look_at_rh(
  @tmath.Vec3::new(0.0, 2.0, 6.0),
  @tmath.Vec3::zero(),
  @tmath.Vec3::unit_y(),
)
```

---

## 3.4 透视投影、反向 Z（Reversed-Z）与 `ClipSpace`

不同图形 API 对标准化设备坐标（NDC）的深度范围和 $Y$ 轴方向约定不同：

| 后端 | `ClipSpace` | 深度范围 $[z_{\min}, z_{\max}]$ | `is_y_down()` |
|---|---|---|---|
| Vulkan | `ClipSpace::Vulkan` | $[0, 1]$ | `true` |
| Direct3D 12 / Metal / WebGPU | `ClipSpace::ZeroToOne` | $[0, 1]$ | `false` |
| OpenGL | `ClipSpace::NegOneToOne` | $[-1, 1]$ | `false` |

### 为什么 Tycho 默认采用 Reversed-Z？
在标准 $[0, 1]$ 深度中，`near` 映射到 $0.0$，`far` 映射到 $1.0$。由于透视深度与 $1/z$ 成正比，绝大部分浮点精度都浪费在近平面附近，导致远处物体出现 **Z-fighting（深度闪烁）**。

采用 **Reversed-Z**（`perspective_rh_reverse` / `perspective_infinite_reverse_rh`）将 `near` 映射到 $1.0$、`far` 映射到 $0.0$。由于 IEEE 754 浮点数在 $0.0$ 附近精度极高，$1/z$ 非线性和浮点分布正好**相互抵消**，从而在整个视距内获得极佳的深度精度！

```moonbit
let proj = @tmath.perspective_rh_reverse(
  @tmath.deg_to_rad(60.0),
  800.0 / 600.0,
  0.1,
  1000.0,
  dev.clip_space(), // 自动适配 Vulkan Y-down 与 ZeroToOne
)
```

---

## 3.5 视锥体剔除与屏幕反投影

获得 `view_proj = proj * view` 后，可通过 `Frustum::from_view_proj(view_proj)` 提取 6 个世界空间裁剪平面，并使用 `batch_frustum_cull` 批量剔除不可见包围盒；`project` 与 `unproject` 则负责世界坐标与屏幕像素坐标的互转。

---

## 3.6 小结与练习

### 小结
- 场景图与动画优先使用 `Transform`，紧致变换使用 `Affine3`，投影使用 `Mat4`。
- 始终向投影函数传入 `dev.clip_space()`，3D 场景优先使用 Reversed-Z（`CompareOp::Greater`）。

### 练习
1. 使用 `near = 0.1, far = 100.0` 计算 `perspective_rh_reverse`，并用 `project_point3` 验证 $z = -0.1, -10.0, -100.0$ 分别映射到 NDC 的 $1.0$、$\approx 0.009$ 和 $0.0$。
2. 解释为什么 `Frustum::intersects_aabb` 是保守测试（绝不漏掉可见物体，但极少数斜角情况可能误判为可见）。
