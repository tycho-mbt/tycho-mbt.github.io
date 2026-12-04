# Chapter 14: 2D Vector Graphics, Declarative UI & NURBS CAD

> **Modules**: `laplaceliu/tycho_2d`, `laplaceliu/tycho_ui`, `laplaceliu/tycho_nurbs`, `laplaceliu/tycho_nurbs_mesh`  
> **Examples**: `examples/2d/showcase`, `examples/ui/gallery`, `examples/nurbs/surfaces`

Beyond real-time 3D scenes, games and tools need crisp 2D HUDs, vector icons, reactive user interfaces, and smooth parametric CAD surfaces. Tycho implements all three in pure MoonBit on top of the same RHI and math core.

---

## 14.1 2D Vector Graphics (`tycho_2d`)

![2d/showcase screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/2d/showcase/screenshot.png)
*`examples/2d/showcase` — Stencil-then-cover paths, gradients, TrueType text, and frosted backdrop blur.*

`laplaceliu/tycho_2d` is a Skia/Impeller-inspired 2D vector, text, and compositing engine:

### Stencil-then-Cover & Tessellation
Rendering arbitrary concave or self-intersecting vector paths (`PathBuilder` with `move_to`, `line_to`, `quad_to`, `conic_to`, `cubic_to`, `arc_to`, or `Path::from_svg`) uses two strategies:
- **Convex AA Tessellation**: Fast single-pass anti-aliased geometry for convex shapes (`tessellate_convex_aa`).
- **Stencil-then-Cover**: Emits a triangle fan into the `Depth24Stencil8` stencil buffer (`NonZero` or `EvenOdd` winding), then draws a bounding cover quad—handling complex SVG paths and boolean operations (`PathOp::{Union, Intersect, Difference, Xor}`) without CPU earcut artifacts.

### Shaders, Color Spaces & ImageFilter DAGs
- **29 `BlendMode2D` modes** (Porter-Duff + separable/HSL modes)
- **Gradients & Noise**: `LinearGradient`, `RadialGradient`, `SweepGradient`, `TwoPointConicalGradient`, and `PerlinNoise`—interpolated in `SRGB`, `SRGBLinear`, `Oklab`, or `Oklch` (`GradientColorSpace`).
- **Filter DAGs & Backdrop Blur**: `ImageFilter` (`Blur`, `DropShadow`, `ColorFilterNode`, `Dilate`, `Erode`, `Arithmetic`) and `Canvas::save_backdrop_layer` for frosted-glass UI panels.
- **Typography**: `FontFace` (TrueType/OpenType/COLRv1/CBDT), `ParagraphBuilder`, `GlyphCache`, and **MSDF** (Multi-channel Signed Distance Field) text for sharp scaling at any zoom level.

---

## 14.2 Declarative UI (`tycho_ui`)

![ui/gallery screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/ui/gallery/screenshot.png)
*`examples/ui/gallery` — Three-tree widgets, reactive `Signal[T]`, Dark/Light theme, and 100K virtual `ListView`.*

`laplaceliu/tycho_ui` is a Flutter-inspired declarative UI framework featuring:
1. **Three-Tree Architecture**: Immutable `Widget` descriptions reconcile into persistent `Element`s and `RenderNode`s (`BoxConstraints` layout), outputting a `tycho_2d::DisplayList` + `SemanticsNode` accessibility tree.
2. **Fine-Grained Signals**: `Signal[T]` and `Computed[T]` automatically subscribe the reading `BuildContext` and mark only affected elements dirty when updated.
3. **Full Widget & Testing Suite**: `row`, `column`, `stack`, `filled_button`, `slider`, `text_field` (with IME preedit, selection, undo/redo), `frosted_dialog`, `list_view_builder` (virtualized 100K+ rows), and `WidgetTester` for headless UI assertions.

---

## 14.3 NURBS CAD Kernel (`tycho_nurbs` & `tycho_nurbs_mesh`)

![nurbs/surfaces screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/nurbs/surfaces/screenshot.png)
*`examples/nurbs/surfaces` — Extrude, revolve, sweep, loft, and a bored beveled gear tessellated into `tycho_3d`.*

`laplaceliu/tycho_nurbs` is a `Double`-precision (`tycho_math/f64`) B-spline and NURBS kernel:
- **Generic `BSpline[V]` & Homogeneous Projection**: One algorithm set powers 2D/3D B-splines and rational NURBS (`NurbsCurve2`, `NurbsCurve3`, `NurbsSurface3`): knot insertion/removal, splitting, degree elevation/reduction, Bézier decomposition, and exact arc-length parameterization.
- **CAD Surface Modeling**: `extrude`, `revolve`, `sweep`, `loft`, interpolation/least-squares fitting, closest-point projection, and curve/surface intersections (`intersect_curves`, `intersect_curve_surface`, `intersect_surfaces`).
- **2D CAD & Triangulation**: Offset, `fillet_corner`, `TrimmedCurve2`, polygon booleans, and Constrained Delaunay Triangulation (`cdt`).
- **Mesh Adapter (`tycho_nurbs_mesh`)**: Converts `Double`-precision `Tessellation`s into `tycho_geometry::MeshData` for rendering in `tycho_3d`.

---

## 14.4 Summary & Exercises

### Summary
- `tycho_2d` renders vector paths, gradients, MSDF/TrueType text, and backdrop-blur layers via `DisplayList` and `Renderer2D`.
- `tycho_ui` builds reactive, accessible interfaces over `tycho_2d` with `Signal[T]` and 3-tree reconciliation.
- `tycho_nurbs` provides `Double`-precision CAD curves/surfaces, tessellated into `MeshData` via `tycho_nurbs_mesh`.

### Exercises
1. Why is `Oklab` / `Oklch` gradient interpolation visually superior to `SRGB` interpolation when blending between complementary colors like blue and yellow?
2. Why does `tycho_nurbs` keep its core math in `Double` (`tycho_math/f64`) and only down-cast to `Float` in `tycho_nurbs_mesh`?
