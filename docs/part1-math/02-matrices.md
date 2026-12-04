# Chapter 2: Matrix Algebra

> **Module**: `laplaceliu/tycho_math` (`Mat2`, `Mat3`, `Mat4`, `GpuPackWriter`).  
> **Double-precision variant**: `laplaceliu/tycho_math/f64` (`DMat3`, `DMat4`).

Matrices allow us to represent linear transformations (scaling, rotation, shearing) and affine/projective transformations (translation, perspective projection) in a single compact algebraic object that GPUs can evaluate in a few multiply-add instructions.

---

## 2.1 Matrix Multiplication & Linear Combinations

An $m \times n$ matrix $A$ can be multiplied by an $n \times p$ matrix $B$ to produce an $m \times p$ matrix $C = AB$, where each entry is the dot product of row $i$ of $A$ with column $j$ of $B$:

$$C_{ij} = \sum_{k=1}^{n} A_{ik} B_{kj}$$

### Column-Major Convention in Tycho

`tycho_math` stores `Mat2`, `Mat3`, and `Mat4` in **column-major** order (`x_axis`, `y_axis`, `z_axis`, `w_axis`), matching GLSL, WGSL, SPIR-V, and Metal directly. When transforming a column vector $\mathbf{v}$, the matrix sits on the **left**:

$$\mathbf{v}' = M \mathbf{v} = v_x \mathbf{c}_0 + v_y \mathbf{c}_1 + v_z \mathbf{c}_2 + v_w \mathbf{c}_3$$

Notice this beautiful geometric interpretation: **the columns of a transformation matrix are simply the images of the standard basis vectors $\hat{\mathbf{i}}, \hat{\mathbf{j}}, \hat{\mathbf{k}}$!**

```moonbit
let scale = @tmath.Mat4::from_scale(@tmath.Vec3::new(2.0, 1.0, 1.0))
let rot = @tmath.Mat4::from_rotation_y(@tmath.FRAC_PI_2)
let trans = @tmath.Mat4::from_translation(@tmath.Vec3::new(0.0, 3.0, -5.0))

// Matrix multiplication is associative, NOT commutative!
// Applied right-to-left: scale first, then rotate, then translate:
let model = trans * rot * scale
let world_pos = model.transform_point3(@tmath.Vec3::new(1.0, 0.0, 0.0))
```

::: tip Reading Transformation Chains
Because column vectors sit on the right ($M_3 M_2 M_1 \mathbf{v}$), the matrix closest to $\mathbf{v}$ ($M_1$) is applied **first**, and the leftmost matrix ($M_3$) is applied **last**.
:::

---

## 2.2 Identity, Transpose, Determinant & Inverse

### Identity Matrix
The identity matrix $I$ has $1$s on the main diagonal and $0$s elsewhere (`Mat4::identity()`), satisfying $MI = IM = M$.

### Transpose
The transpose $M^T$ (`m.transpose()`) swaps rows and columns: $(M^T)_{ij} = M_{ji}$. Two crucial properties:
- $(AB)^T = B^T A^T$
- For an **orthonormal** rotation matrix $R$ (whose columns are mutually perpendicular unit vectors), $R^{-1} = R^T$. Inverting a pure rotation is just a free transpose!

### Determinant
The determinant $\det(M)$ (`m.determinant()`) measures how $M$ scales signed area (in 2D) or signed volume (in 3D):
- $\det(M) = 0$: The matrix is **singular** (it squashes space onto a plane, line, or point) and has **no inverse**.
- $\det(M) < 0$: The matrix includes a **reflection** (mirroring), which reverses triangle winding order (CCW becomes CW).

### Inverse
If $\det(M) \ne 0$, there exists a unique inverse $M^{-1}$ (`m.inverse() -> Mat4?`) such that $M M^{-1} = M^{-1} M = I$. Note that:

$$(AB)^{-1} = B^{-1} A^{-1}$$

