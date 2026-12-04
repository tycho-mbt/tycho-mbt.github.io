# Chapter 19: Normal Mapping, Tangent Space & Surface Detail

> **Modules**: `laplaceliu/tycho_geometry` (`MeshData::compute_tangents`, `MeshData::tangents`, `MeshData::set_tangents`), `laplaceliu/tycho_3d` (`MaterialDesc::with_normal_tex`), `laplaceliu/tycho_math` (`Vec3`, `Vec4`, `Mat3`)  
> **Examples**: `examples/3d/textures`, `examples/3d/gltf`, `examples/3d/custom-shader`, `examples/rhi/pbr-showcase`

A triangle mesh is a *piecewise-linear* approximation of a surface. The silhouette and the macro shape come from the geometry, but the **perceived** detail of a surface — brick mortar, leather grain, scratches, fabric weave — lives at a scale far below the triangle size. Spending a triangle per pebble is impossible; instead we fake the *shading* of that detail by perturbing the normal that enters the lighting equation. This chapter derives how that perturbation is stored, how the frame in which it lives (**tangent space**) is built from a mesh, and how it is consumed in the fragment shader. We then extend the idea to *parallax* techniques that fake occlusion and self-shadowing.

---

## 19.1 Why Per-Vertex Normals Are Not Enough

With Gouraud/Phong interpolation the shading normal inside a triangle is

$$
\mathbf{n}(u,v) = \frac{\lambda_0 \mathbf{n}_0 + \lambda_1 \mathbf{n}_1 + \lambda_2 \mathbf{n}_2}{\lVert \lambda_0 \mathbf{n}_0 + \lambda_1 \mathbf{n}_1 + \lambda_2 \mathbf{n}_2 \rVert}
$$

where $\lambda_i$ are barycentric coordinates. This is a smooth, low-frequency field: its spatial frequency is bounded by the *vertex* density. A brick wall modelled as a single quad has four identical normals, so the lighting is flat; a specular highlight is either on the whole quad or absent.

Per-pixel lighting (evaluating the BRDF per fragment, Chapter 17) fixes aliasing of *highlights* but not the absence of detail: the BRDF input is still a smooth normal. We need a **high-frequency normal field** that is independent of mesh resolution. Textures are exactly such a resolution-independent store, so we store the normal field in a texture.

| Technique | Source of detail | Changes silhouette? | Changes occlusion/self-shadow? | Cost |
|---|---|---|---|---|
| More triangles | geometry | yes | yes | vertex + raster cost |
| Normal map | per-texel normal | no | no | 1 texture fetch |
| Parallax map | height + view ray | no | approximate | 1–N fetches |
| Displacement + tessellation | height | yes | yes | tessellation / mesh shaders |

---

## 19.2 Bump Mapping vs. Normal Mapping

### 19.2.1 Bump mapping (Blinn, 1978)

Bump mapping stores a scalar **height** $h(u,v)$. The perturbed surface is $\mathbf{P}'(u,v) = \mathbf{P}(u,v) + h(u,v)\,\mathbf{n}$. Differentiating:

$$
\mathbf{P}'_u = \mathbf{P}_u + h_u \mathbf{n} + h\,\mathbf{n}_u \approx \mathbf{P}_u + h_u \mathbf{n}, \qquad
\mathbf{P}'_v \approx \mathbf{P}_v + h_v \mathbf{n}
$$

(dropping the $h\,\mathbf{n}_u$ term because $h$ is small and $\mathbf{n}$ varies slowly). The new normal is the cross product:

$$
\mathbf{n}' \propto \mathbf{P}'_u \times \mathbf{P}'_v
= (\mathbf{P}_u + h_u\mathbf{n}) \times (\mathbf{P}_v + h_v\mathbf{n})
= \mathbf{P}_u\times\mathbf{P}_v + h_v\,(\mathbf{P}_u\times\mathbf{n}) + h_u\,(\mathbf{n}\times\mathbf{P}_v).
$$

For an orthonormal frame $(\mathbf{T},\mathbf{B},\mathbf{N})$ with $\mathbf{P}_u \parallel \mathbf{T}$, $\mathbf{P}_v \parallel \mathbf{B}$ (unit speed), $\mathbf{T}\times\mathbf{N}=-\mathbf{B}$ and $\mathbf{N}\times\mathbf{B}=-\mathbf{T}$, so one obtains the familiar result

$$
\mathbf{n}' \;\propto\; \mathbf{N} - h_u\,\mathbf{T} - h_v\,\mathbf{B}.
$$

The height gradient tilts the normal *against* the slope. Bump maps need a finite-difference derivative at runtime (extra texture fetches) and are awkward to author.

### 19.2.2 Normal mapping (Cohen et al., Krishnamurthy & Levoy)

