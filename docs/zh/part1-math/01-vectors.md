# 第 1 章：向量代数

> **模块**：`laplaceliu/tycho_math`（`math/`）—— 零依赖纯 MoonBit 图形学数学库。  
> **双精度版本**：`laplaceliu/tycho_math/f64`（`DVec2`、`DVec3`、`DVec4`）。

向量是 3D 计算机图形学最基本的构建单元。渲染引擎中的每一个顶点位置、表面法线、光照方向、运动速度与射线，本质上都是向量。本章参照《Introduction to 3D Game Programming with DirectX 12》第 1 章的脉络，系统梳理向量的几何与代数性质，并展示它们如何直接映射到 `laplaceliu/tycho_math`。

---

## 1.1 几何向量与代数向量

从几何上看，向量 $\mathbf{v}$ 是具有以下两个属性的有向线段：
1. **模长（Length）**：$\|\mathbf{v}\| \ge 0$
2. **方向（Direction）**：箭头在空间中指向的方位。

关键在于：**向量没有固定的位置**。只要长度和方向相同，无论画在空间何处，都代表同一个向量。当我们需要表示空间中的某个**点（位置）**时，我们将其视为尾端固定在坐标系原点 $(0, 0, 0)$ 的**位置向量**。

### 坐标系与手性（Handedness）

在 3D 图形学中，三条两两垂直的坐标轴 $(X, Y, Z)$ 有两种旋向约定：
- **左手坐标系**（传统 Direct3D 默认）：$+X$ 向右，$+Y$ 向上，$+Z$ 指向屏幕**内部**。
- **右手坐标系**（Tycho 在 `tycho_geometry` 与 `tycho_3d` 中的约定）：$+X$ 向右，$+Y$ 向上，$-Z$ 指向屏幕**内部**（$+Z$ 朝向观察者）。

用右手判断旋向：四指从 $+X$ 握向 $+Y$，大拇指指向即为 $+Z$。

```
        +Y (上)
        |
        |
        +------ +X (右)
       /
      +Z (朝向观察者；-Z 为前向)
```

### `tycho_math` 中的向量类型

`tycho_math` 提供了定维 `Float`（32 位 IEEE 754）向量、`tycho_math/f64` 中的 `Double`（64 位）向量，以及有符号/无符号 32 位整数向量：

| 类型 | 分量 | 典型图形学用途 |
|---|---|---|
| `Vec2` | `(x, y: Float)` | UV 纹理坐标、2D 屏幕坐标、SDF 形状 |
| `Vec3` | `(x, y, z: Float)` | 3D 位置、法线、切线、线性 RGB 颜色、欧拉角 |
| `Vec4` | `(x, y, z, w: Float)` | 齐次裁剪空间坐标、RGBA 颜色、切线与手性符号 |
| `IVec2/3/4` | `Int32` | 像素坐标、裁剪矩形（Scissor）、Tile 索引 |
| `UVec2/3/4` | `UInt32` | 骨骼蒙皮关节索引、计算着色器调度 ID、打包 RGBA8 |

```moonbit
// 构造与标准基向量
let p = @tmath.Vec3::new(3.0, 4.0, 0.0)
let up = @tmath.Vec3::unit_y()       // (0.0, 1.0, 0.0)
let forward = @tmath.Vec3::neg_z()   // (0.0, 0.0, -1.0)
let zero = @tmath.Vec3::zero()
let ones = @tmath.Vec3::splat(1.0)

// 分量重排（Swizzle）与维度转换
let xy = p.xy()                      // Vec2(3.0, 4.0)
let pos4 = p.extend_w(1.0)           // 齐次点：w = 1
let dir4 = forward.extend_w(0.0)     // 齐次方向：w = 0
```

---

## 1.2 向量运算：加法、减法与数乘

给定 $\mathbf{u} = (u_x, u_y, u_z)$、$\mathbf{v} = (v_x, v_y, v_z)$ 及标量 $k \in \mathbb{R}$：

1. **加法**：$\mathbf{u} + \mathbf{v} = (u_x + v_x,\; u_y + v_y,\; u_z + v_z)$（平行四边形法则 / 首尾相接）。
2. **减法**：$\mathbf{u} - \mathbf{v} = (u_x - v_x,\; u_y - v_y,\; u_z - v_z)$。几何上，若 $\mathbf{p}$ 与 $\mathbf{q}$ 为位置向量，则 $\mathbf{q} - \mathbf{p}$ 是**从 $\mathbf{p}$ 指向 $\mathbf{q}$ 的位移向量**。
3. **数乘**：$k\mathbf{u} = (ku_x,\; ku_y,\; ku_z)$。取负（$k = -1$）使方向反转。

