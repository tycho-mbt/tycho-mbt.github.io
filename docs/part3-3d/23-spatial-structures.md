# Chapter 23: Spatial Data Structures & Visibility Culling

> **Modules**: `laplaceliu/tycho_3d` (`bvh.mbt`, `picker.mbt`, `MeshBvh`, `LodHandle`), `laplaceliu/tycho_math` (`Frustum`, `batch_frustum_cull`)  
> **Examples**: `examples/3d/batch-lod-bvh`, `examples/3d/gpu-driven`, `examples/rhi/indirect-bindless`

Testing every triangle of a 100,000-triangle mesh against a picking ray, or submitting 10,000 draw calls for objects behind the camera, quickly destroys frame rates. **Spatial acceleration structures** and **visibility culling** reduce work from $O(N)$ to $O(\log N)$ or $O(1)$.

---

## 23.1 Spatial Partitioning Taxonomy

| Structure | Partitioning | Best For |
|---|---|---|
| **Uniform Grid** | Fixed-size 3D cells | Uniformly distributed particles, broadphase hashing |
| **Quadtree / Octree** | Recursive 4-way / 8-way space split | Terrains, sparse open worlds |
| **k-d Tree** | Axis-aligned splitting planes | Static point clouds, photon maps |
| **BVH (Bounding Volume Hierarchy)** | Groups *primitives* into nested bounding boxes | Ray tracing, mesh picking, dynamic scenes |

---

## 23.2 BVH Construction & Surface Area Heuristic (SAH)

A **BVH** wraps every leaf cluster of triangles in a tight `Aabb3` and recursively groups them into a binary tree.

### Median Split (`tycho_3d::MeshBvh`)
In `3d/bvh.mbt`, `MeshBvh::build` constructs a local-space binary BVH over triangle centroids:
- Leaf threshold: `BVH_LEAF_SIZE = 8` triangles, max depth `BVH_MAX_DEPTH = 32`.
- At each node, it computes the centroid bounding box `cmax - cmin`, picks the longest axis, sorts centroids along that axis, and splits at the median (`(start + end) / 2`).
- During `MeshBvh::ray_hit`, the world ray is transformed into local space once via `Affine3::inverse` (without renormalizing the direction, keeping hit `t` in world units) and traverses only nodes whose AABB the ray hits.

### Surface Area Heuristic (SAH)
For ray tracing (BLAS/TLAS), median splits can create overlapping boxes of unequal density. The **SAH** estimates the expected cost of splitting a node $N$ with surface area $S_N$ into children $L$ and $R$:

$$C(L, R) = C_{\text{trav}} + \frac{S_L}{S_N} N_L C_{\text{isect}} + \frac{S_R}{S_N} N_R C_{\text{isect}}$$

Because the probability that a random ray hitting $N$ also hits child $L$ is proportional to the surface-area ratio $S_L / S_N$, **binned SAH** evaluates 8–16 candidate split planes per axis and picks the lowest-cost partition.

---

## 23.3 Visibility Culling & Hi-Z Occlusion

1. **Frustum Culling**: `@tmath.batch_frustum_cull` tests world AABBs against the 6 camera frustum planes (Chapter 6).
2. **Hi-Z Occlusion Culling**: Build a min/max depth mip pyramid (`Hi-Z` buffer) from the previous frame's depth buffer. Project an object's bounding box to screen space, select the mip level where the box covers $\sim 2\times 2$ texels, and compare the box's nearest depth against the Hi-Z texel—culling objects hidden behind walls or mountains!

---

## 23.4 Distance LOD, Batching & GPU-Driven Indirect Rendering

### Screen-Space Error & Distance LOD
Small or distant objects do not need 50,000 triangles. Projecting an object's bounding sphere radius $r$ at distance $d$ gives its approximate screen-space fraction:

$$s_{\text{screen}} \approx \frac{r \cot(\text{fov}/2)}{d}$$

`tycho_3d::create_lod_spec` switches mesh detail levels based on distance (with hysteresis bands to prevent popping), demonstrated in `examples/3d/batch-lod-bvh`.

### GPU-Driven Culling (`3d/gpu-driven`, `rhi/indirect-bindless`)
Instead of culling on the CPU and issuing thousands of `draw_indexed` calls:
1. Upload all instance transforms and AABBs into an SSBO, and all textures into a `BindlessHeap`.
2. Dispatch a **compute shader** that frustum-culls each instance and atomically appends surviving `DrawIndexedIndirectCommand` structs into an `Indirect` buffer.
3. Execute `cmd.draw_indexed_indirect_count(...)` in a single GPU-driven pass!

```glsl
// Conceptual GPU-driven culling compute shader:
if (frustum_visible(instances[id].aabb)) {
    uint slot = atomicAdd(drawCount, 1);
    indirectCmds[slot] = build_draw_cmd(instances[id]);
}
```

---

## 23.5 Summary & Exercises

### Summary
- BVHs partition primitives rather than empty space; `MeshBvh` gives $O(\log N)$ ray picking, while SAH optimizes trees for ray tracing.
- Combining frustum culling, Hi-Z occlusion, distance LOD, `BindlessHeap`, and `draw_indexed_indirect` scales scenes to tens of thousands of objects.

### Exercises
1. Why does `3d/bvh.mbt` build `MeshBvh` in **local space** instead of world space?
2. Given a node AABB of size $4 \times 4 \times 4$, compute its surface area $S_N$. If a split produces two boxes of size $2 \times 4 \times 4$ with 50 triangles each, what is $S_L / S_N$?
3. Why is `S_L / S_N` greater than `0.5` even though the volume was cut exactly in half?
4. Explain why LOD switching uses **hysteresis** (different thresholds for upgrading vs. downgrading) when a camera hovers near a boundary.
5. In a GPU-driven pipeline, why is `BindlessHeap` essential alongside `draw_indexed_indirect`?
