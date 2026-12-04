# Chapter 16: Case Study — Frog Ferry

> **Example**: `examples/general/frog-ferry`  
> **Layers Used**: `tycho_3d` + `tycho_2d` + `tycho_geometry` + `tycho_math` + `tycho_window`

![general/frog-ferry screenshot](https://raw.githubusercontent.com/tycho-mbt/examples/main/general/frog-ferry/screenshot.png)
*`examples/general/frog-ferry` — A complete pond game in pure MoonBit combining a 3D world and a 2D HUD.*

## 16.1 Putting the Stack Together

*Frog Ferry* is a complete, playable arcade game that demonstrates how Tycho's subsystems compose in a real application:
- **3D World (`tycho_3d`)**: Procedural pond terrain (`PondData`) with a custom lit water caustics shader, transparent water surface with depth-based absorption, shoreline foam, boat wake, and lily pads.
- **Gameplay & Physics (`src/game/`)**: Hero rowboat (`Boat`) with arcade rowing physics, a damped spring tower of frogs (`FrogStack`) riding on the boat, `FrogManager` spawning/delivery logic (matching frog hat colors to home pads for combo chains), and a dynamic day/night cycle.
- **2D HUD Composition (`tycho_2d`)**: Renders the score, combo counter, timer, and touch controls (dynamic virtual joystick on Android) into a `DisplayList` composited directly over the 3D frame.

## 16.2 Cross-Target Architecture

The game logic lives in a target-agnostic `library` package (`examples/general/frog-ferry`), wrapped by thin entry packages:
- `examples/general/frog-ferry/native` (Desktop: `WASD`/arrows to row, `Space` to croak a ripple, mouse wheel to zoom)
- `examples/android/frog-ferry` (Android: virtual joystick, tap to start/croak, pinch to zoom)

## 16.3 Headless Gameplay & Visual Verification

Following Tycho's headless-first contract, `general/frog-ferry` verifies three invariants automatically without opening a window:
1. **3D Pond & Caustics Render**: Asserts pixel distributions (`lit`, `teal`, `warm`, `green`) in an 800×600 offscreen frame.
2. **120-Frame Rowing + 2D HUD Composite**: Scripts 120 frames of rowing with a seeded 5-frog tower and verifies HUD pixel composition.
3. **End-to-End Gameplay State Machine**: Drives a real frog pickup and matching-color delivery, asserting `picked >= 1`, `ferried >= 1`, `score > 0`, and `0` validation errors.

Setting `FROG_FERRY_RECORD=<dir>` runs an autopilot that exports `frame_0000.png`… from the exact same 3D + 2D HUD composite path for video encoding.