```moonbit
let player_pos = @tmath.Vec3::new(2.0, 0.0, 5.0)
let target_pos = @tmath.Vec3::new(6.0, 3.0, 5.0)
let to_target = target_pos - player_pos // (4.0, 3.0, 0.0)
let half_way = player_pos + to_target.scale(0.5)
```

---

## 1.3 模长、距离与归一化

在 3D 空间中连续两次应用勾股定理，可得 $\mathbf{u}$ 的欧几里得长度（范数）：

$$\|\mathbf{u}\| = \sqrt{u_x^2 + u_y^2 + u_z^2}$$

由于开方 `sqrt` 运算开销相对较高，如果只需**比较**距离大小（例如透明物体从后向前排序，或判断点是否在半径 $R$ 内），应直接比较平方长度：$\|\mathbf{u}\|^2 < R^2$。

长度为 $1$ 的向量称为**单位向量**。将非零向量除以其模长的过程称为**归一化（Normalization）**：

$$\hat{\mathbf{u}} = \frac{\mathbf{u}}{\|\mathbf{u}\|}$$

```moonbit
let dist_sq = player_pos.distance_sq(target_pos)
let dist = player_pos.distance(target_pos) // 5.0

let dir = to_target.normalize() // (0.8, 0.6, 0.0)，长度为 1.0
// 当输入向量可能为零向量（如摇杆归零）时，使用安全归一化：
match maybe_zero.try_normalize() {
  Some(n) => apply_direction(n)
  None => () // 避免 NaN 传播！
}
```

::: warning 避免图形管线中的 `NaN` 污染
对零向量 `(0, 0, 0)` 执行归一化会导致除以 `0.0` 并产生 `NaN`。一旦 `NaN` 进入变换矩阵或光照计算，它会迅速污染整张渲染目标甚至后续的 Bloom 辉光 Pass！当向量长度可能为零时，务必使用 `try_normalize()`。
:::

---

## 1.4 点积（Dot Product）与正交投影

$\mathbf{u}$ 与 $\mathbf{v}$ 的点积（标量积）定义为：

$$\mathbf{u} \cdot \mathbf{v} = u_x v_x + u_y v_y + u_z v_z$$

其几何意义由余弦定理导出：

$$\mathbf{u} \cdot \mathbf{v} = \|\mathbf{u}\|\|\mathbf{v}\|\cos\theta$$

其中 $\theta \in [0, \pi]$ 为两向量的夹角。若 $\hat{\mathbf{u}}$ 和 $\hat{\mathbf{v}}$ 均为单位向量，则 $\hat{\mathbf{u}} \cdot \hat{\mathbf{v}} = \cos\theta$。

### 符号的几何判别
- $\mathbf{u} \cdot \mathbf{v} > 0$：$\theta < 90^\circ$（大致同向）
- $\mathbf{u} \cdot \mathbf{v} = 0$：$\theta = 90^\circ$（**正交 / 垂直**）
- $\mathbf{u} \cdot \mathbf{v} < 0$：$\theta > 90^\circ$（大致反向）

### 正交投影与反射/折射
给定向量 $\mathbf{v}$ 和单位向量 $\hat{\mathbf{n}}$，$\mathbf{v}$ 在 $\hat{\mathbf{n}}$ 方向上的投影分量为：

$$\text{proj}_{\hat{\mathbf{n}}}(\mathbf{v}) = (\mathbf{v} \cdot \hat{\mathbf{n}})\hat{\mathbf{n}}$$

垂直分量则为 $\mathbf{v}_{\perp} = \mathbf{v} - \text{proj}_{\hat{\mathbf{n}}}(\mathbf{v})$。这是 **Gram-Schmidt 正交化**与**镜面反射公式**的基础：

$$\mathbf{r} = \mathbf{i} - 2(\mathbf{i} \cdot \hat{\mathbf{n}})\hat{\mathbf{n}}$$

```moonbit
let n = @tmath.Vec3::unit_y()
let incoming = @tmath.Vec3::new(1.0, -1.0, 0.0).normalize()
let reflected = incoming.reflect(n)          // 向上反弹：(0.707, 0.707, 0)
let refracted = incoming.refract(n, 1.0 / 1.5) // 玻璃折射（折射率 IOR 1.5）
let parallel = incoming.project_onto(n)
```

