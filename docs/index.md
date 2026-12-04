---
layout: home

hero:
  name: "Tycho Graphics"
  text: "3D Game Programming in Pure MoonBit"
  tagline: "One pure-MoonBit graphics stack across Vulkan, Direct3D 12, Metal, and WebGPU — from vector math and RHI pipelines to PBR, ray query, 2D, UI, and NURBS."
  actions:
    - theme: brand
      text: Start Reading (Ch. 1)
      link: /part1-math/01-vectors
    - theme: alt
      text: Quick Start & Setup
      link: /getting-started/setup
    - theme: alt
      text: View on GitHub
      link: https://github.com/tycho-mbt/tycho

features:
  - title: "Part I — Mathematical Prerequisites"
    details: "Vector algebra, column-major matrices, quaternions, affine transforms, and clip-space-aware projections in laplaceliu/tycho_math."
  - title: "Part II — RHI & Pipeline Foundations"
    details: "Device initialization, SPIR-V/WGSL/DXIL/MSL shaders, auto-reflection, buffers, textures, blending, depth/stencil, MSAA, and compute."
  - title: "Part III — Real-Time 3D & Subsystems"
    details: "Cook-Torrance PBR & IBL, shadow atlases, SSAO/TAA, glTF scene graphs, GPU-driven culling, mesh shaders, ray query, 2D, UI, and NURBS."
  - title: "Part IV — Backends & Complete Game"
    details: "Low-level Vulkan, DX12, Metal, WebGPU, and WSI bindings — culminating in Frog Ferry, a full 3D + 2D HUD game."
---

## Visual Showcase

Every chapter in this book is backed by runnable, headless-verified examples in [`tycho-mbt/examples`](https://github.com/tycho-mbt/examples).

<div class="screenshot-grid">
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/pbr-showcase/screenshot.png" alt="3D PBR Showcase" />
    <p><strong>Ch. 10 — PBR &amp; IBL</strong>: Cook-Torrance GGX, Cubemap IBL, 3×3 PCF shadows, HDR bloom &amp; ACES (<code>rhi/pbr-showcase</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/iridescence-lamp/screenshot.png" alt="Iridescence Lamp" />
    <p><strong>Ch. 10 &amp; 12 — tycho_3d</strong>: Binary glTF, physical glass transmission, thin-film iridescence &amp; HDR sky (<code>3d/iridescence-lamp</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/2d/showcase/screenshot.png" alt="2D Showcase" />
    <p><strong>Ch. 14 — tycho_2d</strong>: Stencil-then-cover paths, gradients, TrueType text &amp; backdrop blur (<code>2d/showcase</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/ui/gallery/screenshot.png" alt="UI Gallery" />
    <p><strong>Ch. 14 — tycho_ui</strong>: Declarative three-tree widgets, reactive <code>Signal[T]</code> &amp; 100K virtual ListView (<code>ui/gallery</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/nurbs/surfaces/screenshot.png" alt="NURBS CAD Gallery" />
    <p><strong>Ch. 14 — tycho_nurbs</strong>: Extrude, revolve, sweep, loft &amp; beveled gear tessellated into <code>tycho_3d</code> (<code>nurbs/surfaces</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/general/frog-ferry/screenshot.png" alt="Frog Ferry" />
    <p><strong>Ch. 16 — Frog Ferry</strong>: Complete pond game combining 3D world &amp; 2D HUD in pure MoonBit (<code>general/frog-ferry</code>).</p>
  </div>
</div>

## How This Book Is Organized

Inspired by Frank D. Luna's *Introduction to 3D Game Programming with DirectX 12*, this documentation guides you from foundational graphics mathematics through the unified Tycho RHI, modern real-time 3D rendering techniques, and multi-backend systems programming in pure MoonBit:

| Part | Chapters | Core Modules |
|---|---|---|
| **Part I: Mathematical Prerequisites** | Ch. 1 – 3 | `laplaceliu/tycho_math` |
| **Part II: RHI & Pipeline Foundations** | Ch. 4 – 9 | `laplaceliu/tycho`, `tycho_shader`, `tycho_image`, `tycho_io` |
| **Part III: Real-Time 3D & Subsystems** | Ch. 10 – 14 | `tycho_3d`, `tycho_geometry`, `tycho_2d`, `tycho_ui`, `tycho_nurbs` |
| **Part IV: Backends & Complete Game** | Ch. 15 – 16 | `tycho_vulkan`, `tycho_dx12`, `tycho_metal`, `tycho_webgpu`, `tycho_window` |
