# Skyline Velocity Production Plan

## Vision

Skyline Velocity is an original third-person action-platformer about momentum, route mastery, expressive characters, and large-scale mechanical spectacle. The long-term target is a contemporary AAA production with authored characters and environments, cinematic stages, advanced physics, spatial audio, and polished interfaces. The current browser project is a vertical slice and does not meet that target.

## Phase 1 — Authored asset pipeline

- Generate original meshes, UVs, textures, materials, skeletons, and animation clips from project-owned Blender Python tools.
- Replace primitive silhouettes with sculpted topology, layered fur and quills, articulated hands and faces, clothing simulation, and mechanical hard-surface assemblies.
- Validate every asset for topology, scale, rig integrity, material response, and animation quality before integration.
- Keep all source assets and generation scripts in the repository; do not use downloaded models, stock textures, or third-party music.

## Phase 2 — Movement and physics

- Use fixed-step simulation and swept collision queries to prevent tunneling at maximum velocity.
- Preserve momentum through slopes, landings, rolls, rails, wall runs, loops, homing attacks, and aerial tricks.
- Align characters to surface normals with stable ground adhesion and controlled landing recovery.
- Add wall running, inverted traversal, rail switching, aerial control, and collision-safe camera behavior.
- Benchmark movement at low and high frame rates and test curved surfaces, landing transitions, and extreme-speed inputs.

## Phase 3 — Authored stages and cinematics

- Build interconnected metropolitan, jungle, pyramid, industrial, volcanic, futuristic, floating-mechanical, and orbital stages.
- Add handcrafted landmarks, alternate routes, collapsing structures, animated traffic, destructible furniture, vegetation, distant cityscapes, and background activity.
- Produce downhill boarding sequences, military-vehicle chases, skyscraper descents, industrial rail networks, rival races, orbital platforming, and multi-phase mechanical boss encounters.
- Review every cinematic set piece through rendered inspection and playtesting.

## Phase 4 — Rendering, audio, and interface

- Integrate physically based materials, detailed normal and parallax maps, global illumination, volumetric lighting, atmospheric scattering, reflections, soft shadows, bloom, anti-aliasing, and cinematic color grading.
- Build velocity-responsive aerodynamic trails, directional particles, grinding sparks, environmental distortion, controlled motion blur, and readable speed presentation.
- Add predictive camera tracking, spline transitions, obstacle avoidance, adaptive framing, and cinematic camera paths.
- Create spatial audio, surface-dependent footsteps, environmental reverberation, mechanical impacts, explosions, and adaptive original rock and electronic music.
- Deliver premium stage introductions, animated typography, character portraits, score counters, mission results, and ranking animations.

## Phase 5 — Validation and production readiness

- Continuously render, visually inspect, profile, benchmark, and playtest the actual game.
- Target native 4K at 60 FPS with scalable graphics settings and documented performance budgets.
- Verify controls, camera readability, collision stability, audio mix, accessibility options, save data, and stage completion.
- Do not claim AAA production quality until the authored asset, content, rendering, audio, cinematics, and validation entry criteria are satisfied.

## Current scope

The current repository contains a playable Neon Downhill browser vertical slice. Subsequent changes are incremental foundation upgrades, not a completed AAA game.