Normal mapping *bakes* the result: for every texel we store the **unit vector** $\mathbf{n}'$ expressed in the local frame $(\mathbf{T},\mathbf{B},\mathbf{N})$:

$$
\mathbf{n}'_{ts} = (x,y,z), \quad \mathbf{n}'_{ts} \approx \frac{(-h_u,\,-h_v,\,1)}{\sqrt{h_u^2+h_v^2+1}}.
$$

The big advantage is that normals can be baked from arbitrarily complex high-poly geometry (sculpts), not just from a height field. The flat, "no-detail" normal is $(0,0,1)$, which encodes to the iconic periwinkle blue $(0.5,0.5,1.0)$ you see in every normal map. `Renderer3D` keeps such a 1×1 "flat normal" texture internally for materials that have no normal map, so the shader can sample unconditionally.

---

## 19.3 Tangent Space and the TBN Basis

Normals could be stored in **object space** (an RGB direction in the mesh's local frame). That is simple, but it ties the texture to one specific orientation: it cannot be tiled across differently-oriented faces, cannot be reused across meshes, and deforming (skinned) meshes break it because the stored vectors do not follow the deformation.

**Tangent space** stores each normal relative to the surface itself, using a per-vertex orthonormal basis:

- $\mathbf{N}$ — the interpolated vertex normal (the "z" axis, out of the surface),
- $\mathbf{T}$ — the **tangent**, pointing along increasing texture coordinate $u$,
- $\mathbf{B}$ — the **bitangent**, pointing along increasing $v$.

```
        N (z)
        ^
        |      surface (u,v) plane
        |   B (y, +v)
        |  /
        | /
        +------> T (x, +u)
```

The matrix whose *columns* are $\mathbf{T},\mathbf{B},\mathbf{N}$ is

$$
\mathrm{TBN} = \begin{bmatrix} \mathbf{T} & \mathbf{B} & \mathbf{N} \end{bmatrix}
$$

and maps tangent-space vectors to the space in which $\mathbf{T},\mathbf{B},\mathbf{N}$ are expressed (object or world space): $\mathbf{n}_{world} = \mathrm{TBN}\;\mathbf{n}_{ts}$. When the basis is orthonormal, $\mathrm{TBN}^{-1} = \mathrm{TBN}^{T}$, so the opposite direction (e.g. bringing the light vector into tangent space, as old fixed-function code did) is just three dot products.

::: tip
In a modern renderer we almost always transform the *normal* to world space (one 3×3 multiply per pixel) and light in world space. That avoids per-vertex outputs of light/view vectors in tangent space and works naturally with environment maps (Chapter 17 IBL).
:::

---

## 19.4 Deriving Tangent and Bitangent from a Triangle

Take a triangle with positions $\mathbf{p}_0,\mathbf{p}_1,\mathbf{p}_2$ and texture coordinates $(u_0,v_0),(u_1,v_1),(u_2,v_2)$. Define the **edges** and **UV deltas**:

$$
\mathbf{e}_1 = \mathbf{p}_1-\mathbf{p}_0,\quad \mathbf{e}_2 = \mathbf{p}_2-\mathbf{p}_0,
\qquad
(\Delta u_1,\Delta v_1) = (u_1-u_0,\,v_1-v_0),\quad (\Delta u_2,\Delta v_2)=(u_2-u_0,\,v_2-v_0).
$$

The triangle lies in a plane, and across that plane the mapping $(u,v)\mapsto$ position is affine. Its two partial derivatives are exactly the (un-normalized) tangent and bitangent: $\mathbf{T}\propto\partial\mathbf{p}/\partial u$ and $\mathbf{B}\propto\partial\mathbf{p}/\partial v$. Moving along an edge changes the position by the edge vector and the texture coordinate by the UV delta, hence

$$
\begin{aligned}
\mathbf{e}_1 &= \Delta u_1\,\mathbf{T} + \Delta v_1\,\mathbf{B},\\
\mathbf{e}_2 &= \Delta u_2\,\mathbf{T} + \Delta v_2\,\mathbf{B}.
\end{aligned}
$$

In matrix form (each side has 3 rows for $x,y,z$):

$$
\underbrace{\begin{bmatrix} \mathbf{e}_1 \\ \mathbf{e}_2 \end{bmatrix}}_{2\times 3}
=
\underbrace{\begin{bmatrix} \Delta u_1 & \Delta v_1 \\ \Delta u_2 & \Delta v_2 \end{bmatrix}}_{\mathrm{M}}
\underbrace{\begin{bmatrix} \mathbf{T} \\ \mathbf{B} \end{bmatrix}}_{2\times 3}.
$$

Left-multiplying by $\mathrm{M}^{-1}$ gives the unknowns. For a $2\times2$ matrix the inverse is $\frac{1}{\det}\mathrm{adj}$ with $\det = \Delta u_1\Delta v_2 - \Delta u_2\Delta v_1$:

$$
\begin{bmatrix} \mathbf{T} \\ \mathbf{B} \end{bmatrix}
= \frac{1}{\Delta u_1\Delta v_2 - \Delta u_2\Delta v_1}
\begin{bmatrix} \Delta v_2 & -\Delta v_1 \\ -\Delta u_2 & \Delta u_1 \end{bmatrix}
\begin{bmatrix} \mathbf{e}_1 \\ \mathbf{e}_2 \end{bmatrix}.
$$

Reading off the rows:

$$
\boxed{\;
\mathbf{T} = \frac{\Delta v_2\,\mathbf{e}_1 - \Delta v_1\,\mathbf{e}_2}{\Delta u_1\Delta v_2 - \Delta u_2\Delta v_1},\qquad
\mathbf{B} = \frac{-\Delta u_2\,\mathbf{e}_1 + \Delta u_1\,\mathbf{e}_2}{\Delta u_1\Delta v_2 - \Delta u_2\Delta v_1}\;}
$$

This is **Lengyel's method**, and it is exactly what `MeshData::compute_tangents` implements in `tycho_geometry`: the code computes `r = duv1.x*duv2.y - duv2.x*duv1.y`, `f = 1/r`, then `t = (e1*duv2.y - e2*duv1.y)*f` and `bt = (e2*duv1.x - e1*duv2.x)*f`, and skips triangles with $|r| \le 10^{-12}$ (degenerate UV mapping).

### Worked example

A triangle: $\mathbf{p}_0=(0,0,0)$, $\mathbf{p}_1=(2,0,0)$, $\mathbf{p}_2=(0,0,-1)$ (lying in the $xz$-plane, normal $+y$), with UVs $(0,0),(1,0),(0,1)$.

- $\mathbf{e}_1=(2,0,0)$, $\mathbf{e}_2=(0,0,-1)$; $\Delta u_1=1,\Delta v_1=0,\Delta u_2=0,\Delta v_2=1$.
- $\det = 1\cdot1 - 0\cdot0 = 1$.
- $\mathbf{T} = 1\cdot\mathbf{e}_1 - 0\cdot\mathbf{e}_2 = (2,0,0)$ → normalized $(1,0,0)$.
- $\mathbf{B} = -0\cdot\mathbf{e}_1 + 1\cdot\mathbf{e}_2 = (0,0,-1)$.
- Check: $\mathbf{T}\times\mathbf{B} = (1,0,0)\times(0,0,-1) = (0\cdot(-1)-0\cdot 0,\; 0\cdot0-1\cdot(-1),\; 0) = (0,1,0) = \mathbf{N}$. ✔ right-handed.

### Averaging at vertices

Each vertex is shared by several triangles. We **accumulate** the per-triangle $\mathbf{T}$ and $\mathbf{B}$ into the three vertices (this is the `tan[i0] = tan[i0] + t` loop in the source) and orthonormalize afterwards. Accumulating un-normalized vectors weights each triangle by its area in UV-vs-world terms, which is a reasonable heuristic; MikkTSpace (below) uses angle weighting instead.

---

## 19.5 Orthonormalization and the Handedness Sign

The accumulated $\mathbf{T}$ is generally *not* perpendicular to the interpolated vertex normal $\mathbf{N}$, since $\mathbf{N}$ is a blend of face normals and UVs may shear. We re-orthogonalize with **Gram–Schmidt**: subtract the component of $\mathbf{T}$ along $\mathbf{N}$ and normalize,

$$
\mathbf{T}' = \operatorname{normalize}\big(\mathbf{T} - (\mathbf{N}\cdot\mathbf{T})\,\mathbf{N}\big).
$$

Check: $\mathbf{N}\cdot\mathbf{T}' \propto \mathbf{N}\cdot\mathbf{T} - (\mathbf{N}\cdot\mathbf{T})(\mathbf{N}\cdot\mathbf{N}) = 0$ for unit $\mathbf{N}$. The source does the same with `proj = t - nrm.scale(nrm.dot(t))` and `try_normalize`, falling back to `nrm.any_orthonormal()` if the projection is zero.

We could store $\mathbf{B}$ too, but that costs a whole `vec3` per vertex. Since $\mathbf{B}$ is perpendicular to both, reconstruct it as $\mathbf{B} = \sigma\,(\mathbf{N}\times\mathbf{T}')$ where $\sigma=\pm1$ is the **handedness**. Why can $\sigma$ be $-1$? Artists *mirror* UV islands (a symmetric character uses one half of the texture for both sides). On the mirrored half, the $(u,v)$ → surface mapping flips orientation: $\det(\mathrm M)<0$ and $\mathbf{T}\times\mathbf{B}=-\mathbf{N}$. Using $\mathbf{B}=\mathbf{N}\times\mathbf{T}'$ unconditionally would flip the green channel's effect exactly there and make bumps appear inverted.

$$
\sigma = \begin{cases} +1 & (\mathbf{N}\times\mathbf{T}')\cdot\mathbf{B}_{acc} \ge 0\\ -1 & \text{otherwise}\end{cases}
$$

We pack it as a `vec4` tangent: `xyz` = $\mathbf{T}'$, `w` = $\sigma$. This is the glTF 2.0 convention and the layout of `MeshData::tangents() -> FixedArray[Vec4]?` (the doc comment: "`w` stores the bitangent handedness sign"). The shader computes `B = cross(N, T.xyz) * T.w`.

```moonbit
// Generating tangents for a procedural mesh; compute_tangents requires UVs.
// `mesh` is any @tgeo.MeshData with positions, normals, uvs and indices
// (e.g. one of the @tgeo primitives, or an imported glTF mesh).
mesh.compute_tangents()
guard mesh.has_tangents()
match mesh.tangents() {
  Some(t) => println("t[0] = \{t[0].x}, \{t[0].y}, \{t[0].z}, w=\{t[0].w}")
  None => ()
}
```

::: warning
`compute_tangents` should be called **after** normals are final (`compute_normals` or imported) and **after** any vertex duplication for UV seams. Seams must duplicate vertices, otherwise the averaged tangent at the seam is garbage.
:::

### MikkTSpace

The accepted industry standard is Morten Mikkelsen's **MikkTSpace**. It (1) weights each triangle's contribution by the corner *angle*, (2) splits vertices where tangent frames differ significantly, and (3) defines the exact per-pixel reconstruction (the *vertex shader* outputs $\mathbf{N},\mathbf{T},\sigma$ interpolated *unnormalized*, the pixel shader orthonormalizes). Baking tools (Blender, Substance, xNormal) use MikkTSpace; to see exactly the same shading as the baker, the runtime frame must match. glTF mandates MikkTSpace when tangents are not supplied. When a glTF asset *does* ship a `TANGENT` attribute, prefer it (`set_tangents`) over regenerating with the simpler Lengyel estimate.

---

## 19.6 Encoding Normals in Textures

A unit vector has components in $[-1,1]$, textures store $[0,1]$ (UNORM). The standard remap is

$$
\text{texel} = \tfrac12\,\mathbf{n}_{ts} + \tfrac12, \qquad \mathbf{n}_{ts} = 2\,\text{texel}-1.
$$

For an 8-bit channel the stored value is $\operatorname{round}(255\,(n\cdot0.5+0.5))$. The quantization step is $2/255\approx 0.0078$ — fine for most use but visible as banding on very smooth surfaces (use 16-bit formats there).

### Linear, not sRGB

Normal data are **not colors**. The sRGB transfer function bends mid-values, which would skew every direction. Normal maps must be uploaded as a *linear* format (`RGBA8Unorm`, never `RGBA8UnormSrgb`), whereas albedo/emissive use sRGB. This is the single most common normal-mapping bug: shading looks vaguely "wrong" but not obviously broken. glTF encodes the same rule: `normalTexture` is linear.

```
flat normal  (0,0,1) -> (0.5, 0.5, 1.0) -> RGBA8 (128,128,255)
decoded wrongly as sRGB: 0.5 -> 0.214 linear -> n = (-0.57,-0.57,1.0) tilted!
```

### Two-channel encodings (BC5 / RG8)

Because $\lVert\mathbf{n}\rVert=1$ and the visible hemisphere has $z\ge0$, $z$ is redundant:

$$
z = \sqrt{\max(0,\;1 - x^2 - y^2)}.
$$

Store only $(x,y)$ in a two-channel format (**BC5**/`RG` at 8 bpp, half the size of RGBA8 and *higher quality* than DXT5nm tricks because the two channels are compressed independently). The reconstruction is three ALU ops. After bilinear filtering or lossy compression $x^2+y^2$ may exceed 1, hence the `max(0, ·)`.

| Format | bits/texel | Notes |
|---|---|---|
| RGBA8 UNORM | 32 | simplest, uncompressed |
| RG8 UNORM + reconstruct | 16 | no compression artifacts |
| BC5 UNORM + reconstruct | 8 | best compressed option |
| BC7 | 8 | RGB compressed, shared endpoints; ok but BC5 better |
| RG16 / RGBA16 | 32/64 | smooth, authoring/baking |

---

## 19.7 Using the Normal Map in the Fragment Shader

The vertex shader transforms $\mathbf{N}$ with the **normal matrix** (inverse-transpose of the model matrix; `Affine3::normal_matrix()` in `tycho_math`) and $\mathbf{T}$ with the plain model matrix (it is a *direction on* the surface, not a normal):

$$
\mathbf{N}_w = \mathrm{normalize}(\mathrm{M}^{-T}\mathbf{N}), \qquad
\mathbf{T}_w = \mathrm{normalize}(\mathrm{M}\,\mathbf{T}).
$$

```glsl
// ---- vertex shader ----
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
layout(location = 3) in vec4 aTangent;      // xyz = tangent, w = handedness

layout(location = 0) out vec3 vWorldPos;
layout(location = 1) out vec2 vUV;
layout(location = 2) out vec3 vN;
layout(location = 3) out vec4 vT;           // keep w for the fragment stage

void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vUV = aUV;
    vN = normalize(mat3(uNormalMat) * aNormal);
    vT = vec4(normalize(mat3(uModel) * aTangent.xyz), aTangent.w);
    gl_Position = uViewProj * wp;
}

// ---- fragment shader ----
layout(binding = 3) uniform sampler2D uNormalMap;   // linear RGBA8 / BC5

vec3 perturbNormal(vec3 N, vec4 T4, vec2 uv, float strength) {
    vec2 xy = texture(uNormalMap, uv).xy * 2.0 - 1.0;   // BC5-style, 2 channels
    xy *= strength;                                      // 0 = flat, 1 = authored
    float z = sqrt(max(0.0, 1.0 - dot(xy, xy)));         // reconstruct z
    vec3 n_ts = vec3(xy, z);

    vec3 Nn = normalize(N);                              // re-normalize after interpolation
    vec3 T  = normalize(T4.xyz - Nn * dot(Nn, T4.xyz));  // Gram-Schmidt again
    vec3 B  = cross(Nn, T) * T4.w;                       // handedness
    return normalize(mat3(T, B, Nn) * n_ts);             // columns T,B,N
}
```

Why re-orthonormalize in the fragment shader? Linear interpolation of unit vectors across a triangle does not preserve length *or* orthogonality. Skipping this produces subtle shading seams and slightly "squashed" bumps on coarse meshes. Because $\mathbf{T}$, $\mathbf{N}$ are interpolated from *per-vertex* data it also matches MikkTSpace's requirement of per-pixel orthonormalization.

::: tip
`strength` scales $x,y$ before reconstructing $z$ — a physically sensible "bump scale" because it keeps the vector unit length. Do not scale the final normal's xy *after* z reconstruction without renormalizing.
:::

### Mapping to Tycho

The high-level `tycho_3d` API does all this for you; you only attach the texture:

```moonbit
// 'normal_tex' was uploaded as a linear (non-sRGB) texture handle.
let mat = @t3d.MaterialDesc::standard(@t3d.hex(0xB0B0B0), roughness=0.55)
  .with_normal_tex(normal_tex)
let brick = renderer.add(scene, wall_mesh, mat)
```

`MaterialDesc.normal_tex : TextureHandle?` is the field behind `with_normal_tex`. When it is `None`, `Renderer3D` binds its internal flat-normal texture so the same shader path works. For this to look correct the mesh must carry `tangents` — call `wall_mesh.compute_tangents()` before upload (or ship them in the glTF; `parse_gltf`/`parse_glb` materials carry a `normal_tex` index in `tycho_geometry`'s material description).

---

## 19.8 Derivative-Based Cotangent Frames (No Tangent Attribute)

Sometimes tangents are unavailable (procedural or runtime-generated geometry, tangent-less glTF without MikkTSpace baking). Christian Schüler's *Normal Mapping Without Precomputed Tangents* derives the frame in the **pixel shader** from screen-space derivatives. Differentiating position and UV with respect to screen coordinates $(x,y)$ relates the same $2\times2$ system as §19.4:

$$
\frac{\partial\mathbf{p}}{\partial x} = \frac{\partial u}{\partial x}\mathbf{T} + \frac{\partial v}{\partial x}\mathbf{B},\qquad
\frac{\partial\mathbf{p}}{\partial y} = \frac{\partial u}{\partial y}\mathbf{T} + \frac{\partial v}{\partial y}\mathbf{B}.
$$

Solving for $\mathbf{T},\mathbf{B}$ via the **cotangent** formulation (using $\mathbf{N}$ to turn the system into $2\times2$ cross products, which avoids explicit inverse):

```glsl
mat3 cotangentFrame(vec3 N, vec3 p, vec2 uv) {
    vec3 dp1  = dFdx(p);   vec3 dp2  = dFdy(p);
    vec2 duv1 = dFdx(uv);  vec2 duv2 = dFdy(uv);

    vec3 dp2perp = cross(dp2, N);
    vec3 dp1perp = cross(N, dp1);
    vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
    vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;

    float invmax = inversesqrt(max(dot(T, T), dot(B, B)));  // scale-invariant
    return mat3(T * invmax, B * invmax, N);
}
// usage: vec3 n = normalize(cotangentFrame(N, worldPos, uv) * n_ts);
```

Note the frame is **not** unit length per axis (only scaled by the larger), it preserves the correct *relative* stretching, and the handedness is implicit because $\mathbf{B}$ is computed with the same cross-product expression. Costs: 4 derivative evaluations (ddx/ddy are cheap on quads but undefined under divergent control flow), and the tangents are *per-triangle constant* (flat), so the result differs slightly from the baker's smooth MikkTSpace frame. Use it for debug, procedurally generated meshes, and quick prototyping; use stored tangents for authored assets.

::: warning
Derivatives are computed over 2×2 pixel quads. They are **undefined** inside non-uniform branches and break at triangle edges for tiny triangles. Sample the normal map and compute the frame in uniform control flow.
:::

---

## 19.9 Filtering and Mipmapping Normal Maps

Colour textures can be box-filtered into mip levels because lighting is (approximately) linear in albedo. **Shading is not linear in the normal.** Averaging many normals gives a vector whose *length is less than 1*:

$$
\bar{\mathbf{n}} = \frac{1}{N}\sum_i \mathbf{n}_i,\qquad \lVert\bar{\mathbf{n}}\rVert \le 1,
$$

with equality only if all normals agree. Naively renormalizing $\bar{\mathbf{n}}$ throws away exactly the information that says "this texel footprint contains highly varying normals" — i.e. that the surface is **rough** at that scale. The result: distant bumpy surfaces look *too smooth and too shiny* (specular highlights shimmer or vanish), and mip changes pop.

### Toksvig factor

Toksvig (2004) observed that $\ell = \lVert\bar{\mathbf{n}}\rVert$ encodes the variance of the normal distribution. For a Blinn–Phong exponent $s$, the effective exponent becomes

$$
s' = \frac{\ell\,s}{\ell + s(1-\ell)}.
$$

In a GGX/PBR renderer the analogue is to **widen the roughness** with the variance estimated from $\ell$: for a vMF-like distribution, $\sigma^2 \approx \frac{1-\ell}{\ell}$ (small-angle approximation), and a common fix is

$$
\alpha'^2 = \alpha^2 + \sigma^2, \qquad \sigma^2 = \frac{1-\ell}{\ell}\cdot k
$$

with a small tuning constant $k$ ($\sim\tfrac12$). Implementation: when generating mips, **do not renormalize** the filtered normals; store them in the texture (the length survives UNORM quantization of $\mathbf{xy}$ — one more reason RG formats with z reconstruction lose that signal: $z$ is derived, so the length is *lost*; bake $\ell$ into the roughness map instead, as production pipelines do).

### LEAN / LEADR mapping

Olano & Baker's **LEAN** mapping stores, per texel, the *second moments* $(\mathbb{E}[n_x],\mathbb{E}[n_y],\mathbb{E}[n_x^2],\mathbb{E}[n_y^2],\mathbb{E}[n_xn_y])$ of the slope distribution (five channels, linearly filterable!). From the filtered moments we reconstruct a **mean and covariance** of the slopes → an anisotropic Beckmann/GGX lobe covering the whole footprint. It correctly handles anisotropic roughness (brushed metal, fabric), at the cost of extra bandwidth. Linear filterability is the key insight: store things that *can* be averaged.

| Approach | Stored data | Filters correctly? | Anisotropy |
|---|---|---|---|
| Normalize normal mips | `xyz` | no (loses variance) | no |
| Toksvig | `xyz`, length | yes (roughness widening) | no |
| LEAN / LEADR | 5 moments | yes | yes |

---

## 19.10 Parallax Mapping

A normal map changes shading but not *what you see*: looking at a brick wall from a glancing angle the mortar should be hidden behind the bricks, and bricks should shift relative to each other. This is **parallax**, driven by a height field.

### 19.10.1 Basic parallax (offset) mapping

Let the surface be rendered at texture coordinate $\mathbf{uv}$, and let $\mathbf{V}_{ts}=(V_x,V_y,V_z)$ be the unit view vector (from the surface point to the eye) in tangent space. The height map $h\in[0,1]$ defines a virtual surface at depth $d = (1-h)\cdot s$ *below* the polygon, where $s$ is the depth scale. The ray from the eye through $\mathbf{uv}$ continues until it hits the virtual surface. For the 2D coordinate where it would hit a *flat* virtual surface at depth $d=h\,s$ we move along the horizontal projection of the view direction. Parametrize the ray $\mathbf{r}(t) = (\mathbf{uv}, 0) - t\,\mathbf{V}_{ts}$; it reaches height $z=-d$ when $t = d/V_z$, so the offset in the plane is

$$
\mathbf{uv}' = \mathbf{uv} - \frac{\mathbf{V}_{xy}}{V_z}\,\big(h(\mathbf{uv})\,s\big).
$$

(The variant with $V_z$ dropped, *parallax with offset limiting*, uses $\mathbf{uv}' = \mathbf{uv} - \mathbf{V}_{xy}\,h\,s$ to avoid the blow-up at grazing angles $V_z\to0$.)

This uses $h$ at the *original* coordinate rather than at the intersection, so it is exact only for slowly-varying height; it swims at grazing angles.

```glsl
vec2 parallaxOffset(vec2 uv, vec3 Vts, float scale) {
    float h = texture(uHeight, uv).r;
    return uv - Vts.xy / max(Vts.z, 0.1) * (h * scale);   // clamp Vz: offset limiting
}
```

### 19.10.2 Steep parallax mapping

Replace the single fetch by a **ray march** through the height field. Divide the depth range $[0,1]$ into $N$ layers of thickness $1/N$. Move along the (scaled) tangent-space view ray by step $\Delta\mathbf{uv} = \dfrac{\mathbf{V}_{xy}}{V_z}\dfrac{s}{N}$ per layer until the layer depth exceeds the sampled depth $1-h$:

```glsl
vec2 steepParallax(vec2 uv, vec3 V, float scale) {
    // more layers at grazing angles where the ray is longer
    float N = mix(32.0, 8.0, abs(V.z));
    float layer = 1.0 / N;
    vec2 duv = (V.xy / V.z) * scale / N;

    float depth = 0.0;
    vec2  cur   = uv;
    float hmap  = 1.0 - textureLod(uHeight, cur, 0.0).r;     // depth map
    for (int i = 0; i < 64 && depth < hmap; ++i) {
        cur  -= duv;
        hmap  = 1.0 - textureLod(uHeight, cur, 0.0).r;
        depth += layer;
    }
    // Parallax Occlusion Mapping refinement: linear interpolation
    vec2  prev = cur + duv;
    float after  = hmap - depth;
    float before = (1.0 - textureLod(uHeight, prev, 0.0).r) - (depth - layer);
    float wgt = after / (after - before);
    return mix(cur, prev, wgt);                              // POM
}
```

The final two lines are the **Parallax Occlusion Mapping** (POM, Tatarchuk 2006) refinement: between the last two samples the height field is assumed linear, so the intersection of two line segments gives the sub-layer hit. Derivation: let $a$ = (depth map − ray depth) after the hit ($\le 0$), $b$ = the same before the hit ($> 0$). The ray crosses where the signed difference is zero: weight $w = a/(a-b)$ of the *previous* sample. Cost is $N$ texture fetches per pixel: expensive; use `textureLod`/`textureGrad` with the original-UV derivatives (the loop must not use implicit derivatives inside divergent loops!).

POM additionally marches towards the light to produce **self-shadowing** (soft by min-aggregating the penetration depth). Artifacts: silhouettes are still flat polygon edges (the effect never changes the outline), and the view angle limit is set by `scale`.

::: tip
Fade parallax and normal-map strength with distance (mip level): `strength *= saturate(1.0 - mipLevel / 4.0)`. Combined with Toksvig-widened roughness (§19.9), far surfaces degrade gracefully into pure roughness.
:::

### 19.10.3 Displacement and tessellation

True **displacement mapping** moves vertices, $\mathbf{p}' = \mathbf{p} + h(\mathbf{uv})\,s\,\mathbf{N}$, requiring dense geometry. Hardware tessellation (hull/domain stages in DX11/12, tessellation shaders in Vulkan) or mesh shaders (Chapter 25, `examples/rhi/mesh`) subdivide patches on the fly with a screen-space-error-driven density. Unlike POM, displacement changes silhouettes, casts real shadows and supports correct depth. Tycho currently exposes the mesh-shader building blocks at the RHI level; its high-level `tycho_3d` pipeline uses **normal maps** (not POM or displacement) for material detail, so if you want parallax you implement it with the custom-shader path (`examples/3d/custom-shader`).

---

## 19.11 glTF Normal Textures and Pipeline Checklist

A glTF material's `normalTexture` has `index`, `texCoord`, and `scale`. The shader convention is

$$
\mathbf{n}_{ts} = \operatorname{normalize}\big((2\,\text{texel}_{rgb}-1)\cdot(\text{scale},\text{scale},1)\big),
$$

where the *green* channel points **up** (+Y, OpenGL convention). DirectX-baked maps have an inverted green channel; flip $y$ when importing them. In `tycho_3d`, the loader fills `MaterialDesc.normal_tex` from the glTF material and the mesh's `tangents` (`MeshData::tangents`) supply the frame.

Checklist when "normal maps look wrong":

1. **Color space** – texture uploaded as linear?
2. **Green channel** – DirectX vs OpenGL convention.
3. **Handedness** – mirrored UVs without `tangent.w`?
4. **Tangent source** – matches the baker (MikkTSpace)?
5. **Transforms** – tangent with model matrix, normal with normal matrix; non-uniform scale?
6. **Mips** – generated from linear data without renormalization artifacts?
7. **Winding / backfaces** – flip $\mathbf{N}$ (and $\mathbf{B}$) for back faces when two-sided.

---

## 19.12 Summary

- Per-vertex normals cannot carry sub-triangle detail; **normal maps** store a unit normal per texel in **tangent space**, making them reusable and deformation-friendly.
- The tangent frame is obtained by solving $\mathbf{e}_i = \Delta u_i\mathbf{T} + \Delta v_i\mathbf{B}$ with the inverse of the $2\times2$ UV-delta matrix; vertices accumulate, then **Gram–Schmidt** orthonormalizes against $\mathbf{N}$, and a sign $\sigma$ in `tangent.w` restores $\mathbf{B}=\sigma\,\mathbf{N}\times\mathbf{T}$ on mirrored UVs. `MeshData::compute_tangents` implements this (Lengyel); MikkTSpace is the interchange standard.
- Textures: encode $n\cdot0.5+0.5$, **linear** format only, optional BC5 with $z=\sqrt{1-x^2-y^2}$.
- The fragment shader builds $\mathrm{TBN}$, samples, and rotates to world space; without tangents use derivative-based cotangent frames.
- Mip-filtering normals loses variance: Toksvig / LEAN fix over-smooth, over-shiny distance shading.
- Parallax mapping (offset → steep → POM) fakes depth from a height field by ray marching in tangent space; true displacement needs tessellation or mesh shaders.
- In Tycho: `MeshData::compute_tangents()`, `MaterialDesc::with_normal_tex(handle)`, and glTF import.

---

## 19.13 Exercises

1. **Tangent by hand.** For triangle $\mathbf{p}_0=(0,0,0)$, $\mathbf{p}_1=(1,1,0)$, $\mathbf{p}_2=(-1,1,0)$ with UVs $(0,0),(1,0),(0,1)$, compute $\mathbf{T}$, $\mathbf{B}$, $\det$ and the handedness $\sigma$ relative to $\mathbf{N}=(0,0,1)$.
2. **Mirroring.** Repeat Exercise 1 with $u\to 1-u$ on all three vertices. Show that $\det$ changes sign and explain why $\sigma$ flips while $\mathbf{T}$ is reversed.
3. **Derivation.** Show that bump mapping with $\mathbf{n}'\propto\mathbf{N}-h_u\mathbf{T}-h_v\mathbf{B}$ has a unit-normalized tangent-space form $(−h_u,−h_v,1)/\sqrt{1+h_u^2+h_v^2}$ and compute the texel RGB for $h_u=0.3,\ h_v=-0.4$.
4. **Reconstruction error.** A BC5 texel decodes to $(x,y)=(0.8,0.7)$. Compute $z$ with and without the `max(0,·)` guard and explain what happens physically.
5. **sRGB bug.** A flat normal $(0.5,0.5,1.0)$ is sampled through an sRGB view. Compute the linearized texel and the resulting (unnormalized) tangent-space vector; by how many degrees is it tilted from $+z$?
6. **Toksvig.** Four texels have normals $(0.3,0,0.954)$, $(-0.3,0,0.954)$, $(0,0.3,0.954)$, $(0,-0.3,0.954)$. Compute $\ell=\lVert\bar{\mathbf n}\rVert$ and the Toksvig effective exponent for $s=64$.
7. **Parallax.** With $s=0.05$, $h=0.6$, $\mathbf{V}_{ts}=(0.6,0,0.8)$, compute the offset $\Delta\mathbf{uv}$ for basic parallax and for offset-limited parallax; discuss how they diverge as $V_z\to0.1$.
8. **Implementation.** Write a MoonBit test that builds a quad `MeshData`, calls `compute_tangents`, and asserts that every tangent is unit length, perpendicular to its normal, and has `w = ±1`. Then add a GLSL debug mode that outputs `T*0.5+0.5` and verify on a textured example such as `examples/3d/textures`.
