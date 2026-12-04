import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'Tycho Graphics',
  description: '3D Game Programming & Graphics Architecture in Pure MoonBit',
  lang: 'en-US',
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

  themeConfig: {
    nav: [
      { text: 'Guide', link: '/getting-started/setup' },
      { text: 'Part I: Math', link: '/part1-math/01-vectors' },
      { text: 'Part II: RHI', link: '/part2-rhi/09-initialization' },
      { text: 'Part III: Lighting & 3D', link: '/part3-3d/17-pbr' },
      { text: 'Part IV: Backends & Game', link: '/part4-backends/27-backends-matrix' },
      {
        text: 'Repositories',
        items: [
          { text: 'tycho-mbt/tycho', link: 'https://github.com/tycho-mbt/tycho' },
          { text: 'tycho-mbt/examples', link: 'https://github.com/tycho-mbt/examples' },
          { text: 'tycho-mbt org', link: 'https://github.com/tycho-mbt' },
        ],
      },
    ],

    sidebar: [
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
    ],

    socialLinks: [
      { icon: 'github', link: 'https://github.com/tycho-mbt/tycho' },
    ],

    search: {
      provider: 'local',
    },

    footer: {
      message: 'Tycho — Pure-MoonBit Native & Browser Graphics Stack',
      copyright: 'Copyright © 2026 tycho-mbt contributors',
    },

    editLink: {
      pattern: 'https://github.com/tycho-mbt/tycho-mbt.github.io/edit/main/docs/:path',
      text: 'Edit this page on GitHub',
    },
  },
})
