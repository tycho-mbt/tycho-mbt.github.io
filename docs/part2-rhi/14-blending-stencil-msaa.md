# Chapter 14: Blending, Depth/Stencil & MSAA

> **Examples**: `examples/rhi/depth`, `examples/rhi/msaa-offscreen`, `examples/rhi/pipeline-instancing`, `examples/rhi/rayquery-stencil`

![rhi/msaa-offscreen screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/rhi/msaa-offscreen/screenshot.png)
*`examples/rhi/msaa-offscreen` — 4× MSAA offscreen render target resolved to a single-sampled image.*

Once the fragment shader outputs a color, the **Output Merger** decides whether that fragment survives and how it combines with the pixel already stored in the render target. In this chapter, we cover the **Depth Buffer**, the **Stencil Buffer** (mirroring Luna's Chapter 11), **Alpha Blending** (Luna's Chapter 10), and **Multisample Anti-Aliasing (MSAA)**.

---

## 8.1 Depth Buffering & Z-Fighting

When two triangles overlap on screen, how does the GPU know which one is in front? Sorting every triangle on the CPU is slow and fails when triangles intersect. Instead, the GPU maintains a **Depth Buffer** (`Depth32F` or `Depth24Stencil8`) storing the depth $z \in [0, 1]$ of the closest fragment drawn so far at each pixel.

- **Standard Depth**: Clear to `1.0`, test with `CompareOp::Less`.
- **Reversed-Z** (used by `tycho_3d`): Clear to `0.0`, test with `CompareOp::Greater`.

### Z-Fighting and Depth Bias
When two coplanar surfaces (like a decal on a wall, or a shadow-map texel) have nearly identical depth values, floating-point rounding causes ugly flickering stripes known as **Z-fighting**.
- Solution 1: Use Reversed-Z (`Depth32F` + `perspective_rh_reverse`) for vastly better far-plane precision.
- Solution 2: For shadow maps and decals, enable **Depth Bias** (`depth_bias=true` on `PipelineDesc`, used in `rhi/pbr-showcase` and `rhi/shadow-hdr`).

---

## 8.2 Stenciling (`Depth24Stencil8`)

A `Depth24Stencil8` texture allocates 24 bits for depth and **8 bits (0–255)** per pixel for an integer **stencil mask**. Just like masking tape in painting, the stencil buffer lets you restrict rendering to specific pixel regions—classic applications include:
- **Planar Mirrors & Portals**: Draw the mirror quad into the stencil buffer (`1`), then draw the reflected scene *only* where `stencil == 1`.
- **2D Vector Fill (Stencil-then-Cover)**: `tycho_2d` renders arbitrary concave/self-intersecting paths by flipping stencil bits in a triangle fan, then drawing a bounding quad where `stencil != 0` (`NonZero` or `EvenOdd` rule).
- **Object Outlines & UI Clipping**: `rhi/rayquery-stencil` demonstrates `StencilState` + `cmd.set_stencil_reference(ref_val)`.

```moonbit
// Configure StencilState on PipelineDesc.depth_stencil.stencil
// and set the reference value dynamically during command recording:
cmd.set_stencil_reference(1)
```

---

## 8.3 Alpha Blending & Render Order

Blending combines the incoming **source** color $\mathbf{C}_{\text{src}}$ with the existing **destination** color $\mathbf{C}_{\text{dst}}$ in the render target:

$$\mathbf{C}_{\text{final}} = \mathbf{F}_{\text{src}} \otimes \mathbf{C}_{\text{src}} \;\text{op}\; \mathbf{F}_{\text{dst}} \otimes \mathbf{C}_{\text{dst}}$$

| `BlendMode` | Formula | Typical Use |
|---|---|---|
| `Opaque` | $\mathbf{C}_{\text{src}}$ | Solid 3D geometry (fastest) |
| `Alpha` | $\alpha_{\text{src}}\mathbf{C}_{\text{src}} + (1 - \alpha_{\text{src}})\mathbf{C}_{\text{dst}}$ | Straight-alpha transparent glass, foliage |
| `Premultiplied` | $\mathbf{C}_{\text{src}} + (1 - \alpha_{\text{src}})\mathbf{C}_{\text{dst}}$ | `tycho_2d` & `tycho_ui` compositing (avoids dark fringes) |
| `Additive` | $\mathbf{C}_{\text{src}} + \mathbf{C}_{\text{dst}}$ | Particles, fire, bloom glow |

::: warning Sorting Transparent Objects
Because blending is **order-dependent** and transparent objects usually disable `depth_write`, you must:
1. Draw all **opaque** objects first (with `depth_test=true, depth_write=true`).
2. Sort **transparent** objects **back-to-front** by distance from the camera, and draw them with `depth_test=true, depth_write=false`.
:::

---

## 8.4 Multisample Anti-Aliasing (MSAA)

Rasterizing a triangle tests whether the **center** of each pixel is inside the triangle, producing jagged "staircase" edges (aliasing). **4× MSAA** evaluates coverage at **4 sub-pixel sample points** per pixel while still running the fragment shader only **once** per pixel (saving huge bandwidth compared to 4× supersampling).

In `examples/rhi/msaa-offscreen`:
1. Create a `SampleCount::X4` render target (`msaa_rt`) and a `SampleCount::X1` resolve target (`resolve_rt`).
2. Set `sample_count=@rhi.SampleCount::X4` on the `PipelineDesc`.
3. Pass `resolve_target=Some(resolve_rt.id())` in `RenderTargetDesc::new`—the GPU hardware averages the 4 sub-samples into `resolve_rt` at the end of the render pass!

---

## 8.5 Summary & Exercises

### Summary
- Use `Depth32F` (or `Depth24Stencil8` when stenciling is needed) and draw opaque objects before back-to-front sorted transparent objects.
- Use `BlendMode::Premultiplied` for 2D/UI compositing to avoid dark alpha-bleeding fringes.
- Use `SampleCount::X4` with a `resolve_target` for crisp anti-aliased edges.

### Exercises
1. Why must `depth_write` be `false` when rendering transparent particles with `BlendMode::Additive`?
2. Explain why `BlendMode::Premultiplied` avoids dark outlines when bilinearly filtering a transparent sprite next to black transparent texels `(0, 0, 0, 0)`.
