# 第 20 章：阴影、后处理与抗锯齿

> **示例**：`examples/rhi/shadow-hdr`、`examples/rhi/mrt-postprocess`、`examples/3d/shadow-atlas`、`examples/3d/point-shadow`、`examples/3d/ssao`、`examples/3d/taa`

![3d/shadow-atlas screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/shadow-atlas/screenshot.png)
*`examples/3d/shadow-atlas` —— 多光源平铺阴影图集与 PCF 滤波。*

---

## 20.1 阴影贴图（Shadow Mapping）与 3×3 PCF

1. **阴影 Pass**：从光源视角（`lightVP`）将场景深度渲染至 `Depth24Stencil8` 纹理（开启 `depth_bias=true` 抑制阴影粉刺 Shadow Acne）。
2. **主 Pass**：将片元世界坐标变换到光源裁剪空间并采样 `sampler2DShadow`（`CompareOp::LessEqual`），使用 $3\times 3$ PCF 软化锯齿边缘。
3. **阴影图集与全向点光源阴影**：`tycho_3d` 将多盏平行光/聚光灯打包至单张 `ShadowAtlas`（`3d/shadow-atlas`），点光源则使用 6 面立方体贴图（`3d/point-shadow`）。

## 20.2 多重渲染目标 (MRT) 与 SSAO

`rhi/mrt-postprocess` 在一次几何通道中同时输出多个附件（G-Buffer：反照率 + 视空间法线 + 深度）。`tycho_3d` 的 **屏幕空间环境光遮蔽（SSAO）**（`with_ssao(true)`）从深度缓冲重建视空间位置，沿法线半球采样并统计被遮挡样本比例，使墙角与接触缝隙呈现自然的接触阴影。

## 20.3 时间抗锯齿 (TAA) 与大气雾

- **TAA（`with_taa(true)`、`3d/taa`）**：每帧对投影矩阵施加 Halton 亚像素抖动，通过运动向量重投影历史帧并与当前邻域钳位混合（`set_taa_history_weight`、`reset_taa`）。
- **大气雾**：`renderer.set_fog(@t3d.fog_linear(...))` 或 `@t3d.fog_exp2(...)`。

---

## 20.4 小结与练习

### 小结
- 阴影贴图需配合深度偏移与 PCF 消除粉刺与锯齿；MRT 支撑 SSAO 等屏幕空间后处理；TAA 跨帧摊销超采样成本。

### 练习
1. 在 `lit.frag` 中，为什么采样阴影纹理前要将 `lndc.z` 减去小偏移 `0.002`？若偏移过大又会出现什么伪影（Peter Panning）？
2. 相机瞬移切换镜头时，为什么必须调用 `renderer.reset_taa()`？
