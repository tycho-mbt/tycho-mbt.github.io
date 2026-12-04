# 第 5 章：曲线、样条与插值

> **模块**：`laplaceliu/tycho_math`（`lerp_f`、`smoothstep`）、`laplaceliu/tycho_geometry`（`catmull_rom_chain`、`tube`）、`laplaceliu/tycho_nurbs`（`KnotVector`、`BSpline[V]`、`NurbsCurve3`、`NurbsSurface3`）。

平滑的相机路径、角色动画轨迹、管道扫掠网格与精确 CAD 曲面，全部建立在参数曲线与样条插值之上。本章从线性插值与 `smoothstep` 出发，系统推导 Hermite、Catmull-Rom、Bézier、B 样条与 NURBS 的数学原理。

---

## 5.1 线性插值与 `smoothstep`

给定端点 $a, b$ 与参数 $t \in [0, 1]$，线性插值（`lerp_f`）为：

$$\text{lerp}(a, b, t) = (1 - t)a + tb$$

若希望起止速度为零（$C^1$ 连续），取满足 $h(0)=0, h(1)=1, h'(0)=h'(1)=0$ 的三次多项式，解得 **`smoothstep`**：

$$h(t) = 3t^2 - 2t^3, \qquad t = \text{clamp}\!\left(\frac{x - e_0}{e_1 - e_0}, 0, 1\right)$$

---

## 5.2 Hermite 样条与 Catmull-Rom 曲线

三次 **Hermite 样条** 由两个端点 $\mathbf{p}_0, \mathbf{p}_1$ 及其切线 $\mathbf{m}_0, \mathbf{m}_1$ 定义：

$$\mathbf{p}(t) = (2t^3 - 3t^2 + 1)\mathbf{p}_0 + (t^3 - 2t^2 + t)\mathbf{m}_0 + (-2t^3 + 3t^2)\mathbf{p}_1 + (t^3 - t^2)\mathbf{m}_1$$

**Catmull-Rom 样条**（对应 `@tgeo.catmull_rom_chain`）无需手动指定切线，而是自动取相邻控制点的割线作为切线：$\mathbf{m}_i = \frac{1}{2}(\mathbf{p}_{i+1} - \mathbf{p}_{i-1})$。按参数化方式可分为均匀（Uniform）、向心（Centripetal，$\alpha = 0.5$，可避免尖刺与自交）和弦长（Chordal）。

---

## 5.3 Bézier 曲线与 de Casteljau 算法

$n$ 次 Bézier 曲线由 Bernstein 基多项式加权控制点 $\mathbf{P}_0, \dots, \mathbf{P}_n$ 构成：

$$\mathbf{C}(t) = \sum_{i=0}^{n} B_{i,n}(t)\,\mathbf{P}_i, \qquad B_{i,n}(t) = \binom{n}{i}(1-t)^{n-i}t^i$$

**de Casteljau 算法** 通过反复线性插值在数值上稳定地求值并支持任意位置分割：

$$\mathbf{P}_i^{(r)}(t) = (1 - t)\mathbf{P}_i^{(r-1)}(t) + t\mathbf{P}_{i+1}^{(r-1)}(t)$$

---

## 5.4 B 样条与 NURBS（非均匀有理 B 样条）

单一高阶 Bézier 曲线牵一发而动全身（缺乏局部控制）。**B 样条** 在非递减节点向量 $U = \{u_0, u_1, \dots, u_m\}$ 上通过 **Cox–de Boor 递推公式** 定义局部支撑基函数 $N_{i,p}(u)$：

$$N_{i,0}(u) = \begin{cases} 1 & u_i \le u < u_{i+1} \\ 0 & \text{其他} \end{cases}, \qquad N_{i,p}(u) = \frac{u - u_i}{u_{i+p} - u_i} N_{i,p-1}(u) + \frac{u_{i+p+1} - u}{u_{i+p+1} - u_{i+1}} N_{i+1,p-1}(u)$$

### NURBS 作为 4D 齐次投影
普通多项式曲线无法精确表示圆、椭圆和圆锥曲线。**NURBS** 为每个控制点赋予权重 $w_i > 0$，本质上是 4D 齐次空间中的普通 B 样条 $\mathbf{P}_i^w = (w_i x_i, w_i y_i, w_i z_i, w_i)$ 再除以第四分量（透视投影回 3D）：

$$\mathbf{C}(u) = \frac{\sum_{i=0}^{n} N_{i,p}(u) w_i \mathbf{P}_i}{\sum_{i=0}^{n} N_{i,p}(u) w_i}$$

例如，取 9 个控制点构筑正方形并在角点赋予权重 $w = \cos(\pi/4) = \frac{\sqrt{2}}{2}$，即可**精确表示**一个完美的单位圆！

在 `laplaceliu/tycho_nurbs` 中：
- `BSpline[V]` 统一驱动 `DVec2`、`DVec3`、`DVec4`（齐次坐标）。
- `NurbsCurve3` 提供 `interpolate`（`Uniform` / `ChordLength` / `Centripetal`）、`fit`、`derivatives`、`arc_length`、`insert_knot`、`degree_elevate`。
- `NurbsSurface3` 提供 `extrude`、`revolve`、`sweep`、`loft` 与 `tessellate_adaptive`，并通过法线 $\mathbf{n} = \text{normalize}(\frac{\partial S}{\partial u} \times \frac{\partial S}{\partial v})$ 生成光滑曲面网格。

---

## 5.5 活动标架：Frenet 标架 vs. 旋转最小化标架 (RMF)

沿着 3D 曲线扫掠管道（`@tgeo.tube` / `NurbsSurface3::sweep`）时，需要在每个采样点构建局部正交标架 $(T, N, B)$：
- **Frenet-Serret 标架** 由二阶导数（曲率方向）决定法线，但在拐点处曲率为零，标架会突然翻转 $180^\circ$ 导致网格麻花扭曲！
- **旋转最小化标架（RMF / Bishop Frame）** 通过平行传输（`Quat::from_rotation_arc(T_i, T_{i+1})`）传递上一个法线，彻底消除扭曲。

---

## 5.6 小结与练习

### 小结
- `smoothstep` 提供 $C^1$ 缓入缓出；Catmull-Rom 自动穿过控制点；NURBS 通过齐次权重精确表达圆弧与自由 CAD 曲面。
- 管道扫掠必须使用旋转最小化标架（RMF）而非 Frenet 标架以避免拐点翻转。

### 练习
1. 验证 $h(t) = 3t^2 - 2t^3$ 在 $t = 0$ 和 $t = 1$ 处的导数均为 $0$。
2. 解释为什么 B 样条修改单个控制点 $\mathbf{P}_k$ 只影响节点区间 $[u_k, u_{k+p+1})$ 内的曲线形状。
3. 为什么双精度 `tycho_nurbs` 适合做曲面求交与节点插入，而渲染时只需 `tycho_nurbs_mesh` 降采样为 `Float` 网格？
