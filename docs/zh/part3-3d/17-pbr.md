# 第 17 章：基于物理的渲染 (PBR)

> **模块**：`laplaceliu/tycho`、`laplaceliu/tycho_3d`  
> **示例**：`examples/rhi/pbr-showcase`、`examples/3d/hdr-ibl`、`examples/3d/clearcoat`、`examples/3d/iridescence-lamp`、`examples/3d/transmission`

![rhi/pbr-showcase screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/pbr-showcase/screenshot.png)
*`examples/rhi/pbr-showcase` —— Cook-Torrance GGX PBR、立方体贴图 IBL、3×3 PCF 阴影、HDR Bloom 与 ACES 色调映射。*

---

## 17.1 Cook-Torrance 微表面 BRDF

微表面理论将宏观表面视为大量朝向半角向量 $\mathbf{h} = \text{normalize}(\mathbf{l} + \mathbf{v})$ 分布的微小镜面。Cook-Torrance BRDF 将漫反射与微表面镜面反射结合为能量守恒的表达式：

$$f_r(\mathbf{l}, \mathbf{v}) = k_d \frac{\mathbf{c}_{\text{albedo}}}{\pi} + \frac{D(\mathbf{h}, \alpha)\, F(\mathbf{v}, \mathbf{h}, F_0)\, G(\mathbf{n}, \mathbf{v}, \mathbf{l}, \alpha)}{4 (\mathbf{n} \cdot \mathbf{l})(\mathbf{n} \cdot \mathbf{v})}$$

- **$D$（法线分布函数 Trowbridge-Reitz GGX）**：由粗糙度 $\alpha = r^2$ 控制微表面法线朝向 $\mathbf{h}$ 的概率密度。
- **$G$（几何遮蔽函数 Smith-Schlick GGX）**：描述微表面之间的自阴影与自遮挡。
- **$F$（Schlick Fresnel 近似）**：非金属（电介质）垂直入射反射率 $F_0 \approx 0.04$；金属 `metallic = 1.0` 时 $F_0 = \mathbf{c}_{\text{albedo}}$ 且漫反射 $k_d = (1 - F)(1 - \text{metallic}) = 0$。

---

## 17.2 `rhi/pbr-showcase` 四阶段 HDR 管线

1. **Pass 1 — 只写深度的阴影贴图 (`512×512 Depth24Stencil8`)**：从平行光视角渲染阴影深度并开启 `depth_bias`。
2. **Pass 2 — 天空盒 + 前向 PBR (`800×600 RGBA16F + Depth32F`)**：绘制环境天空盒与金属/非金属球阵及高亮度自发光球 `(6.0, 4.6, 2.4)`。
3. **Pass 3 — 半分辨率 Bloom (`400×300`)**：提取超出阈值 `1.15` 的 HDR 高光并执行可分离高斯水平/垂直模糊。
4. **Pass 4 — ACES 色调映射 (`RGBA8Srgb`)**：叠加 Bloom 并用 ACES 曲线将 HDR 压缩至可显示范围。

---

## 17.3 `tycho_3d` 扩展物理材质

![3d/iridescence-lamp screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/iridescence-lamp/screenshot.png)
*`examples/3d/iridescence-lamp` —— 二进制 glTF、物理玻璃透射、薄膜干涉虹彩与 HDR 天空。*

`MaterialDesc` 支持现代 glTF 2.0 物理扩展：清漆（`with_clearcoat`）、织物绒毛（`with_sheen`）、薄膜虹彩（`with_iridescence`）与折射玻璃透射（`with_transmission`）。

---

## 17.4 小结与练习

### 小结
- PBR 通过 Cook-Torrance GGX 与金属度/粗糙度工作流保证物理能量守恒；必须在 `RGBA16F` 线性空间完成光照后再做 ACES 色调映射。

### 练习
1. 为什么纯金属（`metallic = 1.0`）的漫反射分量 $k_d$ 等于零？
2. 在 `rhi/pbr-showcase` 中，为什么自发光球 `(6.0, 4.6, 2.4)` 会产生柔和的光晕，而普通漫反射球不会？
