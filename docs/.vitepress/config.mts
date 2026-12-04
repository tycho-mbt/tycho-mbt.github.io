import { defineConfig } from 'vitepress'

const enSidebar = [
  {
    text: 'Getting Started',
    items: [
      { text: 'Introduction & Book Map', link: '/' },
      { text: 'Quick Start & Workspace Setup', link: '/getting-started/setup' },
      { text: 'Headless-First & Window Contract', link: '/getting-started/exwin-contract' },
    ],
  },
  {
    text: 'Part I — 3D Math Foundations',
    collapsed: false,
    items: [
      { text: 'Ch. 1: Vector Algebra', link: '/part1-math/01-vectors' },
      { text: 'Ch. 2: Matrix Algebra', link: '/part1-math/02-matrices' },
      { text: 'Ch. 3: Transformations & Projections', link: '/part1-math/03-transformations' },
      { text: 'Ch. 4: Rotations in Depth', link: '/part1-math/04-rotations' },
      { text: 'Ch. 5: Curves, Splines & Interpolation', link: '/part1-math/05-curves-interpolation' },
      { text: 'Ch. 6: Geometric Queries & Intersection', link: '/part1-math/06-geometric-queries' },
      { text: 'Ch. 7: Light, Color, Gamma & Tone Mapping', link: '/part1-math/07-color-gamma' },
      { text: 'Ch. 8: Probability, Sampling & Monte Carlo', link: '/part1-math/08-sampling-monte-carlo' },
    ],
  },
  {
    text: 'Part II — Rasterization & RHI Foundations',
    collapsed: false,
    items: [
      { text: 'Ch. 9: Architecture & Initialization', link: '/part2-rhi/09-initialization' },
      { text: 'Ch. 10: The Rasterization Pipeline in Depth', link: '/part2-rhi/10-rasterization-algorithms' },
      { text: 'Ch. 11: Shaders & The Rendering Pipeline', link: '/part2-rhi/11-pipeline-shaders' },
      { text: 'Ch. 12: Drawing, Uniforms & Push Constants', link: '/part2-rhi/12-drawing-buffers' },
      { text: 'Ch. 13: Textures, Samplers & Mipmaps', link: '/part2-rhi/13-textures-samplers' },
      { text: 'Ch. 14: Blending, Depth/Stencil & MSAA', link: '/part2-rhi/14-blending-stencil-msaa' },
      { text: 'Ch. 15: Compute Shaders & Storage Images', link: '/part2-rhi/15-compute' },
    ],
  },
  {
    text: 'Part III — Lighting, Real-Time 3D & Subsystems',
    collapsed: false,
    items: [
      { text: 'Ch. 16: Lighting Theory & the Rendering Equation', link: '/part3-3d/16-lighting-theory' },
      { text: 'Ch. 17: Physically Based Rendering', link: '/part3-3d/17-pbr' },
      { text: 'Ch. 18: Image-Based Lighting & SH', link: '/part3-3d/18-image-based-lighting' },
      { text: 'Ch. 19: Normal Mapping & Tangent Space', link: '/part3-3d/19-normal-mapping' },
      { text: 'Ch. 20: Shadows, Post-FX & Anti-Aliasing', link: '/part3-3d/20-shadows-postfx' },
      { text: 'Ch. 21: Geometry, Scene Graph & GPU-Driven', link: '/part3-3d/21-scene-geometry-gpu-driven' },
      { text: 'Ch. 22: Animation Mathematics', link: '/part3-3d/22-animation-math' },
      { text: 'Ch. 23: Spatial Structures & Culling', link: '/part3-3d/23-spatial-structures' },
      { text: 'Ch. 24: Ray Tracing Theory & GI', link: '/part3-3d/24-ray-tracing-theory' },
      { text: 'Ch. 25: Mesh Shaders & Inline Ray Query', link: '/part3-3d/25-mesh-rayquery' },
      { text: 'Ch. 26: 2D Vector, Declarative UI & NURBS', link: '/part3-3d/26-2d-ui-nurbs' },
    ],
  },
  {
    text: 'Part IV — Backends & Complete Game',
    collapsed: false,
    items: [
      { text: 'Ch. 27: Low-Level Backends & Matrix', link: '/part4-backends/27-backends-matrix' },
      { text: 'Ch. 28: Case Study — Frog Ferry', link: '/part4-backends/28-frog-ferry' },
    ],
  },
  {
    text: 'Appendices',
    items: [
      { text: 'Appendix A: Module & Crate Map', link: '/appendices/modules' },
    ],
  },
]

