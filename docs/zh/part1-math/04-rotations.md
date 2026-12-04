# 第 4 章：深入旋转与四元数

> **模块**：`laplaceliu/tycho_math`（`Mat2`、`Mat3`、`Mat4`、`Quat`、`EulerOrder`）。

第 3 章简要介绍了如何用 `Quat` 旋转模型，但在真实 3D 引擎开发中，旋转往往是数学 Bug 最集中的地方：欧拉角万向锁、四元数双倍覆盖导致的最短路径翻转、矩阵与四元数互转、以及角速度积分后的数值漂移。本章从 2D 旋转出发，完整推导三维旋转的四大表示法。

---

## 4.1 二维旋转与三维基本旋转矩阵

在 2D 平面中，将基向量 $(1, 0)$ 和 $(0, 1)$ 逆时针旋转角度 $\theta$，分别得到 $(\cos\theta, \sin\theta)$ 和 $(-\sin\theta, \cos\theta)$，构成 2D 旋转矩阵：

$$R(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta \\ \sin\theta & \cos\theta \end{bmatrix}$$

扩展到 3D 右手坐标系，绕三个坐标轴的基本旋转矩阵分别为（`Mat3/Mat4::from_rotation_{x,y,z}`）：

$$R_x(\theta) = \begin{bmatrix} 1 & 0 & 0 \\ 0 & \cos\theta & -\sin\theta \\ 0 & \sin\theta & \cos\theta \end{bmatrix}, \quad R_y(\theta) = \begin{bmatrix} \cos\theta & 0 & \sin\theta \\ 0 & 1 & 0 \\ -\sin\theta & 0 & \cos\theta \end{bmatrix}, \quad R_z(\theta) = \begin{bmatrix} \cos\theta & -\sin\theta & 0 \\ \sin\theta & \cos\theta & 0 \\ 0 & 0 & 1 \end{bmatrix}$$

---

## 4.2 欧拉角与万向锁（Gimbal Lock）

`tycho_math` 支持全部 6 种 Tait-Bryan 欧拉角顺序：`EulerOrder::{XYZ, XZY, YXZ, YZX, ZXY, ZYX}`（`Quat::from_euler(order, a, b, c)`）。

### 万向锁数值算例
考虑 `EulerOrder::YXZ`（游戏相机常用顺序：$R = R_y(\psi) R_x(\theta) R_z(\phi)$）。当俯仰角 $\theta = \frac{\pi}{2}$（抬头 $90^\circ$）时，中间轴 $R_x(\pi/2)$ 将局部 $Z$ 轴旋转到与世界 $Y$ 轴重合！代入矩阵乘积可见：

$$R_y(\psi) R_x(\tfrac{\pi}{2}) R_z(\phi) = R_y(\psi + \phi) R_x(\tfrac{\pi}{2})$$

此时改变偏航角 $\psi$ 或滚转角 $\phi$ 会产生**完全相同的旋转效果**，系统丢失了一个自由度，相机或飞行器会在垂直方向附近发生剧烈抽搐。

---

## 4.3 轴角表示与 Rodrigues 旋转公式

绕任意单位轴 $\hat{\mathbf{u}}$ 旋转角度 $\theta$ 时，可将向量 $\mathbf{v}$ 分解为平行于 $\hat{\mathbf{u}}$ 的分量 $\mathbf{v}_{\parallel} = (\hat{\mathbf{u}}\cdot\mathbf{v})\hat{\mathbf{u}}$ 和垂直分量 $\mathbf{v}_{\perp} = \mathbf{v} - \mathbf{v}_{\parallel}$。平行分量不变，垂直分量在平面 $(\mathbf{v}_{\perp}, \hat{\mathbf{u}}\times\mathbf{v})$ 内旋转 $\theta$，即得 **Rodrigues 旋转公式**：

$$\mathbf{v}' = \mathbf{v}\cos\theta + (\hat{\mathbf{u}} \times \mathbf{v})\sin\theta + \hat{\mathbf{u}}(\hat{\mathbf{u}} \cdot \mathbf{v})(1 - \cos\theta)$$

在 `tycho_math` 中对应 `Mat4::from_axis_angle(axis, angle)` 与 `Quat::from_axis_angle(axis, angle)`。

---

## 4.4 四元数代数与旋转推导

四元数 $\mathbf{q} = w + x\mathbf{i} + y\mathbf{j} + z\mathbf{k} = (s, \mathbf{v})$ 满足 Hamilton 规则 $\mathbf{i}^2 = \mathbf{j}^2 = \mathbf{k}^2 = \mathbf{ijk} = -1$。

### 共轭、逆与模长
- **共轭**：$\mathbf{q}^* = (s, -\mathbf{v})$（`q.conjugate()`）
- **模长平方**：$\|\mathbf{q}\|^2 = \mathbf{q}\mathbf{q}^* = w^2 + x^2 + y^2 + z^2$
- **单位四元数之逆**：$\mathbf{q}^{-1} = \mathbf{q}^*$（`q.inverse()`）

### 用四元数旋转向量：$\mathbf{p}' = \mathbf{q}\mathbf{p}\mathbf{q}^{-1}$
取单位四元数 $\mathbf{q} = (\cos\frac{\theta}{2},\; \hat{\mathbf{u}}\sin\frac{\theta}{2})$ 和纯四元数 $\mathbf{p} = (0, \mathbf{v})$。展开 Hamilton 乘积 $\mathbf{q}\mathbf{p}\mathbf{q}^*$ 并利用半角公式 $\cos^2\frac{\theta}{2} - \sin^2\frac{\theta}{2} = \cos\theta$、$2\sin\frac{\theta}{2}\cos\frac{\theta}{2} = \sin\theta$，恰好化简为 Rodrigues 公式！在代码中直接调用 `q.mul_vec3(v)`。

### 双倍覆盖（Double Cover）：$\mathbf{q}$ 与 $-\mathbf{q}$
由于 $\cos\frac{\theta + 2\pi}{2} = -\cos\frac{\theta}{2}$ 且 $\sin\frac{\theta + 2\pi}{2} = -\sin\frac{\theta}{2}$，**$\mathbf{q}$ 与 $-\mathbf{q}$ 表示完全相同的 3D 旋转**！在插值前若 $\mathbf{q}_1 \cdot \mathbf{q}_2 < 0$，必须将 $\mathbf{q}_2$ 取反（`slerp` 内部自动处理），否则物体会绕远路多转一圈。

---

## 4.5 球面线性插值（`slerp`）、`nlerp` 与角速度积分

在单位超球面上沿大圆以恒定角速度从 $\mathbf{q}_0$ 插值到 $\mathbf{q}_1$（设 $\cos\Omega = \mathbf{q}_0 \cdot \mathbf{q}_1 \ge 0$）：

$$\text{slerp}(\mathbf{q}_0, \mathbf{q}_1, t) = \frac{\sin\big((1 - t)\Omega\big)}{\sin\Omega}\mathbf{q}_0 + \frac{\sin(t\Omega)}{\sin\Omega}\mathbf{q}_1$$

当 $\Omega \to 0$ 时 $\sin\Omega \to 0$，退化为 **`nlerp`**（线性插值后归一化，`q0.nlerp(q1, t)`）。`nlerp` 速度快、满足交换律，但角速度略有不均；`slerp` 角速度严格恒定。

### 角速度积分与数值漂移
在物理模拟中，已知角速度向量 $\boldsymbol{\omega}$（rad/s），四元数导数为 $\dot{\mathbf{q}} = \frac{1}{2}(0, \boldsymbol{\omega})\mathbf{q}$：

$$\mathbf{q}_{t+\Delta t} = \text{normalize}\!\left(\mathbf{q}_t + \frac{\Delta t}{2}(0, \boldsymbol{\omega})\mathbf{q}_t\right)$$

连续积分数百帧后，浮点舍入误差会使 $\|\mathbf{q}\|$ 偏离 $1.0$，必须定期调用 `q.normalize()`。

```moonbit
// 从一个方向平滑转向另一个方向
let align = @tmath.Quat::from_rotation_arc(current_fwd, target_dir)
let smooth = @tmath.Quat::identity().slerp(align, 0.15)
let next_rot = (smooth * current_rot).normalize()
```

---

## 4.6 小结与练习

### 小结
- 欧拉角直观但存在万向锁；矩阵无奇异点但占 9–16 个浮点；单位四元数仅需 4 个浮点，支持无缝 `slerp` 与便捷重归一化。
- 使用 `from_rotation_arc` 构造最短对齐旋转，使用 `rotate_towards` 限制最大角速度。

### 练习
1. 构造 `Quat::from_axis_angle(Vec3::unit_z(), FRAC_PI_2)`，手算并用代码验证其作用于 `Vec3::unit_x()` 的结果。
2. 解释为什么 `nlerp` 在小角度插值时与 `slerp` 几乎无差别，而在 $150^\circ$ 大角度旋转时角速度会明显先快后慢。
3. 为什么物理引擎每步积分后都必须对姿态四元数执行 `normalize()`？
