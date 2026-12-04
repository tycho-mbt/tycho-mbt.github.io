# Chapter 2: Matrix Algebra

> **Module**: `laplaceliu/tycho_math` (`Mat2`, `Mat3`, `Mat4`, `GpuPackWriter`).

Matrices compactly encode linear transformations—scaling, rotation, shear—and, in $4 \times 4$ homogeneous form, translation and perspective projection.

## 2.1 Column-Major Convention

All matrices in `tycho_math` (`Mat2`, `Mat3`, `Mat4`) are stored in **column-major** order (`x_axis`, `y_axis`, `z_axis`, `w_axis`), matching GLSL, WGSL, SPIR-V, and Metal conventions directly.

A $4 \times 4$ matrix $M$ transforming a column vector $\mathbf{v}$ is written:

$$M \mathbf{v} = \begin{bmatrix} x_0 & y_0 & z_0 & w_0 \\ x_1 & y_1 & z_1 & w_1 \\ x_2 & y_2 & z_2 & w_2 \\ x_3 & y_3 & z_3 & w_3 \end{bmatrix} \begin{bmatrix} v_x \\ v_y \\ v_z \\ v_w \end{bmatrix}$$

```moonbit
let id = @tmath.Mat4::identity()
let m = @tmath.Mat4::from_cols(x_axis, y_axis, z_axis, w_axis)
let product = proj * view * model // applies model, then view, then proj
let transformed = product.mul_vec4(v)
```

## 2.2 Transpose, Determinant, and Inverse

- **Transpose** (`m.transpose()`): Swaps rows and columns ($M^T_{ij} = M_{ji}$). For an orthogonal rotation matrix $R$, $R^{-1} = R^T$.
- **Determinant** (`m.determinant()`): Measures signed volume scaling; a negative determinant indicates a reflection (which flips triangle winding).
- **Inverse** (`m.inverse()`): Returns `Mat4?` (`None` if singular).

### Normal Matrix

When a mesh is transformed by a non-uniform scale matrix $M$, surface normals **cannot** be transformed by $M$ directly—they must be transformed by the inverse transpose of the upper-left $3 \times 3$:

$$\mathbf{n}' = \text{normalize}\big((M_{3\times 3}^{-1})^T \mathbf{n}\big)$$

Tycho provides `m.normal_matrix()` on both `Mat4` and `Affine3`, and `m3.inverse_transpose()` on `Mat3`.

## 2.3 GPU Packing (`std140` and `std430`)

Uploading matrices and vectors to GPU uniform buffers (UBO) or storage buffers (SSBO) requires strict alignment rules. `GpuPackWriter` handles `GpuLayout::Std140` and `GpuLayout::Std430` padding automatically:

```moonbit
let w = @tmath.GpuPackWriter::std140()
w.push_mat4(view_proj)          // 16 floats (64 bytes)
w.push_vec3_padded(cam_pos, 0.0) // vec3 + 4-byte pad = 16 bytes
w.push_vec4(light_color)
let floats = w.as_floats()      // ready for buf.upload_floats(floats, 0, -1)
```

This eliminates manual float-array offset bookkeeping in shader uniform structs.
