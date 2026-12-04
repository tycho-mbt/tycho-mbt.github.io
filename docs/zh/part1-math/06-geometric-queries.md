# 第 6 章：几何查询与相交测试

> **模块**：`laplaceliu/tycho_math`（`Ray`、`Plane`、`Aabb2`、`Aabb3`、`Sphere`、`Frustum`、`batch_frustum_cull`）、`laplaceliu/tycho_3d`（`picker.mbt`、`MeshBvh`）。

实时 3D 引擎每帧都在执行海量几何查询：视锥体剔除跳过相机外的网格，射线-三角形求交驱动鼠标拾取与阴影射线，包围盒重叠检测支撑碰撞宽相位（Broadphase）。本章系统推导核心求交算法并映射到 `tycho_math`。

---

## 6.1 平面与有向距离

空间平面由单位法线 $\hat{\mathbf{n}}$ 和偏移量 $d$ 定义：$\hat{\mathbf{n}} \cdot \mathbf{p} + d = 0$。任意点 $\mathbf{q}$ 到平面的**有向距离**为：

$$s(\mathbf{q}) = \hat{\mathbf{n}} \cdot \mathbf{q} + d$$

- $s(\mathbf{q}) > 0$：位于正半空间；$s(\mathbf{q}) < 0$：位于负半空间。
- 正交投影到平面：$\mathbf{q}_{\perp} = \mathbf{q} - s(\mathbf{q})\hat{\mathbf{n}}$（`plane.project_point(q)`）。

---

## 6.2 射线-平面与射线-球体求交

射线参数方程为 $\mathbf{r}(t) = \mathbf{o} + t\mathbf{d}\;(t \ge 0)$：
- **射线-平面**：代入平面方程得 $t = -\frac{\hat{\mathbf{n}} \cdot \mathbf{o} + d}{\hat{\mathbf{n}} \cdot \mathbf{d}}$（当 $|\hat{\mathbf{n}}\cdot\mathbf{d}| < \epsilon$ 时平行无交点）。
- **射线-球体**：令 $\mathbf{m} = \mathbf{o} - \mathbf{c}$，代入 $\|\mathbf{r}(t) - \mathbf{c}\|^2 = R^2$ 得一元二次方程（单位方向 $\hat{\mathbf{d}}$ 下 $b = \mathbf{m}\cdot\hat{\mathbf{d}},\; c = \mathbf{m}\cdot\mathbf{m} - R^2$），判别式 $\Delta = b^2 - c$：
  - $\Delta < 0$：未命中；$\Delta = 0$：相切；$\Delta > 0$：取最小非负根 $t = -b \pm \sqrt{\Delta}$。

---

## 6.3 射线-AABB：Slab（平板）求交法

轴对齐包围盒（`Aabb3`）是三个正交区间 $[b_{\min,i}, b_{\max,i}]$ 的交集。对每条轴 $i \in \{x, y, z\}$ 计算进入与离开时间（若 $d_i < 0$ 则交换）：

$$t_{0,i} = \frac{b_{\min,i} - o_i}{d_i}, \qquad t_{1,i} = \frac{b_{\max,i} - o_i}{d_i}$$

取最大进入时间 $t_{\text{enter}} = \max_i t_{0,i}$ 与最小离开时间 $t_{\text{exit}} = \min_i t_{1,i}$：

$$\text{相交} \iff t_{\text{enter}} \le t_{\text{exit}} \;\land\; t_{\text{exit}} \ge 0$$

::: warning IEEE 754 边界情况：$d_i = 0$
若射线平行于某轴（`d_i == 0.0`）且 `o_i` 恰好落在边界上，预计算 `1.0 / d_i` 会得到 `0.0 * inf = NaN`。实现时必须小心处理 `NaN` 对 `min`/`max` 的传播。
:::

---

## 6.4 射线-三角形：Möller–Trumbore 算法