---

## 1.5 叉积（Cross Product）

在 3D 中，叉积 $\mathbf{w} = \mathbf{u} \times \mathbf{v}$ 生成同时垂直于 $\mathbf{u}$ 和 $\mathbf{v}$ 所在平面的向量（方向遵循右手定则）：

$$\mathbf{u} \times \mathbf{v} = \begin{bmatrix} u_y v_z - u_z v_y \\ u_z v_x - u_x v_z \\ u_x v_y - u_y v_x \end{bmatrix}$$

叉积满足**反交换律**：$\mathbf{u} \times \mathbf{v} = -(\mathbf{v} \times \mathbf{u})$。其模长为：

$$\|\mathbf{u} \times \mathbf{v}\| = \|\mathbf{u}\|\|\mathbf{v}\|\sin\theta$$

正好等于 $\mathbf{u}$ 和 $\mathbf{v}$ 所张成平行四边形的面积（也是三角形 $(\mathbf{0}, \mathbf{u}, \mathbf{v})$ 面积的两倍）。

### 常见图形学应用
1. **计算三角形法线**：给定逆时针顶点 $\mathbf{v}_0, \mathbf{v}_1, \mathbf{v}_2$，令 $\mathbf{e}_1 = \mathbf{v}_1 - \mathbf{v}_0$、$\mathbf{e}_2 = \mathbf{v}_2 - \mathbf{v}_0$，则 $\hat{\mathbf{n}} = \text{normalize}(\mathbf{e}_1 \times \mathbf{e}_2)$。
2. **构建正交基（相机坐标系 / TBN 切线空间）**：已知前向向量 $\hat{\mathbf{f}}$ 和世界上方向 $\mathbf{u}_{\text{world}}$，右向量为 $\hat{\mathbf{r}} = \text{normalize}(\mathbf{f} \times \mathbf{u}_{\text{world}})$，真实上方向为 $\hat{\mathbf{u}} = \hat{\mathbf{r}} \times \hat{\mathbf{f}}$。
3. **2D 绕序判别**：`Vec2::cross(a, b)` 计算 $a_x b_y - a_y b_x$，其正负直接判断 `b` 相对 `a` 是逆时针（`> 0`）还是顺时针（`< 0`）。

```moonbit
// 从单个法线构造正交切线基
let n = @tmath.Vec3::new(0.0, 0.8, 0.6).normalize()
let t = n.any_orthonormal()
let b = n.cross(t)
// 此时 (t, b, n) 为两两垂直的单位向量！
```

---

## 1.6 包围体与射线求交原语

`tycho_math` 内置了基于向量代数的几何原语：
- **`Aabb2` / `Aabb3`**：轴对齐包围盒（`from_points`、`from_center_half_extents`、`expand`、`union`、`intersects`、`contains_point`）。
- **`Sphere`**：包围球（`new(center, radius)`、`intersects_aabb`、`intersects_sphere`）。
- **`Plane`**：平面 $\hat{\mathbf{n}} \cdot \mathbf{p} + d = 0$（`from_point_normal`、`signed_distance(p)`）。
- **`Ray`**：参数射线 $\mathbf{r}(t) = \mathbf{o} + t\hat{\mathbf{d}}, t \ge 0$（`intersect_aabb`、`intersect_plane`、`intersect_sphere`、`intersect_triangle`）。

---

## 1.7 小结与练习

### 小结
- 使用 `Vec3` 表示 3D 位置和方向；遵循右手坐标系（$+X$ 右，$+Y$ 上，$-Z$ 前）。
- 距离比较使用 `length_sq()` / `distance_sq()`，可能为零的向量使用 `try_normalize()`。
- 点积用于夹角、投影、光照与平面判别；叉积用于法线和正交基构造。

### 练习
1. 给定三角形顶点 $\mathbf{v}_0 = (0, 0, 0)$、$\mathbf{v}_1 = (1, 0, 0)$、$\mathbf{v}_2 = (0, 1, 0)$，使用 `Vec3::cross` 与 `normalize` 计算单位面法线，它指向哪条坐标轴？
2. 使用 `dot` 和 `cos` 编写 MoonBit 函数 `is_in_fov(cam_pos: Vec3, cam_forward: Vec3, target_pos: Vec3, half_fov_rad: Float) -> Bool`。
3. 解释为什么网格包围盒的 `Ray::intersect_aabb` 返回 `Some(t)` 时，内部三角形的 `Ray::intersect_triangle` 仍可能全部返回 `None`。
