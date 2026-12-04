# 第 22 章：动画数学：关键帧、蒙皮与形变

> **模块**：`laplaceliu/tycho_3d`（`Clock`、`AnimationClip`、`AnimationMixer`、`AnimationAction`、`create_skinned_mesh_node`、`create_morph_mesh_node`）  
> **示例**：`examples/3d/animation`、`examples/3d/skinning`、`examples/3d/morph`、`examples/3d/gltf-animation`

---

## 22.1 关键帧轨道与插值模式

`AnimationClip` 由 `Vec3Track`（平移/缩放）与 `QuatTrack`（旋转）组成，支持三种 glTF 2.0 插值模式（`GltfAnimationInterpolation`）：
- **`Step`**：阶跃保持上一个关键帧（适合瞬切动作）。
- **`Linear`**：向量使用 `lerp`，四元数使用最短路径 `slerp`。
- **`CubicSpline`**：三次 Hermite 样条（每个关键帧存储入切线 $b_k$、值 $v_k$、出切线 $a_k$），在 $t \in [0, 1]$、步长 $\Delta t$ 内按 $(2t^3-3t^2+1)v_k + \Delta t(t^3-2t^2+t)a_k + (-2t^3+3t^2)v_{k+1} + \Delta t(t^3-t^2)b_{k+1}$ 求值。

`AnimationMixer` 支持多片段权重大混合、淡入淡出（`fade_in` / `fade_out`）与平滑交叉过渡（`cross_fade`）。

---

## 22.2 线性混合蒙皮 (LBS) 与对偶四元数

骨骼动画中，每个顶点绑定最多 4 个关节索引与权重（$\sum w_i = 1$）。设关节 $i$ 在世界空间下的当前变换矩阵为 $M_i$、绑定姿势逆矩阵（Inverse Bind Matrix）为 $B_i^{-1}$，则 **线性混合蒙皮（Linear Blend Skinning）** 公式为：

$$\mathbf{v}' = \left(\sum_{i=1}^{4} w_i M_i B_i^{-1}\right)\mathbf{v}$$

LBS 计算极快，但在大幅度扭转关节（如手腕旋转 $180^\circ$）时会出现体积塌陷的 **“糖果包装纸伪影（Candy-Wrapper Artifact）”**；**对偶四元数蒙皮（DQS）** 通过在四元数空间混合刚体旋转，可彻底消除体积塌陷。

---

## 22.3 形变目标（Morph Targets）与阻尼弹簧

- **形变目标（Blend Shapes）**：用于面部表情与布料褶皱，顶点在基准位置上叠加稀疏偏移量：$\mathbf{v} = \mathbf{v}_0 + \sum_k w_k \Delta\mathbf{v}_k$（`set_morph_weights`）。
- **临界阻尼弹簧（Critically Damped Spring）**：在 `examples/general/frog-ferry` 的 `FrogStack` 青蛙叠罗汉塔中，使用固定时间步长与半隐式欧拉/阻尼弹簧公式，使叠在船上的青蛙随划船加速度自然摇摆。

---

## 22.4 小结与练习

### 小结
- `AnimationMixer` 结合 `slerp` 与 `CubicSpline` 实现平滑动画过渡；GPU 蒙皮通过 $M_i B_i^{-1}$ 驱动角色骨骼。

### 练习
1. 为什么骨骼蒙皮必须先乘以绑定姿势逆矩阵 $B_i^{-1}$，再乘以当前全局矩阵 $M_i$？
2. 解释糖果包装纸伪影产生的原因（提示：两个相差 $180^\circ$ 的旋转矩阵直接线性相加会得到零矩阵）。
