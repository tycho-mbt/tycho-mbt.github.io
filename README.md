# Tycho Graphics Documentation (`tycho-mbt.github.io`)

Official documentation and book-style graphics programming guide for [Tycho](https://github.com/tycho-mbt/tycho) — a pure-MoonBit native & browser graphics stack across Vulkan, Direct3D 12, Metal, and WebGPU.

## Structure

Inspired by Frank D. Luna's *Introduction to 3D Game Programming with DirectX 12*:
- **Part I — Mathematical Prerequisites** (`tycho_math`)
- **Part II — RHI & Pipeline Foundations** (`tycho`, `tycho_shader`, `tycho_image`, `tycho_io`)
- **Part III — Real-Time 3D & Subsystems** (`tycho_3d`, `tycho_geometry`, `tycho_2d`, `tycho_ui`, `tycho_nurbs`)
- **Part IV — Backends & Complete Game** (`tycho_vulkan`, `tycho_dx12`, `tycho_metal`, `tycho_webgpu`, `tycho_window`, `general/frog-ferry`)

## Local Development

```bash
npm install
npm run docs:dev
```

## Build

```bash
npm run docs:build
```

Published automatically to `https://tycho-mbt.github.io/` via `.github/workflows/deploy.yml`.
## License & Attribution

Licensed under the Apache License, Version 2.0 ([LICENSE](LICENSE)).

Book structure is inspired by Frank D. Luna's *Introduction to 3D Game Programming with DirectX 12*; all MoonBit code and prose are original to the Tycho project.
