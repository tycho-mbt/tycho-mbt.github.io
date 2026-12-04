# 第 23 章：空间数据结构与可见性剔除

> **模块**：`laplaceliu/tycho_3d`（`bvh.mbt`、`picker.mbt`、`MeshBvh`、`LodHandle`）、`laplaceliu/tycho_math`（`Frustum`、`batch_frustum_cull`）  
> **示例**：`examples/3d/batch-lod-bvh`、`examples/3d/gpu-driven`、`examples/rhi/indirect-bindless`

---

## 23.1 空间划分结构对比

| 结构 | 划分方式 | 最适用场景 |
|---|---|---|
| 均匀网格（Uniform Grid） | 固定尺寸 3D 体素 | 均匀粒子、空间哈希碰撞宽相位 |
| 四叉树 / 八叉树 | 递归 4 / 8 分空间 | 地形、稀疏大世界 |
| k-d 树 | 轴对齐分割平面 | 静态点云、光子映射 |
| **层次包围盒 (BVH)** | **将图元分组为嵌套包围盒** | **光线追踪、网格拾取、动态场景** |

---

## 23.2 BVH 构建与表面积启发式 (SAH)

在 `3d/bvh.mbt` 中，`MeshBvh::build` 在网格局部空间构建二叉树（`BVH_LEAF_SIZE = 8`，`BVH_MAX_DEPTH = 32`），每次沿质心包围盒最长轴按中位数划分。拾取时将世界射线通过 `Affine3::inverse`（不归一化方向向量，保留世界距离 $t$）变换到局部空间遍历。

对于光追加速结构（BLAS/TLAS），**表面积启发式（SAH）** 以子节点包围盒表面积之比 $S_L / S_N$ 估计射线命中概率，选择预期相交代价最小的分割面：

$$C(L, R) = C_{\text{trav}} + \frac{S_L}{S_N} N_L C_{\text{isect}} + \frac{S_R}{S_N} N_R C_{\text{isect}}$$

---

## 23.3 Hi-Z 遮挡剔除、距离 LOD 与 GPU 驱动渲染

- **Hi-Z 遮挡剔除**：利用上一帧深度构建 Min/Max Mip 金字塔，将物体包围盒投影到屏幕并采样对应 Mip 层级，剔除被山体/墙体完全遮挡的物体。
- **距离 LOD**：按屏幕投影占比 $s_{\text{screen}} \approx \frac{r \cot(\text{fov}/2)}{d}$ 配合滞回阈值切换细节模型（`create_lod_spec`）。
- **GPU 驱动剔除（`3d/gpu-driven`）**：计算着色器并行完成视锥/Hi-Z 剔除并原子追加 `DrawIndexedIndirectCommand`，随后通过 `draw_indexed_indirect_count` + `BindlessHeap` 一次提交全场景。

---

## 23.4 小结与练习

### 小结
- `MeshBvh` 将网格拾取从 $O(N)$ 降至 $O(\log N)$；SAH 优化光追 BVH 遍历效率。

### 练习
1. 为什么 `3d/bvh.mbt` 在网格**局部空间**构建 `MeshBvh` 而非世界空间？
2. 说明为什么 LOD 切换阈值必须设置**滞回区间（Hysteresis）**。
