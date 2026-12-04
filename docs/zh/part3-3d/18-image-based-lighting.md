# 第 18 章：基于图像的光照 (IBL) 与球谐函数

> **模块**：`laplaceliu/tycho_3d`（`HdrImage`、`decode_hdr`、`equirect_environment_cubemap`、`set_environment`、`set_procedural_environment`）  
> **示例**：`examples/3d/hdr-ibl`、`examples/3d/env-quality`、`examples/rhi/pbr-showcase`

现实世界中，物体不仅受几盏点光源照射，更沐浴在来自四面八方天空与地面的 HDR 环境光中。**基于图像的光照（IBL）** 将 $360^\circ$ 环境辐射存储为贴图，实时求解间接半球光照积分。

---

## 18.1 等距柱状投影与立方体贴图

`.hdr` 环境贴图通常以 $2:1$ **等距柱状投影（Equirectangular）** 存储，经 `equirect_environment_cubemap` 转换为 6 面**立方体贴图（Cubemap）**以便硬件无缝采样：

$$u = \frac{\text{atan2}(z, x)}{2\pi} + 0.5, \qquad v = \frac{\arccos(y)}{\pi}$$

## 18.2 漫反射 IBL 与球谐函数 (SH)

除了预卷积漫反射辐照度立方体贴图外，Ramamoorthi–Hanrahan 证明只需将环境光投影到前 **9 个实球谐基函数（$L = 0, 1, 2$，共 27 个 float）**，即可在像素着色器中零纹理采样地还原 $> 99\%$ 的漫反射环境光照。

## 18.3 镜面 IBL：Karis Split-Sum 近似

Brian Karis 将复杂的粗糙度相关镜面环境积分拆分为两个独立预计算的乘积：

$$\int_{\Omega} f_{\text{spec}}\, L_i\, (\hat{\mathbf{n}}\cdot\mathbf{l})\, d\mathbf{l} \;\approx\; \underbrace{\text{PrefilterMap}(\mathbf{R}, \text{roughness})}_{\text{按粗糙度降采样 Mip 链}} \cdot \underbrace{(F_0 \cdot A + B)}_{\text{2D BRDF 积分 LUT}}$$

```glsl
vec3 R = reflect(-V, N);
vec3 prefiltered = textureLod(uPrefilterMap, R, roughness * 4.0).rgb;
vec2 brdf = texture(uBrdfLUT, vec2(max(dot(N, V), 0.0), roughness)).rg;
vec3 specular_ibl = prefiltered * (F0 * brdf.x + brdf.y);
```

---

## 18.4 小结与练习

### 小结
- 漫反射 IBL 可用预卷积贴图或 9 系数球谐函数表示；镜面 IBL 采用 Karis Split-Sum（预滤波 Mip 链 + 2D BRDF LUT）。

### 练习
1. 为什么 BRDF 积分 LUT 仅依赖于 `ndotv` 和 `roughness`，而与具体的 `F0` 无关？
2. 为什么 HDR 环境贴图必须使用浮点格式（`RGBA16F` / RGBE）而非 `RGBA8`？
