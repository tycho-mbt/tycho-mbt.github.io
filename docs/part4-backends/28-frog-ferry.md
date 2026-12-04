# Chapter 28: Case Study — Frog Ferry

> **Example**: `examples/general/frog-ferry`  
> **Layers Used**: `tycho_3d` + `tycho_2d` + `tycho_geometry` + `tycho_math` + `tycho_window`

![general/frog-ferry screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/general/frog-ferry/screenshot.png)
*`examples/general/frog-ferry` — A complete pond game in pure MoonBit combining a 3D world and a 2D HUD.*

Every chapter in this book builds toward shipping an interactive, cross-platform application. *Frog Ferry* (`examples/general/frog-ferry`) is a complete pond-ferrying arcade game written in pure MoonBit that composes `tycho_3d`, `tycho_2d`, `tycho_geometry`, `tycho_math`, and `tycho_window`.

---

## 16.1 Architecture: 3D World + 2D HUD Composition

In a real game, you render the 3D world first and then composite a crisp 2D HUD (score, combo, timer, touch joystick) on top:

```
Frame Start
 ├── 1. Update Physics & Gameplay (Boat, FrogStack spring tower, FrogManager, DayCycle)
 ├── 2. Render 3D World via @t3d.Renderer3D (Pond floor caustics, transparent water, boat, frogs)
 ├── 3. Build 2D HUD @t2d.DisplayList (Score, combo, timer, virtual joystick on Android)
 └── 4. Composite 2D HUD over 3D render target & Present
```

### Key Game Modules (`examples/general/frog-ferry/src/`)
- **`scene/PondData`**: Procedural pond terrain with a custom lit water caustics shader and transparent water surface featuring depth-based absorption, shoreline foam, boat wake, and lily pads.
- **`scene/Boat`**: Hero rowboat with arcade rowing physics, oar animation, and wake emission.
- **`game/FrogStack`**: Damped spring-physics tower of frogs riding on the boat—swaying realistically as you turn and accelerate!
- **`game/FrogManager`**: Spawns frogs with colored hats, detects pickups when the boat drifts near, and scores deliveries at matching-color home pads (chaining consecutive same-home deliveries for bonus multipliers).
- **`game/Game`**: Coordinates the day/night lighting cycle, camera zoom, input handling, and HUD state.

---

## 16.2 Cross-Target Entry Points

The game logic is packaged as a target-agnostic MoonBit `library` (`examples/general/frog-ferry`), wrapped by thin platform entries:
- **Desktop (`examples/general/frog-ferry/native`)**: `WASD`/arrow keys to row, `Space` to croak a ripple, scroll wheel to zoom.
- **Android (`examples/android/frog-ferry`)**: Dynamic virtual joystick, tap to start/croak, pinch to zoom.

---

## 16.3 Headless Gameplay & Visual Verification

Following Tycho's headless-first contract, `general/frog-ferry` runs three automated checks every time it executes without `--window`:
1. **3D Pond & Caustics Render**: Renders the pond and water shaders into an 800×600 target and asserts pixel distributions (`lit`, `teal`, `warm`, `green`).
2. **120-Frame Rowing + 2D HUD Composite**: Scripts 120 frames of rowing with a seeded 5-frog tower, verifying wake animation, spring tower motion, and 2D HUD pixel composition.
3. **Gameplay State Machine**: Drives a real pickup and matching-color delivery, asserting `picked >= 1`, `ferried >= 1`, `score > 0`, and `0` GPU validation errors.

Setting `FROG_FERRY_RECORD=<dir>` (and optional `FROG_FERRY_RECORD_FRAMES=<n>`) runs an autopilot that exports `frame_0000.png`… from the exact same 3D + 2D HUD composite path for video encoding.

---

## 16.4 Where to Go Next

- Browse all 100+ runnable examples in [`tycho-mbt/examples`](https://github.com/tycho-mbt/examples).
- Inspect the module breakdown in [Appendix A: Module & Crate Map](/appendices/modules).
- Experiment by modifying `examples/rhi/pbr-showcase` or `examples/3d/hello` and running `moon build --target native ... --window`.
