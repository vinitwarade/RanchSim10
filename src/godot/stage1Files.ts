import projectGodot from '../../godot_project/project.godot?raw';
import playerGd from '../../godot_project/scripts/player.gd?raw';
import horseGd from '../../godot_project/scripts/horse.gd?raw';
import vehicleGd from '../../godot_project/scripts/vehicle_controller.gd?raw';
import livestockFarmingGd from '../../godot_project/scripts/livestock_and_farming.gd?raw';
import ranchConstructionGd from '../../godot_project/scripts/ranch_construction.gd?raw';
import missionsWorldGd from '../../godot_project/scripts/missions_and_world.gd?raw';
import farmhouseWifeGd from '../../godot_project/scripts/farmhouse_interior_wife.gd?raw';
import ranchWorldGd from '../../godot_project/scripts/ranch_world.gd?raw';
import hudControlsGd from '../../godot_project/scripts/hud_controls.gd?raw';
import playerTscn from '../../godot_project/scenes/player.tscn?raw';
import horseTscn from '../../godot_project/scenes/horse.tscn?raw';
import mainRanchTscn from '../../godot_project/scenes/main_ranch.tscn?raw';
import readmeSetup from '../../godot_project/README_GODOT_SETUP.md?raw';

export interface GodotProjectFile {
  path: string;
  filename: string;
  language: string;
  summary: string;
  content: string;
}

export const GODOT_STAGE1_FILES: GodotProjectFile[] = [
  {
    path: 'godot_project/scripts/farmhouse_interior_wife.gd',
    filename: 'farmhouse_interior_wife.gd',
    language: 'GDScript',
    summary: 'Enterable Farmhouse Interior, Hinged Door, Claire Wife Companion AI, Dialogue Memory, and ConfigFile Save/Load.',
    content: farmhouseWifeGd,
  },
  {
    path: 'godot_project/scripts/missions_and_world.gd',
    filename: 'missions_and_world.gd',
    language: 'GDScript',
    summary: 'Stage 7 Open-World Expansion (River Bridge, Willowbrook Village, Windmill, Pinecrest), Dynamic Weather, and Missions.',
    content: missionsWorldGd,
  },
  {
    path: 'godot_project/scripts/ranch_construction.gd',
    filename: 'ranch_construction.gd',
    language: 'GDScript',
    summary: 'Stage 6 Building Upgrades (Farmhouse, Barn, Stable), 6 New Structures, Auto-Irrigation, and Market Boom.',
    content: ranchConstructionGd,
  },
  {
    path: 'godot_project/scripts/vehicle_controller.gd',
    filename: 'vehicle_controller.gd',
    language: 'GDScript',
    summary: 'Stage 5 RanchVehicle controller: Pickup, Tractor, Combine Harvester, and Utility Trailer hitching.',
    content: vehicleGd,
  },
  {
    path: 'godot_project/scripts/livestock_and_farming.gd',
    filename: 'livestock_and_farming.gd',
    language: 'GDScript',
    summary: 'Stage 4 Animals (cow, buffalo, goat, sheep, pig, chicken, duck, dog), breeding, produce, and crop farming.',
    content: livestockFarmingGd,
  },
  {
    path: 'godot_project/scripts/horse.gd',
    filename: 'horse.gd',
    language: 'GDScript',
    summary: 'Stage 3 RanchHorse controller: mount/dismount, walk/gallop/jump animations, care, and follow AI.',
    content: horseGd,
  },
  {
    path: 'godot_project/scripts/player.gd',
    filename: 'player.gd',
    language: 'GDScript',
    summary: 'CharacterBody3D rancher movement, sprint stamina, jump, horse mounting, 3rd/1st camera.',
    content: playerGd,
  },
  {
    path: 'godot_project/scripts/ranch_world.gd',
    filename: 'ranch_world.gd',
    language: 'GDScript',
    summary: 'Stylized countryside terrain, clouds, pine forests, red barn, farmhouse, white fences, horse.',
    content: ranchWorldGd,
  },
  {
    path: 'godot_project/scenes/horse.tscn',
    filename: 'horse.tscn',
    language: 'Godot Scene',
    summary: 'Horse scene with SaddleSeat marker and articulated 4-leg, head, and tail pivots.',
    content: horseTscn,
  },
  {
    path: 'godot_project/scripts/hud_controls.gd',
    filename: 'hud_controls.gd',
    language: 'GDScript',
    summary: 'Auto-detects PC vs Android touchscreen and mounts virtual joystick + action buttons.',
    content: hudControlsGd,
  },
  {
    path: 'godot_project/scenes/main_ranch.tscn',
    filename: 'main_ranch.tscn',
    language: 'Godot Scene',
    summary: 'Root Stage 1 scene with WorldEnvironment sky, Sun DirectionalLight3D, RanchWorld, Player, and HUD.',
    content: mainRanchTscn,
  },
  {
    path: 'godot_project/scenes/player.tscn',
    filename: 'player.tscn',
    language: 'Godot Scene',
    summary: 'Player scene hierarchy with SpringArm3D, ThirdPersonCam, FirstPersonCam, and InteractArea.',
    content: playerTscn,
  },
  {
    path: 'godot_project/project.godot',
    filename: 'project.godot',
    language: 'INI',
    summary: 'Godot 4.3+ config with WASD/Shift/Space/E/V input bindings and Mobile/ETC2 settings.',
    content: projectGodot,
  },
  {
    path: 'godot_project/README_GODOT_SETUP.md',
    filename: 'README_GODOT_SETUP.md',
    language: 'Markdown',
    summary: 'Step-by-step instructions to open in Godot 4.x and export for Windows and Android.',
    content: readmeSetup,
  },
];
