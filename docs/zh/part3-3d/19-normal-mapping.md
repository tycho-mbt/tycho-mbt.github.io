# 第 19 章：法线贴图与切线空间

> **模块**：`laplaceliu/tycho_geometry`（`MeshData::compute_tangents`）、`laplaceliu/tycho_3d`（`MaterialDesc::with_normal_tex`）  
> **示例**：`examples/3d/textures`、`examples/3d/gltf`

逐顶点法线无法表现砖缝、木纹与金属划痕等高频微几何细节。**法线贴图（Normal Mapping）** 在纹理中逐纹素存储局部扰动法线，在不增加三角形面数的前提下大幅提升表面立体感。

---

## 19.1 切线空间 (TBN) 与偏导推导

为了使同一张法线贴图能复用到任意旋转朝向的三角面上，法线存储于局部**切线空间 $(T, B, N)$**（$T$ 沿纹理 $+U$，$B$ 沿 $+V$，$N$ 沿几何法线）。

设三角形两条边为 $\mathbf{E}_1 = \mathbf{p}_1 - \mathbf{p}_0$、$\mathbf{E}_2 = \mathbf{p}_2 - \mathbf{p}_0$，对应的 UV 差值为 $(\Delta u_1, \Delta v_1)$ 与 $(\Delta u_2, \Delta v_2)$。由 $\mathbf{E}_i = \Delta u_i \mathbf{T} + \Delta v_i \mathbf{B}$ 求解 $2\times 2$ 线性方程组：

$$\begin{bmatrix} \mathbf{T}^T \\ \mathbf{B}^T \end{bmatrix} = \frac{1}{\Delta u_1 \Delta v_2 - \Delta u_2 \Delta v_1} \begin{bmatrix} \Delta v_2 & -\Delta v_1 \\ -\Delta u_2 & \Delta u_1 \end{bmatrix} \begin{bmatrix} \mathbf{E}_1^T \\ \mathbf{E}_2^T \end{bmatrix}$$

在 `tycho_geometry` 中调用 `mesh.compute_tangents()` 自动计算并存储 `Vec4(tx, ty, tz, handedness)`，其中 `w = ±1` 记录副切线手性符号（镜像 UV 展开时为 `-1`）。随后在片段着色器中进行 **Gram-Schmidt 正交化** 并构造 $TBN$ 矩阵将采样到的法线（`n * 2.0 - 1.0`）变换至世界空间。

::: warning 法线贴图必须使用线性格式
法线分量范围 $[-1, 1]$ 经 $(n \cdot 0.5 + 0.5)$ 编码到 $[0, 1]$，属于纯几何向量数据而非人眼颜色，**严禁**使用 `RGBA8Srgb`，必须使用线性 `RGBA8`！
:::

---

## 19.2 导数余切标架与视差遮挡贴图 (POM)

- **无顶点切线的余切标架**：当模型未提供切线属性时，可在片段着色器中利用 `dFdx(vWorldPos)`、`dFdy(vWorldPos)` 与 `dFdx(vUV)`、`dFdy(vUV)` 即时重构 $TBN$。
- **视差遮挡贴图（Parallax Occlusion Mapping）**：沿切线空间视线方向 $\mathbf{V}_{\text{ts}}$ 对高度图执行光线步进（Ray Marching），偏移采样 UV 以产生真实的凹凸自遮挡深度感。

---

## 19.3 小结与练习

### 小结
- `MeshData::compute_tangents()` 依据 UV 梯度构建切线向量及手性符号 `w`；法线贴图必须以线性 `RGBA8` 格式采样。

### 练习
1. 为什么镜像对称的角色模型 UV 需要 `tangent.w = -1.0`？如果忽略 `w` 直接用 `cross(N, T)` 会发生什么？
2. 解释为什么对法线贴图进行普通线性 Mipmap 降采样会使其变“平”（表面粗糙度看似降低）。
