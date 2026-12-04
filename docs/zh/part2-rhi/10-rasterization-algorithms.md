# 第 10 章：深入光栅化管线

> **模块**：`laplaceliu/tycho`（`PipelineDesc`、`set_viewport`、`set_scissor`）、`laplaceliu/tycho_math`（`ClipSpace`、`perspective_rh_reverse`）。

现代 GPU 如何将裁剪空间中的三角形顶点变成屏幕上的像素，并正确插值纹理坐标与颜色？本章深入剖析硬件光栅化管线的核心数学：齐次裁剪、视口变换、边缘函数光栅化、**透视校正插值**、非线性深度精度以及像素四元组导数（`dFdx`/`dFdy`）。

---

## 10.1 齐次裁剪与视口变换

顶点着色器输出的 `gl_Position = (x_c, y_c, z_c, w_c)` 处于裁剪空间。几何体在透视除法前按 6 个不等式（对 `[0, 1]` 深度为 $-w_c \le x_c, y_c \le w_c$ 与 $0 \le z_c \le w_c$）执行 **Sutherland–Hodgman 多边形裁剪**，避免 $w_c \le 0$（相机背后顶点）除以零或翻转投影。

随后执行**透视除法**得到 NDC：$(x_d, y_d, z_d) = (x_c/w_c,\; y_c/w_c,\; z_c/w_c)$，再经视口变换映射到像素坐标 $(p_x, p_y)$（注意 Vulkan 中 `ClipSpace::Vulkan` 的 $Y$ 轴向下）。

---

## 10.2 边缘函数与三角形光栅化

给定 2D 屏幕顶点 $\mathbf{v}_0, \mathbf{v}_1, \mathbf{v}_2$，边 $\mathbf{v}_i \to \mathbf{v}_j$ 的有向**边缘函数**定义为 2D 叉积：

$$E_{ij}(x, y) = (x - x_i)(y_j - y_i) - (y - y_i)(x_j - x_i)$$

像素中心 $(x, y)$ 位于逆时针三角形内部，当且仅当三条边缘函数同时 $\ge 0$（边界共享边采用 **Top-Left 填充规则** 防止相邻三角形重复绘制或漏缝）。重心坐标直接由边缘函数比值给出：

$$\lambda_0 = \frac{E_{12}(x, y)}{E_{12}(\mathbf{v}_0)}, \qquad \lambda_1 = \frac{E_{20}(x, y)}{E_{20}(\mathbf{v}_1)}, \qquad \lambda_2 = 1 - \lambda_0 - \lambda_1$$

---

## 10.3 透视校正插值（Perspective-Correct Interpolation）

在屏幕空间直接用 $(\lambda_0, \lambda_1, \lambda_2)$ 线性插值纹理坐标 $(u, v)$ 会导致严重的**纹理扭曲（Affine Texture Warping）**——因为透视投影是非线性的！

### 数学推导
可以证明，在屏幕空间中**真正呈线性**的量是 $\frac{a}{w_c}$ 与 $\frac{1}{w_c}$！因此 GPU 光栅器插值：

$$a_{\text{correct}}(x, y) = \frac{\lambda_0 \frac{a_0}{w_0} + \lambda_1 \frac{a_1}{w_1} + \lambda_2 \frac{a_2}{w_2}}{\lambda_0 \frac{1}{w_0} + \lambda_1 \frac{1}{w_1} + \lambda_2 \frac{1}{w_2}}$$

同样，屏幕空间中的深度 $z_{\text{ndc}} = z_c / w_c$ 也是线性的（保证硬件 Early-Z / Hi-Z 可以直接在屏幕空间插值深度）。

---

## 10.4 像素四元组（Quad）与 Mipmap 级别选择

GPU 始终以 **$2 \times 2$ 像素四元组（Quad）** 为单位并行执行片段着色器，以便通过相邻像素差分免费计算偏导数 `dFdx(uv)` 与 `dFdy(uv)`。纹理采样器利用导数计算像素在纹理空间覆盖的纹素跨度，从而确定 Mipmap 层级：

$$\lambda = \log_2\!\Big(\max\big(\|\tfrac{\partial \mathbf{uv}}{\partial x}\| \cdot W,\; \|\tfrac{\partial \mathbf{uv}}{\partial y}\| \cdot H\big)\Big)$$

::: warning 为什么条件分支内禁止调用带隐式导数的 `texture()`？
如果在 `if (...)` 分支内只有部分像素执行 `texture()`，四元组内另一半线程被掩码屏蔽，会导致 `dFdx`/`dFdy` 读取垃圾值、选出错误的 Mipmap 级别！在分支内应改用 `textureLod()` 显式指定层级。
:::

---

## 10.5 小结与练习

### 小结
- 裁剪必须在透视除法前（裁剪空间）完成；光栅化使用边缘函数与 Top-Left 规则。
- 属性插值必须经过 $1/w$ 透视校正，否则会出现仿射纹理扭曲。
- $2\times 2$ 像素四元组提供了 `dFdx`/`dFdy` 导数以实现自动 Mipmap 选择。

### 练习
1. 推导为什么在透视投影下，屏幕空间深度 $z_{\text{ndc}}$ 随视空间距离 $z_{\text{view}}$ 呈 $1/z$ 非线性变化，并说明 Reversed-Z 如何改善远景精度。
2. 说明为什么细长斜三角形会降低 $2\times 2$ 像素四元组的利用效率（Quad Overdraw）。
