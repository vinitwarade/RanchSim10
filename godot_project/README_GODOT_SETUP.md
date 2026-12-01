# Ranch Life Simulator — Godot 4.x Stage 1 Setup Guide

## Included in Stage 1
- `project.godot`: Input Map (`WASD`, `Shift`, `Space`, `E`, `V`), Mobile renderer, ETC2/ASTC texture compression.
- `scenes/main_ranch.tscn`: Open countryside world, procedural sky, sun lighting with shadows, fog, starter ranch, and player spawn.
- `scenes/player.tscn` & `scripts/player.gd`: Male rancher `CharacterBody3D` with procedural articulated limbs, walking/running/jumping animations, stamina, 3rd-person `SpringArm3D` camera, and optional 1st-person camera (`V`).
- `scripts/ranch_world.gd`: Procedural countryside terrain, pond, Farmhouse, Red Barn, Horse Stable, Corral Fences, Old Pickup Truck, Starter Horse ("Chestnut"), and surrounding trees.
- `scripts/hud_controls.gd`: Auto-detects PC vs Android mobile; displays keyboard hints on PC and virtual joystick + RUN/JUMP/USE buttons on touchscreen devices.

## How to Run in Godot 4.3+
1. Open Godot 4.3 (or 4.4) Project Manager and click **Import**.
2. Select `godot_project/project.godot` and click **Import & Edit**.
3. Press **F5** (Play Project) to test on PC.

## Exporting for Windows & Android
- **Windows PC**: `Project -> Export -> Add -> Windows Desktop`, install export templates if prompted, and export `.exe`.
- **Android**: Install Android SDK + JDK 17, configure paths in `Editor -> Editor Settings -> Export -> Android`, then `Project -> Export -> Add -> Android` and enable `Touchscreen` permissions as needed.
