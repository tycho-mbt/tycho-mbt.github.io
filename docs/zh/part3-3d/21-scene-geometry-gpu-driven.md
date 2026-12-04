# 第 21 章：几何体、场景图与 GPU 驱动渲染

> **模块**：`laplaceliu/tycho_geometry`、`laplaceliu/tycho_3d`  
> **示例**：`examples/3d/hello`、`examples/3d/gltf`、`examples/3d/gltf-animation`、`examples/3d/batch-lod-bvh`、`examples/3d/gpu-driven`、`examples/rhi/indirect-bindless`

![3d/hello screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/3d/hello/screenshot.png)
*`examples/3d/hello` —— `tycho_3d` 场景图、`tycho_geometry` 原语、环境光照与 BVH 拾取。*

---

## 21.1 CPU 几何层 (`tycho_geometry`)

`tycho_geometry` 零 GPU 依赖，可编译至 `native`、`wasm` 与 `js`。核心类型 `MeshData` 包含位置、法线、UV、32 位索引以及可选的切线、顶点色、蒙皮权重与形变目标；内置 `box`、`sphere`、`cylinder`、`torus`、`tube`、`catmull_rom_chain`、`Shape2D` 挤出，以及 `parse_obj_text`、`parse_gltf`、`parse_glb`。

## 21.2 代际校验的 Arena 场景图 (`tycho_3d::Scene`)

`Scene` 采用代际校验（Generation-checked）的 Arena 存储节点并返回轻量级 `NodeId` 句柄，支持父子层级变换传播（`scene.update()`）、可见性继承（`set_visible`）、节点查找（`find_by_name`）以及 `look_at`。

## 21.3 拾取、距离 LOD、Bindless 与 GPU 驱动剔除

- **BVH 射线拾取**：`renderer.pick_pixels` 将屏幕点击反投影为世界射线并遍历每个网格的 `MeshBvh`。
- **距离 LOD 与自动合批**：`create_lod_spec` 按距离切换细节层级，相同网格与材质自动实例化合批。
- **Bindless + GPU 驱动渲染**：`BindlessHeap` 配合计算着色器视锥体剔除与 `draw_indexed_indirect`，将海量物体的 CPU 绘制提交开销降至 $O(1)$。

---

## 21.4 小结与练习

### 小结
- `tycho_geometry` 与 `tycho_3d` 分别负责跨平台网格资产与基于 Arena 场景图的高效 PBR 渲染。

### 练习
1. 为什么在动态增删节点的场景中，带版本号（Generation）的 `NodeId` 比裸数组下标更安全？
2. 解释 `BindlessHeap` 为何是实现 `draw_indexed_indirect` 单次全场景绘制的关键前提。
