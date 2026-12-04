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
      { text: 'Part II: RHI', link: '/part2-rhi/04-initialization' },
      { text: 'Part III: 3D & Subsystems', link: '/part3-3d/10-pbr-ibl' },
      { text: 'Part IV: Backends & Game', link: '/part4-backends/15-backends-matrix' },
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
        text: 'Part I — Mathematical Prerequisites',
        collapsed: false,
        items: [
          { text: 'Ch. 1: Vector Algebra', link: '/part1-math/01-vectors' },
          { text: 'Ch. 2: Matrix Algebra', link: '/part1-math/02-matrices' },
          { text: 'Ch. 3: Transformations & Projections', link: '/part1-math/03-transformations' },
        ],
      },
      {
        text: 'Part II — RHI & Pipeline Foundations',
        collapsed: false,
        items: [
          { text: 'Ch. 4: Architecture & Initialization', link: '/part2-rhi/04-initialization' },
          { text: 'Ch. 5: Shaders & The Rendering Pipeline', link: '/part2-rhi/05-pipeline-shaders' },
          { text: 'Ch. 6: Drawing, Uniforms & Push Constants', link: '/part2-rhi/06-drawing-buffers' },
          { text: 'Ch. 7: Textures, Samplers & Mipmaps', link: '/part2-rhi/07-textures-samplers' },
          { text: 'Ch. 8: Blending, Depth/Stencil & MSAA', link: '/part2-rhi/08-blending-stencil-msaa' },
          { text: 'Ch. 9: Compute Shaders & Storage Images', link: '/part2-rhi/09-compute' },
        ],
      },
      {
        text: 'Part III — Real-Time 3D & Subsystems',
        collapsed: false,
        items: [
          { text: 'Ch. 10: Physically Based Rendering & IBL', link: '/part3-3d/10-pbr-ibl' },
          { text: 'Ch. 11: Shadows, Post-FX & Anti-Aliasing', link: '/part3-3d/11-shadows-postfx' },
          { text: 'Ch. 12: Geometry, Scene Graph & GPU-Driven', link: '/part3-3d/12-scene-geometry-gpu-driven' },
          { text: 'Ch. 13: Mesh Shaders & Inline Ray Query', link: '/part3-3d/13-mesh-rayquery' },
          { text: 'Ch. 14: 2D Vector, Declarative UI & NURBS', link: '/part3-3d/14-2d-ui-nurbs' },
        ],
      },
      {
        text: 'Part IV — Backends & Complete Game',
        collapsed: false,
        items: [
          { text: 'Ch. 15: Low-Level Backends & Matrix', link: '/part4-backends/15-backends-matrix' },
          { text: 'Ch. 16: Case Study — Frog Ferry', link: '/part4-backends/16-frog-ferry' },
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
