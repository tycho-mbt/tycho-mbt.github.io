# 第 28 章：综合实战 — Frog Ferry

> **示例**：`examples/general/frog-ferry`  
> **涉及层**：`tycho_3d` + `tycho_2d` + `tycho_geometry` + `tycho_math` + `tycho_window`

![general/frog-ferry screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/general/frog-ferry/screenshot.png)
*`examples/general/frog-ferry` —— 纯 MoonBit 编写的 3D 世界 + 2D HUD 完整池塘摆渡游戏。*

*Frog Ferry* 将本书全部技术栈融会贯通于一款可玩游戏：
1. **3D 世界 (`tycho_3d`)**：程序化池塘地形（`PondData`）配合自定义水下焦散光照着色器、半透明水体（深度吸收、岸边浪花、船尾波纹与睡莲）。
2. **玩法与物理 (`src/game/`)**：划船物理（`Boat`）、随船体加速自然摆动的临界阻尼弹簧青蛙塔（`FrogStack`）、同色荷叶连击送达计分（`FrogManager`）以及昼夜光影循环。
3. **2D HUD 合成 (`tycho_2d`)**：将分数、连击与 Android 虚拟摇杆绘制为 `DisplayList`，直接合成在 3D 画面之上。
4. **无头自动化校验**：每次无头运行都会自动验证 3D 水体渲染像素分布、120 帧划船与 2D HUD 合成，以及真实的青蛙接送得分状态机（且 GPU 验证层错误为 `0`）。
