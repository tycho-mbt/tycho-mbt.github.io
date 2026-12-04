# 第 8 章：概率、采样与蒙特卡洛积分

> **应用场景**：`tycho_3d`（SSAO 半球采样核、TAA Halton 抖动、Split-Sum IBL 预滤波、PCF 采样）、`tycho_math`。

第 16 章中的**渲染方程**是一个无法求得解析解的高维半球积分。现代实时渲染与离线路径追踪依赖**蒙特卡洛积分**与**低差异采样序列**在有限采样数内高效逼近真实积分值。

---

## 8.1 蒙特卡洛估计器与 $O(1/\sqrt{N})$ 收敛律

对于积分 $I = \int_{\Omega} f(x)\,dx$，从概率密度函数 $p(x)$ 抽取 $N$ 个独立样本 $X_1, \dots, X_N$，构造估计器：

$$\hat{I}_N = \frac{1}{N} \sum_{i=1}^{N} \frac{f(X_i)}{p(X_i)}$$

其数学期望 $E[\hat{I}_N] = \int_{\Omega} \frac{f(x)}{p(x)} p(x)\,dx = I$，因而是**无偏估计**。然而其标准差以 $O(1/\sqrt{N})$ 下降——噪点减半需要 $4\times$ 样本数！

---

## 8.2 低差异序列（Quasi-Monte Carlo）

纯伪随机数容易随机聚团，造成高方差噪点。**低差异序列**更均匀地铺满采样空间：
- **Van der Corput / Halton 序列**：将整数索引 $i$ 在素数基 $b$ 下翻转到小数点后（$\Phi_b(i)$）。`tycho_3d` 使用 2D Halton$(2, 3)$ 序列生成 **TAA 亚像素相机抖动**。
- **Hammersley 序列**：$(i/N, \Phi_2(i))$，适合样本总数 $N$ 固定的预计算（如 IBL 预滤波）。

```moonbit
// 教学示例：Base-2 Van der Corput 根逆（Radical Inverse）
fn radical_inverse_base2(bits_in : UInt) -> Float {
  let mut b = bits_in
  b = (b << 16) | (b >> 16)
  b = ((b & 0x55555555U) << 1) | ((b & 0xAAAAAAAAU) >> 1)
  b = ((b & 0x33333333U) << 2) | ((b & 0xCCCCCCCCU) >> 2)
  b = ((b & 0x0F0F0F0FU) << 4) | ((b & 0xF0F0F0F0U) >> 4)
  b = ((b & 0x00FF00FFU) << 8) | ((b & 0xFF00FF00U) >> 8)
  Float::from_int(b.reinterpret_as_int()) * 2.3283064365386963e-10
}
```

---

## 8.3 逆变换采样与半球采样

通过求目标 PDF 的累积分布函数 $P(x)$ 并求逆 $X = P^{-1}(\xi)$，可将均匀随机数 $\xi \in [0, 1)$ 映射为任意分布：
1. **均匀单位圆盘（Shirley–Chiu 同心映射）**：避免极坐标中心点聚团。
2. **余弦加权半球（$\text{PDF} = \frac{\cos\theta}{\pi}$）**：由 **Malley 方法**，在单位圆盘均匀采样 $(x, y)$ 后直接投影到半球高度 $z = \sqrt{1 - x^2 - y^2}$，恰好抵消渲染方程中的 $\cos\theta$！

---

## 8.4 GGX 重要性采样与多重重要性采样（MIS）

在预滤波光滑金属的环境反射时，光线集中在以粗糙度 $\alpha = r^2$ 为宽度的窄波瓣内。**GGX 重要性采样** 按 $p(\mathbf{h}) = D(\mathbf{h}, \alpha)(\mathbf{n}\cdot\mathbf{h})$ 集中生成半角向量 $\mathbf{h}$：

$$\cos\theta = \sqrt{\frac{1 - \xi_2}{1 + (\alpha^2 - 1)\xi_2}}, \qquad \phi = 2\pi \xi_1$$

当光源与 BRDF 各有尖峰时，**多重重要性采样（MIS）** 通过幂启发式（$\beta = 2$）加权融合多种采样策略，兼顾低噪点与无偏性。

---

## 8.5 小结与练习

### 小结
- 蒙特卡洛估计无偏但收敛慢（$O(1/\sqrt{N})$），需借助 Halton/Hammersley 低差异序列与重要性采样大幅降低方差。
- Tycho 在 TAA 抖动、SSAO 半球核与 Split-Sum IBL 中广泛使用上述采样技术。

### 练习
1. 证明当重要性采样 PDF 满足 $p(x) = f(x) / I$ 时，蒙特卡洛估计器的方差为零。
2. 计算前 6 个 2D Halton 序列点 $\big(\Phi_2(i), \Phi_3(i)\big)$。
3. 为什么在 SSAO 中需要用屏幕空间随机旋转纹理对每像素的半球采样核做旋转？
