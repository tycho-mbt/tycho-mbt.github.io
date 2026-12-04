# 第 14 章：混合、深度/模板与 MSAA

> **示例**：`examples/rhi/depth`、`examples/rhi/msaa-offscreen`、`examples/rhi/pipeline-instancing`、`examples/rhi/rayquery-stencil`

![rhi/msaa-offscreen screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/msaa-offscreen/screenshot.png)
*`examples/rhi/msaa-offscreen` —— 4× MSAA 离屏渲染目标解析到单采样图像。*

---

## 14.1 深度缓冲与 Z-Fighting

- 标准深度：清屏 `1.0`，比较 `CompareOp::Less`。
- **Reversed-Z**（`tycho_3d` 默认）：清屏 `0.0`，比较 `CompareOp::Greater`，大幅缓解远景 Z-fighting。
- 阴影贴图或贴花等共面几何可开启 `depth_bias=true`。

## 14.2 模板测试（`Depth24Stencil8`）

24 位深度 + 8 位整数模板缓冲（0–255）用于平面镜面反射、物体轮廓描边以及 `tycho_2d` 的 **Stencil-then-Cover** 任意复杂矢量路径填充。录制命令时使用 `cmd.set_stencil_reference(ref_val)` 动态设置参考值。

## 14.3 Alpha 混合与渲染顺序

| `BlendMode` | 公式 | 适用场景 |
|---|---|---|
| `Opaque` | $\mathbf{C}_{\text{src}}$ | 不透明 3D 物体（先绘制，`depth_write=true`） |
| `Alpha` | $\alpha\mathbf{C}_{\text{src}} + (1 - \alpha)\mathbf{C}_{\text{dst}}$ | 半透明玻璃（需**从后向前排序**且 `depth_write=false`） |
| `Premultiplied` | $\mathbf{C}_{\text{src}} + (1 - \alpha)\mathbf{C}_{\text{dst}}$ | `tycho_2d` / `tycho_ui` 合成（消除黑边） |
| `Additive` | $\mathbf{C}_{\text{src}} + \mathbf{C}_{\text{dst}}$ | 粒子、火焰、Bloom 辉光 |

## 14.4 多重采样抗锯齿（4× MSAA）

在 `examples/rhi/msaa-offscreen` 中，创建 `SampleCount::X4` 渲染目标并指定 `resolve_target`，GPU 仅运行一次片段着色器而对 4 个子像素覆盖点取平均，在通道结束时硬件自动解析为抗锯齿图像。

---

## 14.5 小结与练习

### 小结
- 先画不透明物体，再按距离从后向前画半透明物体（关闭 `depth_write`）。
- 2D/UI 合成优先使用 `Premultiplied` 混合；离屏抗锯齿使用 `SampleCount::X4` + `resolve_target`。

### 练习
1. 解释为什么半透明物体必须关闭 `depth_write` 并按从后向前顺序绘制。
2. 为什么预乘 Alpha（`Premultiplied`）能消除透明贴图双线性过滤时的黑边？
