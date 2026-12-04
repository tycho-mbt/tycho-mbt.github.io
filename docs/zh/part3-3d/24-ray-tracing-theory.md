# 第 24 章：光线追踪理论与全局光照

> **模块**：`laplaceliu/tycho_math`（`Ray`）、`laplaceliu/tycho_3d`（`Camera::screen_ray_pixels`、`set_ray_shadows`）、`laplaceliu/tycho`（`create_blas`、`create_tlas`）  
> **示例**：`examples/3d/ray-shadow`、`examples/rhi/rayquery-stencil`、`examples/dx12/rayquery`

---

## 24.1 Whitted 递归光线追踪与 Snell 折射定律

从相机像素生成主射线（`Camera::screen_ray_pixels`）后，Whitted 光线追踪在交点处递归发射阴影射线、镜面反射射线与折射射线（遵循 Snell 定律 $\eta_1 \sin\theta_1 = \eta_2 \sin\theta_2$；当根号内小于 $0$ 时发生**全反射 Total Internal Reflection**）。

## 24.2 路径追踪（Path Tracing）与全局光照

路径追踪通过蒙特卡洛积分（第 8 章）求解完整渲染方程：
1. 每次弹射按余弦或 GGX 分布随机采样下一跳方向，累积路径吞吐量 $\beta$。
2. **下一事件估计（NEE）** 与 **MIS**：每步显式采样直接光源，大幅降低噪点。
3. **俄罗斯轮盘赌（Russian Roulette）**：以存活概率 $q$ 随机终止深层路径，并将存活路径能量除以 $q$ 以保持**无偏性**。

在 Heckbert 光传输记号中，`LDE` 为直接漫反射，`LD*E` 为多次漫反射漫反射色溢（Color Bleeding），而 `LS+DE` 代表玻璃/水面聚焦产生的**焦散（Caustics）**。

## 24.3 混合渲染（Hybrid Rendering）

实时 60 FPS 引擎（包括 Tycho）通常采用**混合渲染**：主可见性交由高速光栅化处理，而对阴影（`tycho_3d::set_ray_shadows(true)`）、反射等光栅化短板环节，则利用 BLAS/TLAS 硬件内联光追查询（第 25 章）精确求交。

---

## 24.4 小结与练习

### 小结
- 路径追踪结合 NEE、MIS 与俄罗斯轮盘赌无偏求解全局光照；混合渲染将光栅化与硬件光线查询强强联合。

### 练习
1. 发射二次反射/阴影射线时，为什么必须将起点沿法线偏移微小量 `n.scale(0.001)`？
2. 解释为什么俄罗斯轮盘赌在随机终止部分路径后仍能保持积分期望无偏。
