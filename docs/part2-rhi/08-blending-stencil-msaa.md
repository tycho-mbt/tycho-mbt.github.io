# Chapter 8: Blending, Depth/Stencil & MSAA

> **Examples**: `examples/rhi/depth`, `examples/rhi/msaa-offscreen`, `examples/rhi/pipeline-instancing`, `examples/rhi/rayquery-stencil`

![rhi/msaa-offscreen screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/msaa-offscreen/screenshot.png)
*`examples/rhi/msaa-offscreen` — 4× MSAA offscreen render target resolved to a single-sampled image.*

## 8.1 Depth Testing & Reversed-Z

Depth buffering resolves visibility per pixel. Configure `depth_test`, `depth_write`, `depth_format` (`Depth32F` or `Depth24Stencil8`), and `depth_compare` in `PipelineDesc`:

- Standard depth: `CompareOp::Less`, clear depth to `1.0`
- **Reversed-Z** (used throughout `tycho_3d`): `CompareOp::Greater`, clear depth to `0.0`

When using a depth-only pass (such as shadow map generation), omit color targets and pass `DepthTargetDesc::new(shadow_depth.id(), load_op=LoadOp::Clear, store_op=StoreOp::Store)`.

## 8.2 Stenciling (`Depth24Stencil8`)

Just like Chapter 11 of *3D Game Programming with DirectX 12* (planar mirrors and shadows), Tycho supports full stencil testing on `Depth24Stencil8` targets:
- Configure `PipelineDesc.depth_stencil.stencil` (`StencilState` / `StencilFaceState`) with `fail_op`, `pass_op`, `depth_fail_op`, `compare_op`, `compare_mask`, `write_mask`.
- Set the dynamic reference value during command recording via `cmd.set_stencil_reference(ref_val)`.

## 8.3 Alpha Blending

Configure `blend_mode` on `PipelineDesc` or per `ColorTargetState`:
- `BlendMode::Opaque` — default, overwrites destination
- `BlendMode::Alpha` — standard straight-alpha blending: $\mathbf{C} = \alpha \mathbf{C}_{\text{src}} + (1 - \alpha)\mathbf{C}_{\text{dst}}$
- `BlendMode::Premultiplied` — used by `tycho_2d` and `tycho_ui` compositing
- `BlendMode::Additive` — used for particles, glow, and bloom accumulation

## 8.4 Multisample Anti-Aliasing (MSAA)

In `examples/rhi/msaa-offscreen`, an offscreen render target is created with `SampleCount::X4` and resolved into a `SampleCount::X1` target at the end of the render pass via `RenderTargetDesc::new(msaa_rt.id(), resolve_target=Some(resolve_rt.id()), ...)`. All four native/browser RHI backends support `SampleCount::X4` offscreen MSAA resolve.
