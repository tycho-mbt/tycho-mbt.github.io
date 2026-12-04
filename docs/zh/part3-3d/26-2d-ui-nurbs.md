# 第 26 章：2D 矢量图形、声明式 UI 与 NURBS CAD

> **模块**：`laplaceliu/tycho_2d`、`laplaceliu/tycho_ui`、`laplaceliu/tycho_nurbs`、`laplaceliu/tycho_nurbs_mesh`  
> **示例**：`examples/2d/showcase`、`examples/ui/gallery`、`examples/nurbs/surfaces`

---

## 26.1 2D 矢量图形引擎 (`tycho_2d`)

![2d/showcase screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/2d/showcase/screenshot.png)
*`examples/2d/showcase` —— Stencil-then-Cover 路径、渐变、TrueType 文本与毛玻璃背景模糊。*

`tycho_2d` 受 Skia/Impeller 启发，提供 `PathBuilder` 路径构建、SVG 解析、路径布尔运算、`Stencil-then-Cover` 任意复杂路径填充、29 种混合模式、Oklab/Oklch 渐变、`ImageFilter` 滤镜 DAG（含 `BackdropFilter` 实时背景模糊）以及 TrueType / COLRv1 / MSDF 文本排版。

## 26.2 声明式 UI 框架 (`tycho_ui`)

![ui/gallery screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/ui/gallery/screenshot.png)
*`examples/ui/gallery` —— 三棵树架构、响应式 `Signal[T]`、明暗主题与 10 万级虚拟 `ListView`。*

`tycho_ui` 采用 Flutter 风格三棵树（Widget $\to$ Element $\to$ RenderNode）与细粒度 `Signal[T]` / `Computed[T]` 响应式状态管理，内置按钮、滑块、完整 IME 文本输入框、毛玻璃弹窗、虚拟化列表及 `WidgetTester` 无头 UI 测试框架。

## 26.3 NURBS CAD 内核 (`tycho_nurbs` & `tycho_nurbs_mesh`)

![nurbs/surfaces screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/nurbs/surfaces/screenshot.png)
*`examples/nurbs/surfaces` —— 拉伸、旋转、扫掠、放样及倒角齿轮细分渲染。*

`tycho_nurbs` 基于双精度 `tycho_math/f64` 提供通用 `BSpline[V]` 与齐次 NURBS 曲线/曲面建模（`extrude`、`revolve`、`sweep`、`loft`、求交、2D 偏置/倒角/CDT 三角剖分），并通过 `tycho_nurbs_mesh` 转换为 `tycho_geometry::MeshData` 交由 `tycho_3d` 渲染。

---

## 26.4 小结与练习

### 小结
- `tycho_2d`、`tycho_ui` 与 `tycho_nurbs` 共享统一的 RHI 与数学底座，实现 2D/UI/CAD 与 3D 场景的无缝融合。

### 练习
1. 解释为什么 `tycho_nurbs` 坚持用 `Double` 精度执行曲面求交与节点操作，仅在最终渲染前由 `tycho_nurbs_mesh` 转为 `Float`。
