# Chapter 14: 2D Vector Graphics, Declarative UI & NURBS CAD

> **Modules**: `laplaceliu/tycho_2d`, `laplaceliu/tycho_ui`, `laplaceliu/tycho_nurbs`, `laplaceliu/tycho_nurbs_mesh`  
> **Examples**: `examples/2d/showcase`, `examples/ui/gallery`, `examples/nurbs/surfaces`

Beyond 3D rendering, Tycho provides three higher-level pure-MoonBit subsystems built on the same RHI and math foundation.

## 14.1 2D Vector Graphics (`tycho_2d`)

![2d/showcase screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/2d/showcase/screenshot.png)
*`examples/2d/showcase` — Stencil-then-cover paths, gradients, TrueType text, and frosted backdrop blur.*

`tycho_2d` is a Skia/Impeller-inspired 2D engine with:
- **Path & Boolean Ops**: `PathBuilder` (`move_to`, `line_to`, `quad_to`, `conic_to`, `cubic_to`, `arc_to`), SVG path parsing (`from_svg`), `PathOp` booleans (`Union`, `Intersect`, `Difference`, `Xor`), and `PathEffect` (`Dash`, `Corner`, `Discrete`, `Trim`).
- **Paints & Shaders**: 29 `BlendMode2D` modes, linear/radial/sweep/two-point conical gradients (in sRGB, Linear sRGB, Oklab, Oklch), Perlin noise, `RuntimeEffect2D`, and `ImageFilter` DAGs (`Blur`, `DropShadow`, `BackdropFilter`).
- **Typography**: `FontFace` (TTF/OTF/COLRv1/CBDT), `ParagraphBuilder`, `GlyphCache`, and MSDF text rendering.
- **DisplayList & PassGraph**: Retained `DisplayList` with R-tree spatial queries (`query_damage`) and `Renderer2D`.

## 14.2 Declarative UI (`tycho_ui`)

![ui/gallery screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/ui/gallery/screenshot.png)
*`examples/ui/gallery` — Three-tree widgets, reactive `Signal[T]`, Dark/Light theme, and 100K virtual `ListView`.*

`tycho_ui` is a Flutter-inspired declarative UI framework:
- **Three-Tree Reconciliation**: Widget → Element → RenderNode, with `Layer` compositing and `SemanticsNode` accessibility trees.
- **Fine-Grained Reactivity**: `Signal[T]` and `Computed[T]` track `BuildContext` dependencies and rebuild only dirty elements.
- **Rich Widget Library**: `row`, `column`, `stack`, `container`, `filled_button`, `checkbox`, `switch_toggle`, `slider`, `text_field` (with IME preedit, selection, undo/redo), `frosted_dialog`, `list_view_builder`, and `WidgetTester` for headless UI testing.

## 14.3 NURBS CAD Kernel (`tycho_nurbs` & `tycho_nurbs_mesh`)

![nurbs/surfaces screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/nurbs/surfaces/screenshot.png)
*`examples/nurbs/surfaces` — Extrude, revolve, sweep, loft, and a bored beveled gear tessellated into `tycho_3d`.*

`tycho_nurbs` is a `Double`-precision (`tycho_math/f64`) B-spline/NURBS kernel:
- **Generic `BSpline[V]` & Homogeneous NURBS**: Exact knot insertion/removal, splitting, degree elevation/reduction, Bézier decomposition, and arc-length parameterization.
- **Surface Construction**: `NurbsSurface3` supports `extrude`, `revolve`, `sweep`, `loft`, interpolation/least-squares fitting, closest-point projection, and curve/surface intersection.
- **2D CAD Toolkit**: Offset, `fillet_corner`, trimmed curves, polygon booleans, and Constrained Delaunay Triangulation (`cdt`).
- **Mesh Adapter**: `tycho_nurbs_mesh` converts `Double`-precision `Tessellation`s into `tycho_geometry::MeshData` for rendering in `tycho_3d`.