const zhSidebar = [
  {
    text: '快速开始',
    items: [
      { text: '简介与全书导览', link: '/zh/' },
      { text: '环境搭建与工作区', link: '/zh/getting-started/setup' },
      { text: '无头测试与窗口契约 (exwin)', link: '/zh/getting-started/exwin-contract' },
    ],
  },
  {
    text: '第一部分 — 3D 数学基础',
    collapsed: false,
    items: [
      { text: '第 1 章：向量代数', link: '/zh/part1-math/01-vectors' },
      { text: '第 2 章：矩阵代数', link: '/zh/part1-math/02-matrices' },
      { text: '第 3 章：空间变换与投影', link: '/zh/part1-math/03-transformations' },
      { text: '第 4 章：深入旋转与四元数', link: '/zh/part1-math/04-rotations' },
      { text: '第 5 章：曲线、样条与插值', link: '/zh/part1-math/05-curves-interpolation' },
      { text: '第 6 章：几何查询与相交测试', link: '/zh/part1-math/06-geometric-queries' },
      { text: '第 7 章：光照、色彩、Gamma 与色调映射', link: '/zh/part1-math/07-color-gamma' },
      { text: '第 8 章：概率、采样与蒙特卡洛积分', link: '/zh/part1-math/08-sampling-monte-carlo' },
    ],
  },
  {
    text: '第二部分 — 光栅化与 RHI 基础',
    collapsed: false,
    items: [
      { text: '第 9 章：RHI 架构与初始化', link: '/zh/part2-rhi/09-initialization' },
      { text: '第 10 章：深入光栅化管线', link: '/zh/part2-rhi/10-rasterization-algorithms' },
      { text: '第 11 章：着色器与渲染管线', link: '/zh/part2-rhi/11-pipeline-shaders' },
      { text: '第 12 章：绘制、Uniform 与推送常量', link: '/zh/part2-rhi/12-drawing-buffers' },
      { text: '第 13 章：纹理、采样器与 Mipmap', link: '/zh/part2-rhi/13-textures-samplers' },
      { text: '第 14 章：混合、深度/模板与 MSAA', link: '/zh/part2-rhi/14-blending-stencil-msaa' },
      { text: '第 15 章：计算着色器与存储图像', link: '/zh/part2-rhi/15-compute' },
    ],
  },
  {
    text: '第三部分 — 光照、实时 3D 与子系统',
    collapsed: false,
    items: [
      { text: '第 16 章：光照理论与渲染方程', link: '/zh/part3-3d/16-lighting-theory' },
      { text: '第 17 章：基于物理的渲染 (PBR)', link: '/zh/part3-3d/17-pbr' },
      { text: '第 18 章：基于图像的光照 (IBL) 与球谐函数', link: '/zh/part3-3d/18-image-based-lighting' },
      { text: '第 19 章：法线贴图与切线空间', link: '/zh/part3-3d/19-normal-mapping' },
      { text: '第 20 章：阴影、后处理与抗锯齿', link: '/zh/part3-3d/20-shadows-postfx' },
      { text: '第 21 章：几何体、场景图与 GPU 驱动渲染', link: '/zh/part3-3d/21-scene-geometry-gpu-driven' },
      { text: '第 22 章：动画数学：关键帧、蒙皮与形变', link: '/zh/part3-3d/22-animation-math' },
      { text: '第 23 章：空间数据结构与可见性剔除', link: '/zh/part3-3d/23-spatial-structures' },
      { text: '第 24 章：光线追踪理论与全局光照', link: '/zh/part3-3d/24-ray-tracing-theory' },
      { text: '第 25 章：网格着色器与内联光追查询', link: '/zh/part3-3d/25-mesh-rayquery' },
      { text: '第 26 章：2D 矢量图形、声明式 UI 与 NURBS', link: '/zh/part3-3d/26-2d-ui-nurbs' },
    ],
  },
  {
    text: '第四部分 — 底层后端与完整游戏',
    collapsed: false,
    items: [
      { text: '第 27 章：底层后端与跨平台矩阵', link: '/zh/part4-backends/27-backends-matrix' },
      { text: '第 28 章：综合实战 — Frog Ferry', link: '/zh/part4-backends/28-frog-ferry' },
    ],
  },
  {
    text: '附录',
    items: [
      { text: '附录 A：模块与仓库总览', link: '/zh/appendices/modules' },
    ],
  },
]

