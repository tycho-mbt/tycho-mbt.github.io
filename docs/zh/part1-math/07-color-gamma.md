# 第 7 章：光照、色彩、Gamma 与色调映射

> **模块**：`laplaceliu/tycho_2d`（`ColorSpace`、`GradientColorSpace`、`Color`）、`laplaceliu/tycho_3d`（`srgb_to_linear`、`hex`）、`laplaceliu/tycho`（`TextureFormat::{RGBA8Srgb, RGBA8, RGBA16F}`）。  
> **示例**：`examples/2d/color-space`、`examples/rhi/pbr-showcase`、`examples/rhi/shadow-hdr`

为什么在 8-bit 纹理中直接做光照加法会导致画面发暗、混合边缘发黑？为什么渲染必须在线性空间进行、最终输出又要经过 sRGB 编码与 ACES 色调映射？本章系统梳理辐射度学、色彩空间、Gamma 传输函数与 HDR 色调映射。

---

## 7.1 辐射度学基础物理量

| 物理量 | 符号 | 单位 | 含义 |
|---|---|---|---|
| 辐射通量（Radiant Flux） | $\Phi$ | $\text{W}$ | 单位时间内通过表面的总辐射能量 |
| 辐射强度（Intensity） | $I = d\Phi / d\omega$ | $\text{W/sr}$ | 单位立体角内的通量（点光源属性） |
| 辐照度（Irradiance） | $E = d\Phi / dA$ | $\text{W/m}^2$ | 单位面积接收到的辐射通量 |
| 辐射率（Radiance） | $L = d^2\Phi / (dA \cos\theta\,d\omega)$ | $\text{W/(m}^2\cdot\text{sr)}$ | **沿着一条射线传播的能量**（像素着色器直接计算该量） |

---

## 7.2 人类视觉、sRGB 与线性空间

人眼对暗部亮度变化远比亮部敏感（接近幂函数 $\approx x^{1/2.2}$）。如果在 8-bit（0–255）通道中线性存储亮度，暗部只有寥寥几个整数可用，会出现严重的**色带（Banding）**。

因此图像文件（PNG/JPEG）与显示器采用 **sRGB** 非线性编码，把更多比特分配给暗部。精确的 sRGB 转线性分段公式为：

$$C_{\text{linear}} = \begin{cases} C_{\text{srgb}} / 12.92 & C_{\text{srgb}} \le 0.04045 \\ \left(\dfrac{C_{\text{srgb}} + 0.055}{1.055}\right)^{2.4} & C_{\text{srgb}} > 0.04045 \end{cases}$$

### 为什么光照计算必须在“线性空间”？
假设两盏强度为 `0.5` 的线性光源照射白色表面，物理总亮度应为 $0.5 + 0.5 = 1.0$。若错误地在 sRGB 空间相加（$(0.5^{1/2.2} + 0.5^{1/2.2})^{2.2} \approx 2.17$），结果会严重偏亮！
- 颜色纹理（Albedo）使用 **`TextureFormat::RGBA8Srgb`**：GPU 采样时自动解码到线性空间。
- 渲染目标使用 **`RGBA16F`**（线性 HDR）或 **`RGBA8Srgb`**（写入时自动编码回 sRGB）。
- 数据纹理（法线、粗糙度、金属度）**必须**使用线性 **`RGBA8`**。

---

## 7.3 感知均匀色彩空间：`Oklab` 与 `Oklch`

在 sRGB 中对蓝色和黄色做线性插值，中间会经过一块发灰发暗的“泥泞区”。`tycho_2d` 支持在 `Oklab` / `Oklch`（`GradientColorSpace::Oklab` / `Oklch`）中插值渐变，保持恒定的感知亮度与饱满色度。`tycho_2d::ColorSpace` 还支持 `SRGB`、`LinearSRGB`、`DisplayP3`、`LinearDisplayP3`、`ExtendedSRGB` 与 `Rec2020`。

---

## 7.4 HDR 与色调映射（Tone Mapping）

真实阳光与自发光物体的辐射率远超 $1.0$。渲染到 `RGBA16F` 保留完整动态范围后，需要通过**色调映射算子**将 $[0, \infty)$ 平滑压缩到 $[0, 1]$：

1. **Reinhard**（`rhi/shadow-hdr`）：$C_{\text{out}} = \frac{C}{C + 1}$
2. **ACES Filmic**（Narkowicz 拟合，`rhi/pbr-showcase`）：高光自然向白点滚降（Hue shift），暗部对比度扎实：
   ```glsl
   vec3 aces(vec3 x) {
       return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
   }
   ```

---

## 7.5 小结与练习

### 小结
- 颜色纹理用 `RGBA8Srgb`，法线/粗糙度等数据纹理用 `RGBA8`，光照计算在线性 `RGBA16F` 空间完成，最后经 ACES 色调映射输出到 `RGBA8Srgb`。
- `Oklab`/`Oklch` 可避免 sRGB 渐变插值的灰暗失真。

### 练习
1. 计算 `srgb = 0.5` 对应的精确线性亮度值（提示：远小于 `0.5`，约 `0.214`）。
2. 解释为什么将 `RGBA8Srgb` 误用于法线贴图会导致表面光照整体偏移。
3. 对比 Reinhard 与 ACES 曲线在高亮度 $C = 10.0$ 处的输出表现。