利用**重心坐标** $(u, v)$ 参数化三角形：$\mathbf{T}(u, v) = \mathbf{v}_0 + u\mathbf{e}_1 + v\mathbf{e}_2$（其中 $\mathbf{e}_1 = \mathbf{v}_1 - \mathbf{v}_0,\;\mathbf{e}_2 = \mathbf{v}_2 - \mathbf{v}_0$，内部条件为 $u \ge 0, v \ge 0, u+v \le 1$）。令 $\mathbf{r}(t) = \mathbf{T}(u, v)$ 并应用克拉默法则（令 $\mathbf{p} = \mathbf{d}\times\mathbf{e}_2,\;\mathbf{q} = \mathbf{s}\times\mathbf{e}_1,\;\mathbf{s} = \mathbf{o} - \mathbf{v}_0,\;\text{det} = \mathbf{e}_1\cdot\mathbf{p}$）：

$$u = \frac{\mathbf{s} \cdot \mathbf{p}}{\text{det}}, \qquad v = \frac{\mathbf{d} \cdot \mathbf{q}}{\text{det}}, \qquad t = \frac{\mathbf{e}_2 \cdot \mathbf{q}}{\text{det}}$$

在 `tycho_math` 中直接调用 `ray.intersect_triangle(v0, v1, v2)`。

---

## 6.5 分离轴定理（SAT）与包围体测试

- **球-球**：$\|\mathbf{c}_1 - \mathbf{c}_2\|^2 \le (r_1 + r_2)^2$。
- **球-AABB**：将球心各分量钳位到 AABB 区间得到最近点 $\mathbf{q}$，检验 $\|\mathbf{q} - \mathbf{c}\|^2 \le r^2$。
- **OBB-OBB（分离轴定理 SAT）**：两个有向包围盒不相交，当且仅当存在一条分离轴使它们的投影区间不重叠。对于两个 OBB，共有 **15 条候选轴**：A 的 3 条面法线、B 的 3 条面法线、以及 $3 \times 3 = 9$ 条边向量叉积。

---

## 6.6 视锥体平面提取（Gribb–Hartmann）与包围盒变换

给定列主序 `view_proj` 矩阵 $M$（行向量为 $\mathbf{r}_0, \mathbf{r}_1, \mathbf{r}_2, \mathbf{r}_3$），由裁剪不等式 $-w_c \le x_c, y_c \le w_c$ 与 $0 \le z_c \le w_c$ 直接导出 6 个世界空间裁剪平面：
- 左/右：$\mathbf{r}_3 \pm \mathbf{r}_0$；下/上：$\mathbf{r}_3 \pm \mathbf{r}_1$；近/远：$\mathbf{r}_2$ 与 $\mathbf{r}_3 - \mathbf{r}_2$。

对 `Aabb3` 做平面测试时，只需取法线方向最远角点（Positive Vertex）即可在 $O(1)$ 时间内完成判别（`Frustum::from_view_proj` 与 `batch_frustum_cull`）。

变换局部 AABB 到世界空间时，**绝不能只变换 `min` 和 `max` 两点**；应变换中心 $\mathbf{c}' = A\mathbf{c}$，并按矩阵元素绝对值累加半尺寸 $h'_i = \sum_j |A_{ij}| h_j$（即 `aabb.transform(affine)`）。

---

## 6.7 小结与练习

### 小结
- Slab 算法与 Möller–Trumbore 是射线-盒与射线-三角形求交的基石。
- Gribb–Hartmann 算法直接从 `view_proj` 提取世界空间视锥体，驱动 `batch_frustum_cull`。

### 练习
1. 推导为什么将拾取射线用 `Affine3::inverse` 变换到局部空间且**不归一化方向向量**时，求出的参数 $t$ 仍然等于世界空间距离。
2. 解释为什么旋转 $45^\circ$ 后调用 `aabb.transform(affine)` 会使包围盒体积膨胀。
3. 编写 2D 重心坐标判别函数判断点 $P$ 是否位于三角形 $ABC$ 内部。
