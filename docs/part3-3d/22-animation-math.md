# Chapter 22: Animation Mathematics: Keyframes, Skinning & Morphing

> **Modules**: `laplaceliu/tycho_3d` (`Clock`, `AnimationClip`, `AnimationMixer`, `AnimationAction`, `AnimationPlayer`, `Vec3Track`, `QuatTrack`, `TransformTrack`, `load_gltf_animations`, `Renderer3D::create_skinned_mesh_node`, `Renderer3D::create_morph_mesh_node`, `Renderer3D::set_morph_weights`), `laplaceliu/tycho_geometry` (`GltfAnimationInterpolation`, `MeshData::skin_joints`/`skin_weights`/`morph_targets`), `laplaceliu/tycho_math` (`Quat`, `Transform`, `Mat4`)  
> **Examples**: `examples/3d/animation`, `examples/3d/skinning`, `examples/3d/morph`, `examples/3d/gltf-animation`, `examples/general/frog-ferry`

Animation is *mathematics applied over time*. A character walking, a door swinging, a face smiling, a totem of frogs wobbling on a boat — each is a function $\mathbf{q}(t)$ that we sample once per frame, convert into matrices, and feed to the vertex shader. This chapter builds the whole stack: how time is measured, how keyframes are interpolated, how several animations are blended, how a skeleton deforms a mesh (skinning) and its failure modes, how blend shapes work, a taste of inverse kinematics, and finally physically-inspired procedural motion (springs) and the numerical integrators that drive it.

---

## 22.1 Time, Clocks and the Game Loop

Everything animates against a scalar **time** $t$ (seconds). Two notions exist:

- **Wall-clock / frame delta** $\Delta t_k = t_k - t_{k-1}$, measured per frame, noisy and occasionally huge (breakpoint, window drag, tab switch).
- **Simulation time**, advanced by us in a controlled way.

`@t3d.Clock` is the small helper for the first one: `Clock::new(max_delta?)` creates a clock, `tick(now)` takes the current absolute time and returns the (clamped) delta, and `delta()`, `elapsed()`, `frames()`, `fps()` and `reset()` expose the state.

```moonbit
let clock = @t3d.Clock::new(max_delta=0.1)   // never advance more than 100 ms per frame
// each frame:
let dt = clock.tick(now_seconds)
mixer.update(scene, dt)
```

The `max_delta` clamp matters: if the process stalls for 3 s, an unclamped animation would jump 3 s, and a spring simulation (§22.13) could explode. We return to *fixed vs. variable* timestep in §22.14.

---

## 22.2 Keyframe Tracks and Interpolation Modes

A **track** is a list of times $t_0 < t_1 < \dots < t_{n-1}$ with values $\mathbf{v}_i$. Sampling at $t$ means finding the segment $i$ with $t_i \le t < t_{i+1}$ and the normalized local parameter

$$
\alpha = \frac{t - t_i}{t_{i+1}-t_i}\in[0,1).
$$

Outside $[t_0,t_{n-1}]$ the value is clamped to the first/last key. Finding $i$ is a binary search ($O(\log n)$) or a cached index when time moves monotonically.

In `tycho_3d`:

| Type | Fields | Meaning |
|---|---|---|
| `Vec3Track` | `times : Array[Float]`, `values : Array[Vec3]`, `interpolation` | translation or scale channel |
| `QuatTrack` | `times`, `values : Array[Quat]`, `interpolation` | rotation channel |
| `TransformTrack` | `translation?`, `rotation?`, `scale?` | one node's TRS channels (`sample_with(base, t)` falls back to `base` for absent channels) |
| `AnimationChannel` | `NodeId`, `TransformTrack` | binds a track to a scene node |
| `AnimationClip` | `name`, `channels` | a named set of channels; `duration()` = longest channel |

`Interpolation` in `tycho_3d` has two modes — **`Step`** and **`Linear`** — and the sampler for `Vec3Track` is exactly

$$
\mathbf{v}(t) = \begin{cases} \mathbf{v}_i & \text{Step}\\ (1-\alpha)\,\mathbf{v}_i + \alpha\,\mathbf{v}_{i+1} & \text{Linear}\end{cases}
$$

(`self.values[i].lerp(self.values[i+1], a)`).

```moonbit
let bob = @t3d.Vec3Track::new(
  [0.0, 0.5, 1.0],
  [@tmath.Vec3::new(0.0, 0.0, 0.0), @tmath.Vec3::new(0.0, 0.4, 0.0), @tmath.Vec3::new(0.0, 0.0, 0.0)],
  interpolation=@t3d.Interpolation::Linear,
)
let spin = @t3d.QuatTrack::new(
  [0.0, 1.0],
  [@tmath.Quat::identity(), @tmath.Quat::from_axis_angle(@tmath.Vec3::unit_y(), 3.14159)],
)
let clip = @t3d.AnimationClip::new("bob-spin", [
  @t3d.AnimationChannel::new(cube, @t3d.TransformTrack::new(translation=bob, rotation=spin)),
])
```

::: warning
`Quat::identity` / `Quat::from_axis_angle` are the usual `tycho_math` constructors; check `math/pkg.generated.mbti` for the exact names in your version before relying on them in new code.
:::

### 22.2.1 Step

**Step** (constant/“stepped”) holds $\mathbf{v}_i$ until the next key: used for visibility toggles, sprite-sheet frames, or discrete state. It has a discontinuity at every key.

### 22.2.2 Linear

Linear interpolation of positions is the simplest $C^0$ curve. Velocity is *piecewise constant* with a jump at each key, which looks mechanical for long segments. Keys are therefore baked at 30–60 Hz by DCC tools (Blender, Maya) and linear interpolation is perfectly smooth in practice.

### 22.2.3 Cubic Hermite spline (glTF `CUBICSPLINE`)

For sparse keys we want $C^1$ continuity. A cubic Hermite segment is defined by the values $\mathbf{p}_0,\mathbf{p}_1$ and the **tangents** $\mathbf{m}_0,\mathbf{m}_1$ at its endpoints (derivatives with respect to *time*, so they carry units of value/second). The segment is the unique cubic $\mathbf{p}(\alpha)=\mathbf{a}\alpha^3+\mathbf{b}\alpha^2+\mathbf{c}\alpha+\mathbf{d}$ with