export default defineConfig({
  title: 'Tycho Graphics',
  description: '3D Game Programming & Graphics Architecture in Pure MoonBit',
  lastUpdated: true,

  head: [
    ['meta', { name: 'theme-color', content: '#5c7cfa' }],
  ],

  markdown: {
    math: true,
    lineNumbers: true,
    languageAlias: {
      moonbit: 'rust',
      'moonbit-pkg': 'json',
    },
  },

  locales: {
    root: {
      label: 'English',
      lang: 'en-US',
      themeConfig: {
        nav: [
          { text: 'Guide', link: '/getting-started/setup' },
          { text: 'Part I: Math', link: '/part1-math/01-vectors' },
          { text: 'Part II: RHI', link: '/part2-rhi/09-initialization' },
          { text: 'Part III: Lighting & 3D', link: '/part3-3d/17-pbr' },
          { text: 'Part IV: Backends', link: '/part4-backends/27-backends-matrix' },
          {
            text: 'Repositories',
            items: [
              { text: 'tycho-mbt/tycho', link: 'https://github.com/tycho-mbt/tycho' },
              { text: 'tycho-mbt/examples', link: 'https://github.com/tycho-mbt/examples' },
              { text: 'tycho-mbt org', link: 'https://github.com/tycho-mbt' },
            ],
          },
        ],
        sidebar: enSidebar,
        editLink: {
          pattern: 'https://github.com/tycho-mbt/tycho-mbt.github.io/edit/main/docs/:path',
          text: 'Edit this page on GitHub',
        },
        footer: {
          message: 'Tycho — Pure-MoonBit Native & Browser Graphics Stack',
          copyright: 'Copyright © 2026 tycho-mbt contributors',
        },
      },
    },
    zh: {
      label: '简体中文',
      lang: 'zh-CN',
      link: '/zh/',
      title: 'Tycho 图形学教程',
      description: '纯 MoonBit 3D 游戏编程与图形学架构',
      themeConfig: {
        nav: [
          { text: '快速开始', link: '/zh/getting-started/setup' },
          { text: '一、3D 数学', link: '/zh/part1-math/01-vectors' },
          { text: '二、光栅化与 RHI', link: '/zh/part2-rhi/09-initialization' },
          { text: '三、光照与 3D', link: '/zh/part3-3d/17-pbr' },
          { text: '四、后端与实战', link: '/zh/part4-backends/27-backends-matrix' },
          {
            text: '代码仓库',
            items: [
              { text: 'tycho-mbt/tycho', link: 'https://github.com/tycho-mbt/tycho' },
              { text: 'tycho-mbt/examples', link: 'https://github.com/tycho-mbt/examples' },
              { text: 'tycho-mbt 组织主页', link: 'https://github.com/tycho-mbt' },
            ],
          },
        ],
        sidebar: zhSidebar,
        outlineTitle: '本页目录',
        docFooter: {
          prev: '上一章',
          next: '下一章',
        },
        lastUpdatedText: '最后更新',
        editLink: {
          pattern: 'https://github.com/tycho-mbt/tycho-mbt.github.io/edit/main/docs/:path',
          text: '在 GitHub 上编辑此页',
        },
        footer: {
          message: 'Tycho — 纯 MoonBit 原生与浏览器图形技术栈',
          copyright: 'Copyright © 2026 tycho-mbt contributors',
        },
      },
    },
  },

  themeConfig: {
    socialLinks: [
      { icon: 'github', link: 'https://github.com/tycho-mbt/tycho' },
    ],
    search: {
      provider: 'local',
    },
  },
})
