import type { MissionRecord, WorldRegionId } from './types';

export interface RegionInfo {
  id: WorldRegionId;
  label: string;
  x: number;
  z: number;
  discoverRadius: number;
  description: string;
}

export const WORLD_REGIONS: RegionInfo[] = [
  {
    id: 'ranch',
    label: "Grandpa's Ranch",
    x: 0,
    z: 0,
    discoverRadius: 34,
    description: 'Your inherited homestead with Farmhouse, Barn, Stable, and crop fields.',
  },
  {
    id: 'pond',
    label: 'Springwater Pond',
    x: 26,
    z: 16,
    discoverRadius: 18,
    description: 'Clear springwater oasis beside the southern pasture.',
  },
  {
    id: 'river_bridge',
    label: 'River Crossing Bridge',
    x: 2,
    z: 62,
    discoverRadius: 16,
    description: 'Oak timber bridge spanning the turquoise countryside river.',
  },
  {
    id: 'willowbrook',
    label: 'Willowbrook Village',
    x: 2,
    z: 96,
    discoverRadius: 24,
    description: 'Countryside village market square with cottages, stalls, and Mayor Evelyn.',
  },
  {
    id: 'windmill',
    label: 'Old Windmill Hill',
    x: -56,
    z: -86,
    discoverRadius: 18,
    description: 'Breezy stone grain windmill overlooking the northern lavender meadows.',
  },
  {
    id: 'pinecrest',
    label: 'Pinecrest Lookout',
    x: 88,
    z: -34,
    discoverRadius: 18,
    description: 'Timber mill & forest ranger overlook along the eastern pine ridge.',
  },
];

export function detectRegionAt(x: number, z: number): RegionInfo {
  for (const r of WORLD_REGIONS) {
    if (Math.hypot(x - r.x, z - r.z) <= r.discoverRadius) {
      return r;
    }
  }
  if (z > 55) return WORLD_REGIONS[2];
  return WORLD_REGIONS[0];
}

export function createInitialMissions(): MissionRecord[] {
  return [
    {
      id: 'm_chores',
      title: 'Morning Ranch Chores',
      giver: "Grandpa's Ledger",
      description: 'Collect 2 farm produce items (milk, eggs, or wool) & water 2 crop plots.',
      progress: 0,
      target: 4,
      rewardMoney: 150,
      rewardGrass: 4,
      completed: false,
      claimed: false,
    },
    {
      id: 'm_village',
      title: 'Ride to Willowbrook Market',
      giver: 'Mayor Evelyn',
      description: 'Cross the Timber River Bridge south to discover Willowbrook Village.',
      progress: 0,
      target: 1,
      rewardMoney: 190,
      completed: false,
      claimed: false,
    },
    {
      id: 'm_sales',
      title: 'Countryside Harvest Delivery',
      giver: 'Village Storekeeper',
      description: 'Sell $160 worth of crops, milk, eggs, or wool at the Ranch or Village Market.',
      progress: 0,
      target: 160,
      rewardMoney: 240,
      completed: false,
      claimed: false,
    },
    {
      id: 'm_build',
      title: 'Homestead Builder',
      giver: 'Carpenter Ben',
      description: 'Upgrade any core building or construct a new ranch structure.',
      progress: 0,
      target: 1,
      rewardMoney: 280,
      completed: false,
      claimed: false,
    },
    {
      id: 'm_explore',
      title: 'Valley Explorer',
      giver: 'Ranger Lucas',
      description: 'Discover both Old Windmill Hill (NW) and Pinecrest Lookout (NE).',
      progress: 0,
      target: 2,
      rewardMoney: 340,
      completed: false,
      claimed: false,
    },
    {
      id: 'm_tycoon',
      title: 'Prosperous Ranch',
      giver: 'County Fair Committee',
      description: 'Care for at least 12 livestock animals on your ranch.',
      progress: 10,
      target: 12,
      rewardMoney: 480,
      completed: false,
      claimed: false,
    },
  ];
}