$$
\mathbf{p}(0)=\mathbf{p}_0,\quad \mathbf{p}(1)=\mathbf{p}_1,\quad \mathbf{p}'(0)=\mathbf{m}_0\,\Delta,\quad \mathbf{p}'(1)=\mathbf{m}_1\,\Delta,
$$

where $\Delta=t_{i+1}-t_i$ rescales time-derivatives to the $\alpha$ domain ($d\alpha/dt=1/\Delta$). Solving four linear equations: $\mathbf{d}=\mathbf{p}_0$, $\mathbf{c}=\mathbf{m}_0\Delta$, and

$$
\begin{aligned}
\mathbf{a}+\mathbf{b} &= \mathbf{p}_1-\mathbf{p}_0-\mathbf{m}_0\Delta,\\
3\mathbf{a}+2\mathbf{b} &= \mathbf{m}_1\Delta-\mathbf{m}_0\Delta,
\end{aligned}
\;\Rightarrow\;
\mathbf{a}=2\mathbf{p}_0-2\mathbf{p}_1+\Delta(\mathbf{m}_0+\mathbf{m}_1),\;\;
\mathbf{b}=-3\mathbf{p}_0+3\mathbf{p}_1-\Delta(2\mathbf{m}_0+\mathbf{m}_1).
$$

Regrouping by endpoint gives the glTF specification's **Hermite basis form**:

$$
\boxed{\;
\mathbf{p}(\alpha) = (2\alpha^3-3\alpha^2+1)\,\mathbf{p}_0
+ (\alpha^3-2\alpha^2+\alpha)\,\Delta\,\mathbf{b}_0
+ (-2\alpha^3+3\alpha^2)\,\mathbf{p}_1
+ (\alpha^3-\alpha^2)\,\Delta\,\mathbf{a}_1\;}
$$

where glTF names the tangents stored with each key as **in-tangent** $\mathbf{a}_k$ and **out-tangent** $\mathbf{b}_k$ (the output accessor holds `[a_k, v_k, b_k]` triples). Segment $i\to i+1$ uses $\mathbf{b}_i$ (leaving key $i$) and $\mathbf{a}_{i+1}$ (arriving at key $i+1$). Check endpoints: $\alpha=0$ gives $\mathbf{p}_0$; $\alpha=1$ gives $\mathbf{p}_1$ because $2-3+1\!=\!0$, $-2+3\!=\!1$. A **Catmull–Rom** choice for the tangents is $\mathbf{m}_i=\dfrac{\mathbf{p}_{i+1}-\mathbf{p}_{i-1}}{t_{i+1}-t_{i-1}}$.

::: warning
**What Tycho does with `CubicSpline`.** `tycho_geometry` parses glTF animation channels with `GltfAnimationInterpolation` (`Step`, `Linear`, `CubicSpline`). `tycho_3d::load_gltf_animations` currently maps `Step` → `Interpolation::Step` and **everything else → `Linear`**; for cubic-spline channels it uses each key's *value* and ignores the in/out tangents (see the doc comment in `3d/gltf.mbt`: "cubic-spline keys use their value key"). Densely baked clips are unaffected, but a sparse cubic clip will look more angular than in Blender. If you need true Hermite, evaluate the formula above yourself from the `GltfAnimation` data.
:::

A small Hermite helper you could write yourself:

```moonbit
fn hermite(
  p0 : @tmath.Vec3, b0 : @tmath.Vec3,  // value and out-tangent at key i
  p1 : @tmath.Vec3, a1 : @tmath.Vec3,  // value and in-tangent at key i+1
  dt : Float, s : Float,
) -> @tmath.Vec3 {
  let s2 = s * s
  let s3 = s2 * s
  p0.scale(2.0 * s3 - 3.0 * s2 + 1.0) +
  b0.scale((s3 - 2.0 * s2 + s) * dt) +
  p1.scale(-2.0 * s3 + 3.0 * s2) +
  a1.scale((s3 - s2) * dt)
}
```

---

## 22.3 Interpolating Rotations

Rotations must be interpolated on the unit 3-sphere $S^3$ of quaternions, not component-wise (Euler angles suffer gimbal lock and uneven speed; matrices lose orthogonality).

### 22.3.1 Slerp derivation

For unit quaternions $\mathbf{q}_0,\mathbf{q}_1$ with $\cos\theta=\mathbf{q}_0\cdot\mathbf{q}_1$ (4D dot), the geodesic (great-circle arc) with constant angular speed is

$$
\operatorname{slerp}(\mathbf{q}_0,\mathbf{q}_1;\alpha)=\frac{\sin((1-\alpha)\theta)}{\sin\theta}\mathbf{q}_0+\frac{\sin(\alpha\theta)}{\sin\theta}\mathbf{q}_1.
$$

*Derivation sketch.* The point lies in the plane spanned by $\mathbf{q}_0$ and $\mathbf{q}_1$, so $\mathbf{q}(\alpha)=w_0\mathbf{q}_0+w_1\mathbf{q}_1$. Require angle $\alpha\theta$ from $\mathbf{q}_0$: $\mathbf{q}\cdot\mathbf{q}_0=\cos\alpha\theta=w_0+w_1\cos\theta$ and angle $(1-\alpha)\theta$ from $\mathbf{q}_1$: $\cos(1-\alpha)\theta=w_0\cos\theta+w_1$. Solving the 2×2 system gives the weights above (use $\sin(\theta-\alpha\theta)=\sin\theta\cos\alpha\theta-\cos\theta\sin\alpha\theta$). For $\theta\to0$ the weights degenerate ($0/0$); implementations fall back to **nlerp** (normalized lerp) below a small threshold.

### 22.3.2 Hemisphere check

$\mathbf{q}$ and $-\mathbf{q}$ represent the *same* rotation, but slerp between $\mathbf{q}_0$ and $-\mathbf{q}_1$ traverses the long way ($\theta>90^\circ$ in 4D), spinning the object nearly 360° the wrong direction. The fix: if $\mathbf{q}_0\cdot\mathbf{q}_1<0$, negate $\mathbf{q}_1$ before interpolating:

```
dot(q0,q1) < 0 ?   q1 := -q1     // choose the shorter arc (angle <= 90 deg in R^4)
```

This is mandatory for animation tracks, which come from arbitrary DCC exports. `@tmath.Quat::slerp` is what `tycho_3d`'s blending code uses (`acc.rotation.slerp(sampled.rotation, alpha)`); make sure hand-built tracks keep neighbouring quaternions in the same hemisphere if you target other consumers.

| Method | Constant speed | Cost | Commutative blend? |
|---|---|---|---|
| Euler lerp | no | cheap | no, gimbal lock |
| nlerp | no (but same path) | cheap | roughly |
| slerp | yes | sin/acos | no |
| squad | smooth $C^1$ through keys | most | no |

---

## 22.4 Clips, Players and Looping

A `TransformTrack` produces a local `Transform` per node. `AnimationClip::duration()` is the maximum track duration. Two playback front-ends exist:

- **`AnimationPlayer`** — plays one clip: `play`, `pause`, `seek`, `set_speed`, `set_looping`, `update(scene, dt)`, `apply(scene)`, plus `time()`, `duration()`, `is_playing()`.
- **`AnimationMixer`** — owns many actions and blends them (§22.5).

Time wrapping with a speed factor $s$: $t \leftarrow t + s\,\Delta t$ and then, with duration $D$:

| `LoopMode` | Mapping of $t$ | Use |
|---|---|---|
| `Repeat` | $t \bmod D$ | walk cycle |
| `Once` | $\min(t,D)$, finish flag | one-shot (jump, attack) |
| `PingPong` | triangle wave: $D-\lvert (t \bmod 2D)-D\rvert$ | idle breathing, platforms |

For a negative speed use $t\bmod D$ with the positive-remainder convention; `AnimationAction::is_finished` reports completion for `Once`.

---

## 22.5 Blending Animations: `AnimationMixer`

Real characters layer motion: walk and run at speeds between, idle plus a hit-reaction, aim offsets. The `AnimationMixer` owns `AnimationAction`s (one per clip, `mixer.add(clip)`), each with a time, speed, loop mode, a user **weight** (`set_weight`, clamped to $[0,1]$) and an internal **fade weight** driven by `fade_in(duration)`, `fade_out(duration)` and `cross_fade(from, to, duration)`. The effective weight is $w_a = w_{\text{user}}\cdot w_{\text{fade}}$, with the fade factor linear in time: $w_{\text{fade}}(\tau)=(1-\tau/T)\,w_0+(\tau/T)\,w_1$.

```moonbit
let mixer = @t3d.AnimationMixer::new()
let idle = mixer.add(idle_clip)
let walk = mixer.add(walk_clip)
walk.set_weight(0.0)
// later, when the player starts moving:
mixer.cross_fade(idle, walk, 0.25)   // 0.25 s
// every frame:
mixer.update(scene, dt)              // advances time, blends, writes local transforms
```

### 22.5.1 Weighted blend of transforms

Given $K$ active actions with sampled local transforms $(\mathbf{t}_k,\mathbf{r}_k,\mathbf{s}_k)$ for the same node and weights $w_k$, the **normalized** blend is

$$
\mathbf{t}=\frac{\sum_k w_k\mathbf{t}_k}{\sum_k w_k},\qquad
\mathbf{s}=\frac{\sum_k w_k\mathbf{s}_k}{\sum_k w_k},\qquad
\mathbf{r}=\text{normalized weighted rotation average}.
$$

Normalization guarantees that a single action of weight $0.5$ yields its *full* pose rather than a half-way mix with the rest pose; the header comment of `3d/mixer.mbt` states exactly that.

### 22.5.2 Quaternion blending of $K$ rotations

There is no closed-form slerp for $K>2$ rotations. Two standard techniques:

1. **Incremental slerp** (what `AnimationMixer` does): maintain accumulated weight $W_k=\sum_{j\le k}w_j$ and fold in each rotation with $\alpha_k = w_k/W_k$:
$$
\mathbf{r}_k=\operatorname{slerp}(\mathbf{r}_{k-1},\,\mathbf{q}_k,\,\alpha_k).
$$
Result depends slightly on action order but is exact for $K=2$ and well-behaved otherwise.
2. **Normalized linear blend** (nlerp): $\mathbf{r}=\dfrac{\sum_k w_k\,\sigma_k\mathbf{q}_k}{\lVert\cdot\rVert}$ with $\sigma_k=\operatorname{sign}(\mathbf{q}_k\cdot\mathbf{q}_{ref})$ to keep all quaternions in one hemisphere. Order-independent and cheap; speed is non-constant but this is imperceptible for similar poses.

### 22.5.3 Cross-fading

`cross_fade(from, to, T)` rewinds `to` to weight 0 and ramps `from` $1\to0$ and `to` $0\to1$ over $T$ seconds. With normalized blending the sum of weights is 1 throughout so the pose stays inside the convex hull of the two clips. To avoid **foot sliding** when blending walk and run, synchronize their normalized phase $\phi=t/D$ (*sync markers*) and blend durations as $D = (1-\beta)D_a+\beta D_b$.

### 22.5.4 Additive animation

Additive layers store a **difference from a reference pose** (usually frame 0 of the clip) and add it to the base:

$$
\mathbf{t}=\mathbf{t}_{base}+w\,(\mathbf{t}_{add}-\mathbf{t}_{ref}),\qquad
\mathbf{r}=\big(\mathbf{r}_{add}\,\mathbf{r}_{ref}^{-1}\big)^{w}\,\mathbf{r}_{base}.
$$

The power $\mathbf{q}^w$ of a unit quaternion is the rotation about the same axis by $w$ times the angle (or `slerp(identity, q, w)`). Typical uses: lean/aim offsets, breathing over any base motion, damage flinch. `AnimationMixer` does not provide additive layers; compose them manually by sampling `TransformTrack::sample_with` and writing the node transforms yourself.

---

## 22.6 Skeletons, Bind Pose and Inverse Bind Matrices

A **skeleton** is a tree of joints; each joint has a local transform $\mathrm{L}_j$ (what animation writes) and a world transform defined by the hierarchy:

$$
\mathrm{W}_j = \mathrm{W}_{\text{parent}(j)}\,\mathrm{L}_j.
$$

In `tycho_3d` joints are just scene nodes (`NodeId`) whose `world_transform` is produced by `Scene::update()`; animation writes their *local* transforms through `AnimationMixer::update(scene, dt)` or `AnimationPlayer::update(scene, dt)`.

The mesh is authored in a reference **bind pose** (T-pose). Let $\mathrm{B}_j$ be the world transform of joint $j$ *at bind time*. A vertex $\mathbf{v}$ given in model space during binding is, in the joint's own frame, $\mathrm{B}_j^{-1}\mathbf{v}$. This is the key idea: **bring the vertex into the joint's local frame once** (using the stored **inverse bind matrix**, IBM), and then, per frame, push it out through the *current* joint world matrix $\mathrm{W}_j$:

$$
\mathbf{v}'_j=\mathrm{W}_j\,\mathrm{B}_j^{-1}\,\mathbf{v}.
$$

At bind pose, $\mathrm{W}_j=\mathrm{B}_j$ so $\mathbf{v}'_j=\mathbf{v}$: the skinning matrix is the identity and the mesh is undeformed — a very useful sanity test. Define the per-joint **skinning (joint) matrix**

$$
\mathrm{M}_j = \mathrm{W}_j\,\mathrm{B}_j^{-1}\quad(\text{optionally } \mathrm{M}_j = \mathrm{W}_{mesh}^{-1}\mathrm{W}_j\mathrm{B}_j^{-1}\text{ to stay in mesh space, as glTF specifies}).
$$

`Renderer3D::create_skinned_mesh_node(scene, mesh, material, joints : Array[NodeId], inverse_bind : Array[Mat4], ...)` takes exactly this data: the joint nodes (in the order used by the vertex `JOINTS_0` indices) and one inverse bind matrix per joint. The renderer re-evaluates $\mathrm{W}_j\mathrm{B}_j^{-1}$ each frame from the scene graph and uploads the palette to the GPU.

---

## 22.7 Linear Blend Skinning (LBS)

Most vertices near joints are influenced by more than one bone. Each vertex stores up to four joint indices $j_i$ and weights $w_i$ with $\sum w_i=1$ (`skin_joints` and `skin_weights` in `MeshData`). **Linear blend skinning** (a.k.a. skeletal subspace deformation, SSD) blends the *positions* each bone would give:

$$
\boxed{\;\mathbf{v}'=\sum_{i=1}^{4} w_i\,\mathrm{M}_{j_i}\,\mathbf{v}=\sum_{i=1}^{4} w_i\,\mathrm{W}_{j_i}\mathrm{B}_{j_i}^{-1}\,\mathbf{v}\;}
$$

Because matrix–vector multiplication is linear in the matrix, this equals a *single* transformation by the **blended matrix** $\bar{\mathrm{M}}=\sum_i w_i\mathrm{M}_{j_i}$: one matrix blend per vertex (cheap, 4 matrix loads).

### Normals and tangents

Normals use the inverse transpose of the *linear* part of the deformation:

$$
\mathbf{n}'=\operatorname{normalize}\Big(\big(\bar{\mathrm{M}}_{3\times3}\big)^{-T}\mathbf{n}\Big)\approx\operatorname{normalize}\Big(\sum_i w_i\,\mathrm{M}_{j_i,3\times3}\,\mathbf{n}\Big).
$$

The approximation (skip the inverse transpose, blend the matrices' rotation parts and normalize) is exact when the bones are rigid (rotation + translation, uniform scale) and is what real-time engines use. Tangents transform with the plain matrix; $\sigma$ in `tangent.w` is unchanged (Chapter 19).

### Worked numeric example

Elbow with two bones. Joint 0 (upper arm) is fixed ($\mathrm{M}_0=\mathrm{I}$). Joint 1 (forearm) rotates $90^\circ$ about the $z$-axis around the elbow at the origin: $\mathrm{M}_1=\mathrm{R}_z(90^\circ)$. A vertex $\mathbf{v}=(1,0,0)$ on the skin at the elbow with weights $w_0=w_1=0.5$:

$$
\mathbf{v}'=0.5\,(1,0,0)+0.5\,\mathrm{R}_z(90^\circ)(1,0,0)=0.5(1,0,0)+0.5(0,1,0)=(0.5,\,0.5,\,0).
$$

Its distance from the elbow is $\lVert\mathbf{v}'\rVert=\sqrt{0.5}\approx0.707$: the vertex was pulled **inward**, 29% closer, while a rigid rotation would have kept it at radius 1. This is the volume loss analysed next.

### Skinning in code

The CPU reference is only a few lines, and mirrors what the GPU does:

```moonbit
fn skin_vertex(
  v : @tmath.Vec3,
  joints : Array[Int], weights : Array[Float],
  palette : Array[@tmath.Mat4],   // palette[j] = W_j * inverse_bind[j]
) -> @tmath.Vec3 {
  let mut acc = @tmath.Vec3::zero()
  for k = 0; k < joints.length(); k = k + 1 {
    acc = acc + palette[joints[k]].transform_point3(v).scale(weights[k])
  }
  acc
}
```

(`Mat4::transform_point3` follows the same naming as `Affine3::transform_point3`; verify exact names in `math/pkg.generated.mbti`.)

---

## 22.8 LBS Artifacts and Dual Quaternion Skinning

### 22.8.1 Candy-wrapper and volume collapse

Consider a twist: bone 1 rotates by angle $\varphi$ about the *bone axis* ($x$) relative to bone 0. A vertex on a ring of radius $r$ around the axis, with weights $(1-\lambda,\lambda)$, becomes

$$
\mathbf{v}'=(1-\lambda)\,\mathbf{v}+\lambda\,\mathrm{R}_x(\varphi)\mathbf{v}.
$$

The distance from the axis is

$$
\lVert\mathbf{v}'_{\perp}\rVert = r\,\sqrt{(1-\lambda)^2+\lambda^2+2\lambda(1-\lambda)\cos\varphi}
$$

which is $<r$ whenever $\varphi\neq0$ and $0<\lambda<1$. In the worst case $\lambda=\tfrac12,\ \varphi=\pi$ it is **zero**: the whole ring collapses to a point on the axis — the **candy-wrapper** artifact of twisted wrists/forearms. In general the middle section of the limb shrinks by the factor

$$
\rho(\varphi)=\sqrt{\tfrac12+\tfrac12\cos\varphi}=\lvert\cos(\varphi/2)\rvert\quad(\lambda=\tfrac12).
$$

The elbow example's $0.707$ matches $\cos(45^\circ)$ for $\varphi=90^\circ$. Remedies: extra **twist joints** distributed along the limb, corrective blend shapes (pose-space deformation), or **dual quaternion skinning**.

### 22.8.2 Dual quaternion skinning (Kavan et al., 2007)

A rigid transform (rotation $\mathbf{r}$, translation $\mathbf{t}$) can be written as a **dual quaternion** $\hat{\mathbf{q}}=\mathbf{q}_r+\varepsilon\,\mathbf{q}_d$ with $\varepsilon^2=0$:

$$
\mathbf{q}_r=\mathbf{r},\qquad \mathbf{q}_d=\tfrac12\,(0,\mathbf{t})\;\mathbf{r}.
$$

Dual quaternions with $\lVert\mathbf{q}_r\rVert=1$ and $\mathbf{q}_r\cdot\mathbf{q}_d=0$ form the group of rigid transforms, and *their* normalized linear blend stays (approximately) on that group — blending always yields a **rigid** transform. **DQS** computes

$$
\hat{\mathbf{q}}=\frac{\sum_i w_i\,\sigma_i\,\hat{\mathbf{q}}_{j_i}}{\left\lVert\sum_i w_i\,\sigma_i\,\mathbf{q}_{r,j_i}\right\rVert},\qquad \sigma_i=\operatorname{sign}(\mathbf{q}_{r,j_i}\cdot\mathbf{q}_{r,j_1})
$$

(the sign choice is the hemisphere check of §22.3.2, applied to the real part), then extracts $\mathbf{r}=\mathbf{q}_r$ and $\mathbf{t}=2\,\mathbf{q}_d\,\mathbf{q}_r^{*}$ and applies $\mathbf{v}'=\mathbf{r}\,\mathbf{v}\,\mathbf{r}^{*}+\mathbf{t}$. In the twist example above DQS preserves the ring radius exactly. The price: ~2× the ALU of LBS, it cannot represent non-rigid scale/shear (glTF skins permit scale; DQS needs it factored out), and extreme bends show a **bulge** at joints ("joint-bulging"). Many engines blend LBS and DQS per-vertex. `tycho_3d` currently ships LBS (matrix palette) as the GPU path; DQS would require a custom shader (`examples/3d/custom-shader`).

| Property | LBS | DQS |
|---|---|---|
| Per-vertex cost | 4 mat4×vec3 | 4 dual-quats + normalize |
| Twist (candy wrapper) | collapses | preserved |
| Scale/shear | yes | no (rigid only) |
| Bend bulge | no | yes (mild) |
| glTF-native | yes | must convert |

---

## 22.9 GPU Skinning

Skinning is embarrassingly parallel per vertex, so it is done in the vertex shader. Per mesh we upload the **joint palette** $\mathrm{M}_j$ (one `mat4` per joint, 64 B each) to a UBO (small skeletons, ≤ 256 joints × 64 B = 16 KB) or an SSBO (large/unbounded). Vertex attributes carry four `uint` (or packed `uvec4`/`u8x4`) joint indices and four weights.

```glsl
#version 450
layout(location = 0) in vec3  aPos;
layout(location = 1) in vec3  aNormal;
layout(location = 2) in vec2  aUV;
layout(location = 4) in uvec4 aJoints;   // JOINTS_0
layout(location = 5) in vec4  aWeights;  // WEIGHTS_0, sum = 1

layout(std430, binding = 0) readonly buffer Palette { mat4 jointMatrix[]; };
layout(push_constant) uniform PC { mat4 viewProj; mat4 model; } pc;

layout(location = 0) out vec3 vN;
layout(location = 1) out vec2 vUV;

void main() {
    mat4 skin =
        aWeights.x * jointMatrix[aJoints.x] +
        aWeights.y * jointMatrix[aJoints.y] +
        aWeights.z * jointMatrix[aJoints.z] +
        aWeights.w * jointMatrix[aJoints.w];

    vec4 pos = skin * vec4(aPos, 1.0);
    vN  = normalize(mat3(skin) * aNormal);       // rigid-bone approximation
    vUV = aUV;
    gl_Position = pc.viewProj * pc.model * pos;
}
```

Considerations:

- **Weight sum.** Renormalize $\sum w_i = 1$ at import; otherwise vertices drift toward the origin.
- **Bandwidth.** 4 joints × 1 byte + 4 weights × 1 byte (UNORM) = 8 bytes/vertex, a typical packed layout (`mesh_skinned_vertex_floats` in `tycho_3d` builds Tycho's own interleaved skinned vertex layout from a `MeshData`).
- **Shadow/depth passes** need the same skinned positions: re-run the skinning (cheap), or *stream out* skinned vertices once per frame with a compute shader and reuse (Chapter 21 GPU-driven techniques).
- **Culling.** Bounds must cover the animated pose; use a conservative per-clip bounding box.
- `GpuMesh::skinned()` tells you whether an uploaded mesh took the skinned path; `create_lod_spec` rejects skinned meshes (skinned LOD is unsupported).

```moonbit
// Create a skinned node; `joints` are scene nodes, `ibm` holds one inverse bind Mat4 per joint.
let body = renderer.create_skinned_mesh_node(scene, mesh_handle, material, joints, ibm)
// Animation updates joint node local transforms; the renderer uploads the new palette.
mixer.update(scene, dt)
```

See `examples/3d/skinning` for a bone-chain demo and `examples/3d/gltf-animation` for glTF-driven skeletal clips.

---

## 22.10 Morph Targets (Blend Shapes)

Facial expressions and corrective shapes are best modelled as *vertex deltas*, not bones. A mesh has a base shape $\mathbf{v}_0$ and $K$ **targets**; each stores the delta $\Delta_k=\mathbf{v}_k-\mathbf{v}_0$. Given **weights** $w_k$ (animatable, typically in $[0,1]$ but may extrapolate):

$$
\boxed{\;\mathbf{v}=\mathbf{v}_0+\sum_{k=1}^{K}w_k\,\Delta_k\;}
$$

This is *affine* in $w$: $w_k=0$ everywhere is the base mesh, $w_k=1$ alone gives target $k$ exactly. Normals (and tangents) morph the same way, then renormalize:

$$
\mathbf{n}=\operatorname{normalize}\Big(\mathbf{n}_0+\sum_k w_k\,\Delta\mathbf{n}_k\Big).
$$

### Sparse deltas

A "blink" target moves only vertices around the eyes — maybe 2 % of the mesh. Storing the full $3N$ floats per target is wasteful and processing zeros costs bandwidth. glTF defines **sparse accessors**: a list of affected vertex indices and their deltas. On the GPU, either (a) *expand to dense* once and keep a few active targets per draw (typically cap at 4–8 active targets sorted by $|w_k|$), or (b) run a compute pass that scatters $w_k\Delta_k$ only to the sparse indices, producing a dense morphed vertex buffer used by the draw.

### Combining with skinning

Morphing is applied **before** skinning, in bind-pose model space; skinning then deforms the morphed shape:

$$
\mathbf{v}'=\sum_i w_i^{skin}\,\mathrm{M}_{j_i}\Big(\mathbf{v}_0+\sum_k w_k\Delta_k\Big).
$$

### In Tycho

`MeshData` carries `morph_targets` (position deltas, plus normal deltas where present). `mesh_morph_vertex_floats(mesh)` packs them for upload, and the renderer exposes

```moonbit
let face = renderer.create_morph_mesh_node(scene, mesh_handle, material, [0.0, 0.0])
// animate:
renderer.set_morph_weights(face, [0.5 + 0.5 * @tmath.sin(t), 0.0])   // raises on a mismatched weights length / non-morph node
```

(`create_morph_node` is the `MaterialDesc` convenience variant.) `GpuMesh::morph()` returns the target count of an uploaded mesh. See `examples/3d/morph`. glTF's `weights` animation channel fits the same interface: sample a weight track per frame and pass the array to `set_morph_weights`.

::: tip
Authoring corrective shapes driven by joint angles ("pose-space deformation": $w_k=f(\text{elbow angle})$) fixes LBS elbow collapse cheaply: the same morph machinery, one extra scalar function.
:::

---

## 22.11 Root Motion

A walk cycle moves the character's *feet* backward relative to the hips while the body should travel forward. Two designs:

- **In-place animation** + script-driven velocity: the controller decides $v$, the animation is merely decorative → foot sliding unless speed matches the clip's stride.
- **Root motion**: extract the *root joint's* translation/yaw delta per frame from the clip and apply it to the character's world transform; the root joint is then reset to the origin in the pose.

With clip time advancing by $\Delta t$ from $t_a$ to $t_b$ the extracted motion is the difference of root transforms $\Delta\mathrm{T}=\mathrm{T}_{root}(t_a)^{-1}\mathrm{T}_{root}(t_b)$, handling loop wraparound as $\Delta\mathrm{T}=\mathrm{T}(D)\ \text{‑then‑}\ \mathrm{T}(0)^{-1}\mathrm{T}(t_b)$. In `tycho_3d` you implement this by sampling the root channel `TransformTrack::sample_with` at two times and writing the controller node's `set_position`; the mixer itself writes the root joint's local transform like any other.

---

## 22.12 Inverse Kinematics Primer

**Forward kinematics (FK)** computes end-effector position from joint angles. **Inverse kinematics (IK)** solves for the joint angles that put the end effector at a target — used for foot planting on terrain, hands on a ladder, look-at heads.

### 22.12.1 Analytic two-bone IK (law of cosines)

Shoulder $\mathbf{A}$, elbow $\mathbf{B}$, wrist $\mathbf{C}$, bone lengths $l_1=\lVert\mathbf{B}-\mathbf{A}\rVert$, $l_2=\lVert\mathbf{C}-\mathbf{B}\rVert$, target $\mathbf{T}$ at distance $d=\lVert\mathbf{T}-\mathbf{A}\rVert$. Reachability requires $\lvert l_1-l_2\rvert\le d\le l_1+l_2$; clamp $d$ into this range otherwise (arm fully extended or folded).

```
         B (elbow)
        /\
   l1  /  \  l2
      /    \
     A------>C = T,   d = |AT|
```

The triangle $ABC$ has sides $l_1,l_2,d$. By the **law of cosines**, the interior angle at the shoulder (between $\mathbf{AB}$ and $\mathbf{AT}$) and at the elbow are

$$
\cos\alpha=\frac{l_1^2+d^2-l_2^2}{2\,l_1\,d},\qquad
\cos\beta=\frac{l_1^2+l_2^2-d^2}{2\,l_1\,l_2}.
$$

The elbow's *bend* angle (the flexion from a straight arm) is $\pi-\beta$. Algorithm: (1) rotate the whole limb so that $\mathbf{A}\to\mathbf{C}$ points at the target, (2) rotate the shoulder by $\alpha$ about the **pole axis** $\mathbf{n}=\operatorname{normalize}\big((\mathbf{T}-\mathbf{A})\times\mathbf{p}\big)$ where $\mathbf{p}$ is a *pole vector* (knee/elbow hint) which resolves the otherwise free swivel angle around $\mathbf{AT}$, (3) set the elbow to the bend angle.

Worked: $l_1=l_2=1$, target at distance $d=1$: $\cos\alpha=\frac{1+1-1}{2}=0.5\Rightarrow\alpha=60^\circ$; $\cos\beta=\frac{1+1-1}{2}=0.5\Rightarrow\beta=60^\circ$, the bend is $120^\circ$ (equilateral triangle).

### 22.12.2 Iterative solvers

For long chains analytic solutions are unavailable:

- **CCD** (Cyclic Coordinate Descent): iterate from the tip joint toward the root; at each joint rotate so that (joint→effector) aligns with (joint→target). Fast, simple, may produce unnatural twists; no closed-form joint limits (clamp after each step).
- **FABRIK** (Forward And Backward Reaching IK): work on *positions*. Backward pass: set the effector to the target, then pull each previous joint to distance $l_i$ along the line to its successor. Forward pass: fix the root back at its anchor and repeat in the other direction. Converges in a handful of iterations, gives natural-looking curves, and conversion to rotations is a final step.
- **Jacobian methods**: $\Delta\boldsymbol{\theta}=\mathrm{J}^{+}\Delta\mathbf{x}$ with damped least squares $\mathrm{J}^{T}(\mathrm{J}\mathrm{J}^{T}+\lambda^2\mathrm{I})^{-1}$ — general but heavier.

IK runs **after** the animation mixer and before the scene `update()` composes world matrices — it just modifies local rotations of the chain before skinning palettes are built. Tycho does not ship an IK solver; the two-bone formula above is easily implemented on top of `Transform` and `Scene` APIs.

---

## 22.13 Physics-Lite: Damped Springs

Many "juicy" secondary motions (tails, antennae, camera follow, UI) are not authored but simulated with a **damped harmonic oscillator**. For a displacement $x$ from rest with unit mass:

$$
\ddot x=-k\,x-c\,\dot x,\qquad \omega_0=\sqrt k,\quad \zeta=\frac{c}{2\sqrt k}.
$$

The regimes: underdamped $\zeta<1$ (oscillates, decays as $e^{-\zeta\omega_0 t}$), **critically damped** $\zeta=1$ (fastest return without overshoot) and overdamped $\zeta>1$.

### Critically damped closed form

For $\zeta=1$ the characteristic equation has a double root $-\omega_0$, so $x(t)=(A+Bt)e^{-\omega_0 t}$. Matching $x(0)=x_0$ and $\dot x(0)=v_0$ gives $A=x_0$, $B=v_0+\omega_0x_0$:

$$
\boxed{\;x(t)=\big(x_0+(v_0+\omega_0 x_0)\,t\big)\,e^{-\omega_0 t},\qquad
\dot x(t)=\big(v_0-\omega_0(v_0+\omega_0x_0)\,t\big)\,e^{-\omega_0 t}\;}
$$

This is **unconditionally stable** for any $\Delta t$ — you advance $(x_0,v_0)\to(x(\Delta t),\dot x(\Delta t))$ exactly, which is why it is the go-to for camera smoothing ("SmoothDamp"). With a *moving target* $g$ track $x-g$.

```moonbit
fn crit_damp(x : Float, v : Float, target : Float, omega : Float, dt : Float) -> (Float, Float) {
  let e = @tmath.exp(-omega * dt)
  let d = x - target
  let tmp = (v + omega * d) * dt
  ((target + (d + tmp) * e), (v - omega * tmp) * e)
}
```

(`@tmath.exp` is assumed to exist alongside `sin`/`cos`; otherwise use the `Float::exp` method of the language.)

### The Frog-Ferry tower

`examples/general/frog-ferry` stacks frogs on the boat into a wobbling totem (`FrogStack` in `game.mbt`). Each node $i$ keeps a lean `lean_x/lean_z` and velocity `vel_x/vel_z` and is integrated as a *coupled, damped spring*:

$$
a_i=-k_i\,(\ell_i-c_i)-d_i\,\dot\ell_i+f_i,
\qquad k_i=\max(9.5,\,22-1.15\,i),\quad d_i=\max(2.1,\,4.4-0.16\,i)
$$

where $c_i=0.32\,\ell_{i-1}-0.055\,s_i\,\dot\ell_{i-1}$ couples each frog to the one below it and $f_i$ combines the turn/surge force with an idle sway. Upper frogs get *softer* (smaller $k$) and *less damped* springs, so the tower whips like a whip-chain. The numbers: with $k=22,\ d=4.4$ we have $\omega_0=\sqrt{22}=4.69$ rad/s, $\zeta=4.4/(2\cdot4.69)=0.47$ (underdamped, ~13 % overshoot); at the top of a tall tower $k=9.5,\ d=2.1$ gives $\zeta=0.34$. The integration used there is **semi-implicit Euler** with a clamped step (`vel += accel*dt; lean += vel*dt`, then `clamp` to ±0.45), our next topic.

---

## 22.14 Integration and the Fixed Timestep

### 22.14.1 Explicit vs semi-implicit Euler

For $\dot x=v,\ \dot v=a(x,v)$:

- **Explicit Euler:** $x_{n+1}=x_n+v_n\Delta t,\ v_{n+1}=v_n+a_n\Delta t$. For an undamped oscillator the energy grows by a factor $(1+\omega^2\Delta t^2)$ per step: it spirals outward — unconditionally unstable.
- **Semi-implicit (symplectic) Euler:** $v_{n+1}=v_n+a_n\Delta t$, then $x_{n+1}=x_n+v_{n+1}\Delta t$. The update matrix has determinant 1 (area-preserving), so energy stays *bounded*: stable provided $\omega\Delta t<2$. This is what the frog tower uses.
- **Velocity Verlet / Störmer–Verlet:** $x_{n+1}=x_n+v_n\Delta t+\tfrac12a_n\Delta t^2,\ v_{n+1}=v_n+\tfrac12(a_n+a_{n+1})\Delta t$; second-order accurate, symplectic, the choice for constraints (position-based dynamics uses the position-only form $x_{n+1}=2x_n-x_{n-1}+a\Delta t^2$).

| Integrator | Order | Stable for $\omega\Delta t<$ | Energy |
|---|---|---|---|
| Explicit Euler | 1 | never (undamped) | grows |
| Semi-implicit Euler | 1 | 2 | bounded |
| Velocity Verlet | 2 | 2 | bounded |
| RK4 | 4 | ~2.8 | slow decay |

*Frog stack stability check:* $k=22\Rightarrow\omega=4.7$; at 60 FPS $\omega\Delta t=0.078\ll2$, stable. Even at 5 FPS ($\Delta t=0.2$) $\omega\Delta t=0.94<2$, but accuracy suffers — hence the `clamped_dt`.

### 22.14.2 Fixed timestep ("Fix Your Timestep")

Variable $\Delta t$ makes simulations non-deterministic and unstable. Gaffer on Games' approach: advance physics in **fixed** steps $h$ using an accumulator, then *interpolate* the render state:

```moonbit
let h : Float = 1.0 / 60.0
let mut acc : Float = 0.0
// per frame:
acc = acc + clock.tick(now)          // clamped to avoid the spiral of death
while acc >= h {
  prev_state = state
  state = integrate(state, h)
  acc = acc - h
}
let alpha = acc / h                  // leftover fraction
render_state = prev_state.lerp(state, alpha)
```

The leftover $\alpha=\text{acc}/h$ blends the previous and current states so rendering is smooth at any display rate. Clamp the accumulated time (`Clock::new(max_delta=…)`) or you enter the *spiral of death*: simulation takes longer than real time, each frame needs more steps, falling further behind. Skeletal animation sampling itself is *evaluation* $\mathbf{q}(t)$, not integration, so it can use variable $\Delta t$ directly (`AnimationMixer::update(scene, dt)`); only simulated motion needs a fixed $h$.

---

## 22.15 Putting It Together in Tycho

| Task | API | Example |
|---|---|---|
| Hand-built keyframes | `Vec3Track`, `QuatTrack`, `TransformTrack`, `AnimationClip`, `AnimationChannel` | `examples/3d/animation` |
| Single-clip playback | `AnimationPlayer::{play, pause, seek, set_looping, update}` | `examples/3d/animation` |
| Blending / crossfade | `AnimationMixer::{add, cross_fade, update}`, `AnimationAction::{set_weight, fade_in, fade_out, set_loop}` | `examples/3d/gltf-animation` |
| Skeletal skinning | `Renderer3D::create_skinned_mesh_node` / `create_skinned_node` | `examples/3d/skinning` |
| Blend shapes | `create_morph_mesh_node`, `set_morph_weights` | `examples/3d/morph` |
| glTF import | `@tgeo.parse_glb` → `@t3d.load_gltf_animations(gltf, node_map)` | `examples/3d/gltf-animation`, `examples/3d/gltf` |
| Time | `Clock::{tick, delta, elapsed}` | all |

Typical per-frame order: **time** → mixer/player update → (IK, procedural springs) → `scene.update()` → renderer uploads joint palette / morph weights → draw.

---

## 22.16 Summary

- Tracks sample keyframes with `Step`, `Linear` or (in glTF) **cubic Hermite** splines, $\mathbf{p}(\alpha)$ built from $\mathbf{p}_0,\mathbf{p}_1$ and in/out tangents; Tycho's loader currently evaluates cubic-spline channels linearly from the key values.
- Rotations use **slerp** with a hemisphere check ($\mathbf{q}_0\!\cdot\!\mathbf{q}_1<0\Rightarrow$ negate).
- `AnimationMixer` blends actions with **normalized** weights (weighted sums for translation/scale, incremental slerp for rotation) and fades with `cross_fade`; additive layers add differences from a reference pose.
- Skinning: $\mathbf{v}'=\sum w_i\,\mathrm{W}_{j_i}\mathrm{B}_{j_i}^{-1}\mathbf{v}$. LBS collapses volume (candy wrapper: radius scales by $\lvert\cos(\varphi/2)\rvert$); dual quaternions blend rigid transforms and preserve volume in twists.
- Morph targets: $\mathbf{v}=\mathbf{v}_0+\sum w_k\Delta_k$, applied before skinning, with sparse deltas for memory.
- Two-bone IK is a law-of-cosines problem; CCD/FABRIK handle long chains.
- Critically damped springs have an exact stable solution; the frog tower uses semi-implicit Euler with clamped steps; simulations should use a **fixed timestep** with render interpolation.

---

## 22.17 Exercises

1. **Hermite.** Derive the cubic Hermite basis functions $h_{00},h_{10},h_{01},h_{11}$ from the four conditions in §22.2.3. Verify that $h_{00}+h_{01}=1$ for all $\alpha$ and that the curve reproduces a straight line when $\mathbf{m}_0=\mathbf{m}_1=(\mathbf{p}_1-\mathbf{p}_0)/\Delta$.
2. **Slerp weights.** For $\mathbf{q}_0=(0,0,0,1)$ and $\mathbf{q}_1=(0,\sin45^\circ,0,\cos45^\circ)$ compute $\theta$ and the slerp at $\alpha=\tfrac13$. Compare with nlerp: what is the angular speed ratio at $\alpha=0$?
3. **Hemisphere.** Show that $\mathbf{q}_1=(0,0,0,-1)$ and identity represent the same rotation, and what unchecked slerp would do. Implement the hemisphere check in a `QuatTrack` builder that "fixes" an input value array.
4. **Blending.** Three actions with weights $(0.5,0.3,0.4)$ drive a node's translation $(1,0,0),(0,2,0),(0,0,3)$. Compute the normalized blended translation and compare with a non-normalized sum.
5. **Skinning numeric.** A vertex $\mathbf{v}=(0.5,0,0)$ is influenced by joint A ($w=0.7$, $\mathrm{M}=\mathrm{I}$) and joint B ($w=0.3$, $\mathrm{M}=\mathrm{R}_z(60^\circ)$ about the origin plus translation $(0,0.1,0)$). Compute $\mathbf{v}'$ and the length change.
6. **Candy wrapper.** Derive $\rho(\varphi)=\lvert\cos(\varphi/2)\rvert$ for $\lambda=\tfrac12$ and compute the ring radius for $\varphi=120^\circ$. At what $\lambda$ and $\varphi$ is the collapse worst?
7. **Two-bone IK.** For $l_1=2$, $l_2=1.5$ and a target at distance 2.5, compute the shoulder and elbow angles. What happens at $d=3.6$ and at $d=0.4$?
8. **Spring.** For $k=22$, $c=4.4$ compute $\omega_0,\zeta$ and the overshoot of the step response $\exp(-\pi\zeta/\sqrt{1-\zeta^2})$. Then simulate 1 s with semi-implicit Euler at $\Delta t=1/60$ and $\Delta t=0.1$ and plot both against the analytic solution.