If $A$ moves an object from local space to world space, $A^{-1}$ moves points from world space back into local space (for example, transforming a world-space picking ray into a mesh's local space before BVH traversal).

---

## 2.3 Transforming Points vs. Directions vs. Normals

In homogeneous coordinates, a 3D **point** has $w = 1$ (so translation affects it), while a 3D **direction** has $w = 0$ (so translation is ignored):

- `m.transform_point3(p)`: computes $(M \cdot [p_x, p_y, p_z, 1]^T)_{xyz}$
- `m.transform_vector3(d)`: computes $(M \cdot [d_x, d_y, d_z, 0]^T)_{xyz}$
- `m.project_point3(p)`: applies $M$ and performs perspective divide by $w'$ (used for projection matrices)

### Why Surface Normals Need the Inverse Transpose!

Suppose a mesh is scaled non-uniformly by $(2, 1, 1)$: it stretches horizontally by $2\times$. If you multiply a diagonal normal $\mathbf{n} = (1, 1, 0)$ by $(2, 1, 1)$, it becomes $(2, 1, 0)$—which is *no longer perpendicular* to the stretched surface!

To preserve perpendicularity $\mathbf{n}' \cdot \mathbf{t}' = 0$ for any tangent vector $\mathbf{t}' = A\mathbf{t}$:

$$(\mathbf{n}')^T \mathbf{t}' = \mathbf{n}^T (A^{-1} A) \mathbf{t} = ( (A^{-1})^T \mathbf{n} )^T (A \mathbf{t}) = 0$$

Therefore, normals must be transformed by the **inverse transpose** of the upper-left $3 \times 3$ matrix:

$$\mathbf{n}' = \text{normalize}\big((A^{-1})^T \mathbf{n}\big)$$

Tycho provides this directly:
```moonbit
let normal_mat = model.normal_matrix() // returns Mat3 = inverse_transpose of upper-left 3x3
let world_normal = normal_mat.mul_vec3(local_normal).normalize()
```

---

## 2.4 GPU Memory Layout (`std140` & `std430`)

When uploading matrices and vectors to GPU uniform buffers (UBO) or storage buffers (SSBO), GPUs enforce strict alignment rules:
- In **`std140`** (uniform buffers): `vec3` has 16-byte alignment (same as `vec4`), and array elements are padded to 16-byte boundaries. Putting a `float` right after a `vec3` packs into the 4th component, whereas putting another `vec3` skips 4 bytes!
- In **`std430`** (storage buffers): tighter packing is allowed, with `vec3` aligned to 16 bytes but arrays/structs not rounded up to 16-byte multiples unnecessarily.

Instead of manually counting float indices, use `@tmath.GpuPackWriter`:

```moonbit
let writer = @tmath.GpuPackWriter::std140()
writer.push_mat4(view_proj)            // 16 floats (64 bytes)
writer.push_mat4(light_vp)             // 16 floats (64 bytes)
writer.push_vec3_padded(cam_pos, 1.0)  // vec3 + 1 float packed into 16 bytes
writer.push_vec3_padded(sun_dir, 0.0)
writer.push_vec4(sun_color)
ubo.upload_floats(writer.as_floats(), 0, -1)
```

---

## 2.5 Summary & Exercises

### Summary
- `tycho_math` matrices are column-major; transformations apply right-to-left ($M_3 M_2 M_1 \mathbf{v}$).
- Use `transform_point3` ($w=1$) for positions, `transform_vector3` ($w=0$) for directions, and `normal_matrix()` for surface normals.
- Use `GpuPackWriter::std140()` / `std430()` to match shader buffer layouts without manual padding bugs.

### Exercises
1. Verify in code that for a pure rotation matrix `R = Mat4::from_rotation_z(0.7)`, `R.transpose()` equals `R.inverse().unwrap()` within floating-point tolerance.
2. Construct a non-uniform scale `Mat4::from_scale(Vec3::new(3.0, 1.0, 1.0))` and show that `normal_matrix().mul_vec3(n)` remains perpendicular to `transform_vector3(t)` when `n.dot(t) == 0.0`.
