# 第 2 章：矩阵代数

> **模块**：`laplaceliu/tycho_math`（`Mat2`、`Mat3`、`Mat4`、`GpuPackWriter`）。  
> **双精度版本**：`laplaceliu/tycho_math/f64`（`DMat3`、`DMat4`）。

矩阵能够将线性变换（缩放、旋转、切变）以及仿射/射影变换（平移、透视投影）压缩进一个紧凑的代数对象中，使 GPU 可以用极少的乘加指令完成批量坐标变换。

---

## 2.1 矩阵乘法与线性组合

$m \times n$ 矩阵 $A$ 与 $n \times p$ 矩阵 $B$ 相乘得到 $m \times p$ 矩阵 $C = AB$，其中每个元素等于 $A$ 的第 $i$ 行与 $B$ 的第 $j$ 列的点积：

$$C_{ij} = \sum_{k=1}^{n} A_{ik} B_{kj}$$

### Tycho 的列主序（Column-Major）约定

`tycho_math` 中的 `Mat2`、`Mat3`、`Mat4` 均采用**列主序**存储（`x_axis`、`y_axis`、`z_axis`、`w_axis`），与 GLSL、WGSL、SPIR-V 和 Metal 完全一致。变换列向量 $\mathbf{v}$ 时，矩阵写在**左侧**：

$$\mathbf{v}' = M \mathbf{v} = v_x \mathbf{c}_0 + v_y \mathbf{c}_1 + v_z \mathbf{c}_2 + v_w \mathbf{c}_3$$

这一公式揭示了一个非常直观的几何事实：**变换矩阵的每一列，正是标准基向量 $\hat{\mathbf{i}}, \hat{\mathbf{j}}, \hat{\mathbf{k}}$ 经过该变换后的像！**

```moonbit
let scale = @tmath.Mat4::from_scale(@tmath.Vec3::new(2.0, 1.0, 1.0))
let rot = @tmath.Mat4::from_rotation_y(@tmath.FRAC_PI_2)
let trans = @tmath.Mat4::from_translation(@tmath.Vec3::new(0.0, 3.0, -5.0))

// 矩阵乘法满足结合律，但不满足交换律！
// 从右向左依次作用：先缩放，再旋转，最后平移：
let model = trans * rot * scale
let world_pos = model.transform_point3(@tmath.Vec3::new(1.0, 0.0, 0.0))
```

::: tip 如何阅读变换链
因为列向量位于右侧（$M_3 M_2 M_1 \mathbf{v}$），离 $\mathbf{v}$ 最近的矩阵 $M_1$ **最先**作用，最左边的矩阵 $M_3$ **最后**作用。
:::

---

## 2.2 单位矩阵、转置、行列式与逆矩阵

- **单位矩阵**（`Mat4::identity()`）：主对角线为 $1$，其余为 $0$，满足 $MI = IM = M$。
- **转置**（`m.transpose()`）：行列互换 $(M^T)_{ij} = M_{ji}$。对**正交旋转矩阵** $R$（各列两两垂直且为单位向量），有 $R^{-1} = R^T$——求纯旋转矩阵的逆只需一次免费转置！
- **行列式**（`m.determinant()`）：度量变换对有向面积（2D）或有向体积（3D）的缩放倍率。$\det(M) = 0$ 表示矩阵奇异（不可逆）；$\det(M) < 0$ 表示包含镜像反射（会翻转三角形绕序）。
- **逆矩阵**（`m.inverse() -> Mat4?`）：满足 $M M^{-1} = I$，且 $(AB)^{-1} = B^{-1}A^{-1}$。若 $M$ 将局部坐标变换到世界空间，则 $M^{-1}$ 将世界射线变换回局部空间（用于 BVH 拾取）。

---

## 2.3 变换点、方向与法线

在齐次坐标中，3D **点**的 $w = 1$（受平移影响），3D **方向**的 $w = 0$（忽略平移）：
- `m.transform_point3(p)`：计算 $(M \cdot [p_x, p_y, p_z, 1]^T)_{xyz}$
- `m.transform_vector3(d)`：计算 $(M \cdot [d_x, d_y, d_z, 0]^T)_{xyz}$
- `m.project_point3(p)`：乘以 $M$ 后执行透视除法（除以 $w'$）

### 为什么表面法线必须使用逆转置矩阵？

假设网格在 $X$ 轴被非均匀拉伸为 $2$ 倍。如果直接用 $(2, 1, 1)$ 缩放法线 $(1, 1, 0)$，得到的 $(2, 1, 0)$ **不再垂直于拉伸后的表面**！

为了保持垂直关系 $(\mathbf{n}')^T \mathbf{t}' = 0$（其中 $\mathbf{t}' = A\mathbf{t}$）：

$$(\mathbf{n}')^T \mathbf{t}' = \mathbf{n}^T (A^{-1} A) \mathbf{t} = \big((A^{-1})^T \mathbf{n}\big)^T (A \mathbf{t}) = 0$$

因此，法线必须用左上角 $3 \times 3$ 矩阵的**逆转置**来变换：

$$\mathbf{n}' = \text{normalize}\big((A^{-1})^T \mathbf{n}\big)$$

```moonbit
let normal_mat = model.normal_matrix() // 返回左上角 3x3 的逆转置 Mat3
let world_normal = normal_mat.mul_vec3(local_normal).normalize()
```

---

## 2.4 GPU 内存对齐（`std140` 与 `std430`）

将矩阵和向量上传到 GPU Uniform 缓冲区（UBO）或存储缓冲区（SSBO）时，必须严格遵守对齐规则（例如 `std140` 中 `vec3` 按 16 字节对齐）。使用 `@tmath.GpuPackWriter` 可以彻底避免手动计算浮点偏移量：

```moonbit
let writer = @tmath.GpuPackWriter::std140()
writer.push_mat4(view_proj)            // 16 个 float（64 字节）
writer.push_mat4(light_vp)             // 16 个 float（64 字节）
writer.push_vec3_padded(cam_pos, 1.0)  // vec3 + 1 个 float 凑满 16 字节
writer.push_vec3_padded(sun_dir, 0.0)
writer.push_vec4(sun_color)
ubo.upload_floats(writer.as_floats(), 0, -1)
```

---

## 2.5 小结与练习

### 小结
- `tycho_math` 矩阵为列主序，变换从右向左作用（$M_3 M_2 M_1 \mathbf{v}$）。
- 位置用 `transform_point3`，方向用 `transform_vector3`，表面法线用 `normal_matrix()`。
- 使用 `GpuPackWriter::std140()` / `std430()` 自动对齐 GPU 缓冲区布局。

### 练习
1. 编程验证对于纯旋转矩阵 `R = Mat4::from_rotation_z(0.7)`，`R.transpose()` 与 `R.inverse().unwrap()` 在浮点误差范围内相等。
2. 构造非均匀缩放 `Mat4::from_scale(Vec3::new(3.0, 1.0, 1.0))`，验证当 `n.dot(t) == 0.0` 时，`normal_matrix().mul_vec3(n)` 仍与 `transform_vector3(t)` 垂直。
