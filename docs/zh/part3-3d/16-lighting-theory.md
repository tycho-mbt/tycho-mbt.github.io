# 第 16 章：光照理论与渲染方程

> **模块**：`laplaceliu/tycho_3d`（`Light`、`MaterialDesc`）、`laplaceliu/tycho`  
> **示例**：`examples/rhi/shadow-hdr`、`examples/rhi/pbr-showcase`、`examples/3d/hello`

在基于物理的渲染（第 17 章）普及之前，实时图形学经历了 Lambert 漫反射、Phong 与 Blinn-Phong 等经典局部光照模型，最终统一于 Kajiya 的**渲染方程**。理解这些经典模型及其物理局限，是编写与调试一切着色器的基础。

---

## 16.1 解析光源（`tycho_3d::Light`）

1. **平行光（`Light::directional`）**：如太阳光，光线平行且无距离衰减。
2. **点光源（`Light::point`）**：能量按球面积 $4\pi r^2$ 呈 $1/r^2$ 衰减，并乘以平滑截断窗函数 $w(d, R) = \text{saturate}(1 - (d/R)^4)^2$。
3. **聚光灯（`Light::spot`）**：在内外锥角 $\theta_{\text{inner}}, \theta_{\text{outer}}$ 之间平滑过渡。
4. **环境光与半球光（`Light::ambient`、`Light::hemisphere`）**：在天空色与地面色之间按法线 $Y$ 分量插值，模拟廉价间接光。

---

## 16.2 Lambert 余弦定律与能量守恒的 $\pi$ 因子

光线以倾斜角 $\theta$ 照射表面时，辐照度按 $\cos\theta = \max(\hat{\mathbf{n}}\cdot\hat{\mathbf{l}}, 0)$ 衰减。理想漫反射表面向半球各方向均匀散射光线，为满足能量守恒（$\int_{\Omega} c \cos\theta\,d\omega = \pi c \le 1$），Lambertian BRDF 必须除以 $\pi$：

$$f_d = \frac{\mathbf{c}_{\text{albedo}}}{\pi}$$

---

## 16.3 Phong 与 Blinn-Phong 高光模型

- **Phong**：计算反射向量 $\mathbf{r} = \text{reflect}(-\mathbf{l}, \mathbf{n})$ 并求 $(\mathbf{r}\cdot\mathbf{v})^s$。
- **Blinn-Phong**：改用半角向量 $\mathbf{h} = \text{normalize}(\mathbf{l} + \mathbf{v})$ 并求 $(\mathbf{n}\cdot\mathbf{h})^s$，消除了掠射角反射截断伪影，且与微表面理论（第 17 章）一致。

---

## 16.4 Kajiya 渲染方程

1986 年 James Kajiya 提出了统一所有光传输现象的积分方程：

$$L_o(\mathbf{p}, \omega_o) = L_e(\mathbf{p}, \omega_o) + \int_{\Omega} f_r(\mathbf{p}, \omega_i, \omega_o)\, L_i(\mathbf{p}, \omega_i)\, (\hat{\mathbf{n}} \cdot \omega_i)\, d\omega_i$$

其中 BRDF $f_r$ 必须满足**非负性**、**Helmholtz 互易性**（$f_r(\omega_i, \omega_o) = f_r(\omega_o, \omega_i)$）以及**能量守恒**。

---

## 16.5 小结与练习

### 小结
- Lambert 漫反射需除以 $\pi$ 以保证能量守恒；Blinn-Phong 半角向量是连接经典光照与微表面 PBR 的桥梁。
- 经典 Blinn-Phong 缺乏掠射角 Fresnel 增强与严格的能量守恒，将在第 17 章升级为 Cook-Torrance GGX。

### 练习
1. 在球坐标系下积分验证 $\int_{\Omega} \cos\theta\,d\omega = \pi$。
2. 解释局部光照（Local Illumination）与全局光照（Global Illumination）的本质区别。
