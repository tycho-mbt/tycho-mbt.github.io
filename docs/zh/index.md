---
layout: home

hero:
  name: "Tycho 图形学教程"
  text: "纯 MoonBit 3D 游戏编程"
  tagline: "一套纯 MoonBit 图形技术栈，横跨 Vulkan、Direct3D 12、Metal 与 WebGPU —— 从向量矩阵数学、RHI 渲染管线到 PBR、光线查询、2D、UI 与 NURBS。"
  actions:
    - theme: brand
      text: 开始阅读（第 1 章）
      link: /zh/part1-math/01-vectors
    - theme: alt
      text: 快速开始与环境搭建
      link: /zh/getting-started/setup
    - theme: alt
      text: GitHub 仓库
      link: https://github.com/tycho-mbt/tycho

features:
  - title: "第一部分 — 3D 数学基础"
    details: "向量、矩阵、四元数、样条曲线与 NURBS 数学、几何相交测试、色彩科学与色调映射、蒙特卡洛采样。"
  - title: "第二部分 — 光栅化与 RHI 基础"
    details: "裁剪、边缘函数、透视校正插值、着色器反射、缓冲区、纹理、混合、深度/模板、MSAA 与计算着色器。"
  - title: "第三部分 — 光照、实时 3D 与子系统"
    details: "渲染方程、PBR、IBL 与球谐函数、法线贴图、阴影、动画数学、BVH 与剔除、光线追踪、网格着色器、2D、UI 与 NURBS。"
  - title: "第四部分 — 底层后端与完整游戏"
    details: "Vulkan、DX12、Metal、WebGPU 与 WSI 底层绑定 —— 最终集成于 3D + 2D HUD 完整游戏 Frog Ferry。"
---

## 视觉效果展示

本书每一章均配有 [`tycho-mbt/examples`](https://github.com/tycho-mbt/examples) 中可运行、经过无头像素验证的真实示例。

<div class="screenshot-grid">
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/pbr-showcase/screenshot.png" alt="3D PBR Showcase" />
    <p><strong>第 17–18 章 — PBR 与 IBL</strong>：Cook-Torrance GGX、立方体贴图 IBL、3×3 PCF 阴影、HDR Bloom 与 ACES（<code>rhi/pbr-showcase</code>）。</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/iridescence-lamp/screenshot.png" alt="Iridescence Lamp" />
    <p><strong>第 17 与 21 章 — tycho_3d</strong>：二进制 glTF、物理玻璃透射、薄膜干涉虹彩与 HDR 天空（<code>3d/iridescence-lamp</code>）。</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/2d/showcase/screenshot.png" alt="2D Showcase" />
    <p><strong>第 26 章 — tycho_2d</strong>：Stencil-then-Cover 路径填充、渐变、TrueType 文本与毛玻璃背景模糊（<code>2d/showcase</code>）。</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/ui/gallery/screenshot.png" alt="UI Gallery" />
    <p><strong>第 26 章 — tycho_ui</strong>：声明式三棵树控件、响应式 <code>Signal[T]</code> 与 10 万级虚拟 ListView（<code>ui/gallery</code>）。</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/nurbs/surfaces/screenshot.png" alt="NURBS CAD Gallery" />
    <p><strong>第 26 章 — tycho_nurbs</strong>：拉伸、旋转、扫掠、放样及倒角齿轮，细分后交由 <code>tycho_3d</code> 渲染（<code>nurbs/surfaces</code>）。</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/general/frog-ferry/screenshot.png" alt="Frog Ferry" />
    <p><strong>第 28 章 — Frog Ferry</strong>：纯 MoonBit 打造的完整池塘摆渡游戏，融合 3D 世界与 2D HUD（<code>general/frog-ferry</code>）。</p>
  </div>
</div>

## 全书结构

本书参考 Frank D. Luna 经典著作《Introduction to 3D Game Programming with DirectX 12》的体例，从图形学数学根基出发，系统讲授 Tycho 统一 RHI、现代实时 3D 渲染算法及跨平台多后端系统编程：

| 部分 | 章节 | 核心主题与模块 |
|---|---|---|
| **第一部分：3D 数学基础** | 第 1 – 8 章 | 向量、矩阵、空间变换、旋转与四元数、曲线与样条、几何相交测试、色彩科学与色调映射、蒙特卡洛采样 —— `laplaceliu/tycho_math` |
| **第二部分：光栅化与 RHI 基础** | 第 9 – 15 章 | RHI 架构、光栅化算法与透视校正插值、着色器、缓冲区、纹理、混合/深度/模板/MSAA、计算着色器 —— `laplaceliu/tycho`, `tycho_shader`, `tycho_image` |
| **第三部分：光照、实时 3D 与子系统** | 第 16 – 26 章 | 渲染方程、PBR、IBL 与球谐函数、法线贴图、阴影、场景图、动画数学、BVH 与剔除、光线追踪与全局光照、网格着色器、2D/UI/NURBS —— `tycho_3d`, `tycho_geometry`, `tycho_2d`, `tycho_ui`, `tycho_nurbs` |
| **第四部分：底层后端与完整游戏** | 第 27 – 28 章 | `tycho_vulkan`, `tycho_dx12`, `tycho_metal`, `tycho_webgpu`, `tycho_window`, Frog Ferry |
