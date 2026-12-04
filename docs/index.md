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
  - title: "Part I — 3D Math Foundations"
    details: "Vectors, matrices, quaternions, splines & NURBS math, intersection tests, color science & tone mapping, Monte Carlo sampling."
  - title: "Part II — Rasterization & RHI Foundations"
    details: "Clipping, edge functions, perspective-correct interpolation, shaders, buffers, textures, blending, depth/stencil, MSAA, compute."
  - title: "Part III — Lighting, Real-Time 3D & Subsystems"
    details: "Rendering equation, PBR, IBL & SH, normal mapping, shadows, animation math, BVH & culling, ray tracing, mesh shaders, 2D, UI, NURBS."
  - title: "Part IV — Backends & Complete Game"
    details: "Low-level Vulkan, DX12, Metal, WebGPU, and WSI bindings — culminating in Frog Ferry, a full 3D + 2D HUD game."
---

## Visual Showcase

Every chapter in this book is backed by runnable, headless-verified examples in [`tycho-mbt/examples`](https://github.com/tycho-mbt/examples).

<div class="screenshot-grid">
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/pbr-showcase/screenshot.png" alt="3D PBR Showcase" />
    <p><strong>Ch. 17–18 — PBR &amp; IBL</strong>: Cook-Torrance GGX, Cubemap IBL, 3×3 PCF shadows, HDR bloom &amp; ACES (<code>rhi/pbr-showcase</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/iridescence-lamp/screenshot.png" alt="Iridescence Lamp" />
    <p><strong>Ch. 17 &amp; 21 — tycho_3d</strong>: Binary glTF, physical glass transmission, thin-film iridescence &amp; HDR sky (<code>3d/iridescence-lamp</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/2d/showcase/screenshot.png" alt="2D Showcase" />
    <p><strong>Ch. 26 — tycho_2d</strong>: Stencil-then-cover paths, gradients, TrueType text &amp; backdrop blur (<code>2d/showcase</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/ui/gallery/screenshot.png" alt="UI Gallery" />
    <p><strong>Ch. 26 — tycho_ui</strong>: Declarative three-tree widgets, reactive <code>Signal[T]</code> &amp; 100K virtual ListView (<code>ui/gallery</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/nurbs/surfaces/screenshot.png" alt="NURBS CAD Gallery" />
    <p><strong>Ch. 26 — tycho_nurbs</strong>: Extrude, revolve, sweep, loft &amp; beveled gear tessellated into <code>tycho_3d</code> (<code>nurbs/surfaces</code>).</p>
  </div>
  <div class="screenshot-card">
    <img src="https://raw.githubusercontent.com/tycho-mbt/examples/main/general/frog-ferry/screenshot.png" alt="Frog Ferry" />
    <p><strong>Ch. 28 — Frog Ferry</strong>: Complete pond game combining 3D world &amp; 2D HUD in pure MoonBit (<code>general/frog-ferry</code>).</p>
  </div>
</div>

## How This Book Is Organized

Inspired by Frank D. Luna's *Introduction to 3D Game Programming with DirectX 12*, this documentation guides you from foundational graphics mathematics through the unified Tycho RHI, modern real-time 3D rendering techniques, and multi-backend systems programming in pure MoonBit:

| Part | Chapters | Core Topics / Modules |
|---|---|---|
| **Part I: 3D Math Foundations** | Ch. 1 – 8 | Vectors, matrices, transforms, rotations & quaternions, curves & splines, intersection tests, color science & tone mapping, Monte Carlo sampling — `laplaceliu/tycho_math` |
| **Part II: Rasterization & RHI Foundations** | Ch. 9 – 15 | RHI architecture, rasterization algorithms & perspective-correct interpolation, shaders, buffers, textures, blending/depth/stencil/MSAA, compute — `laplaceliu/tycho`, `tycho_shader`, `tycho_image` |
| **Part III: Lighting, Real-Time 3D & Subsystems** | Ch. 16 – 26 | Rendering equation, PBR, IBL & spherical harmonics, normal mapping, shadows, scene graph, animation math, BVH & culling, ray tracing & GI, mesh shaders, 2D/UI/NURBS — `tycho_3d`, `tycho_geometry`, `tycho_2d`, `tycho_ui`, `tycho_nurbs` |
| **Part IV: Backends & Complete Game** | Ch. 27 – 28 | `tycho_vulkan`, `tycho_dx12`, `tycho_metal`, `tycho_webgpu`, `tycho_window`, Frog Ferry |
