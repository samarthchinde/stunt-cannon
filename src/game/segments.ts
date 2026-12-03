export type WorldObjectType =
  | 'trampoline'
  | 'mushroom'
  | 'balloon'
  | 'ring'
  | 'tnt'
  | 'bouncePad'
  | 'mud'
  | 'coin';

export interface SegmentObjectTemplate {
  type: WorldObjectType;
  dx: number; // px from segment start
  y: number;  // px above ground (0 = on ground)
}

export interface SegmentTemplate {
  id: string;
  name: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  width: number;
  objects: SegmentObjectTemplate[];
}

function coinArc(startX: number, baseH: number, peakH: number, count: number, stepX: number): SegmentObjectTemplate[] {
  const res: SegmentObjectTemplate[] = [];
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const h = baseH + Math.sin(t * Math.PI) * (peakH - baseH);
    res.push({ type: 'coin', dx: startX + i * stepX, y: Math.round(h) });
  }
  return res;
}

function coinLine(startX: number, y: number, count: number, stepX: number): SegmentObjectTemplate[] {
  const res: SegmentObjectTemplate[] = [];
  for (let i = 0; i < count; i++) {
    res.push({ type: 'coin', dx: startX + i * stepX, y });
  }
  return res;
}

export const SEGMENT_TEMPLATES: SegmentTemplate[] = [
  {
    id: 'starter_tramp',
    name: 'Starter Trampoline',
    difficulty: 1,
    width: 750,
    objects: [
      { type: 'trampoline', dx: 240, y: 0 },
      ...coinArc(280, 140, 340, 6, 70)
    ]
  },
  {
    id: 'tramp_hill',
    name: 'Trampoline Hill',
    difficulty: 1,
    width: 900,
    objects: [
      { type: 'trampoline', dx: 200, y: 0 },
      { type: 'balloon', dx: 480, y: 310 },
      { type: 'trampoline', dx: 680, y: 0 },
      ...coinArc(230, 160, 380, 7, 75)
    ]
  },
  {
    id: 'balloon_valley',
    name: 'Balloon Valley',
    difficulty: 1,
    width: 880,
    objects: [
      { type: 'balloon', dx: 220, y: 240 },
      { type: 'balloon', dx: 440, y: 330 },
      { type: 'balloon', dx: 660, y: 250 },
      ...coinLine(220, 390, 6, 85)
    ]
  },
  {
    id: 'ring_run',
    name: 'Ring Run',
    difficulty: 2,
    width: 920,
    objects: [
      { type: 'ring', dx: 260, y: 280 },
      { type: 'ring', dx: 620, y: 340 },
      ...coinLine(280, 280, 5, 80)
    ]
  },
  {
    id: 'tnt_alley',
    name: 'TNT Alley',
    difficulty: 2,
    width: 860,
    objects: [
      { type: 'tnt', dx: 260, y: 0 },
      { type: 'trampoline', dx: 600, y: 0 },
      ...coinArc(300, 180, 420, 6, 70)
    ]
  },
  {
    id: 'mud_pit',
    name: 'Mud Pit',
    difficulty: 3,
    width: 820,
    objects: [
      { type: 'mud', dx: 260, y: 0 },
      { type: 'trampoline', dx: 580, y: 0 },
      ...coinArc(200, 240, 360, 5, 80)
    ]
  },
  {
    id: 'bounce_staircase',
    name: 'Bounce Staircase',
    difficulty: 2,
    width: 960,
    objects: [
      { type: 'bouncePad', dx: 180, y: 0 },
      { type: 'mushroom', dx: 450, y: 0 },
      { type: 'trampoline', dx: 720, y: 0 },
      ...coinArc(210, 140, 320, 7, 85)
    ]
  },
  {
    id: 'mushroom_grove',
    name: 'Mushroom Grove',
    difficulty: 1,
    width: 840,
    objects: [
      { type: 'mushroom', dx: 210, y: 0 },
      { type: 'mushroom', dx: 460, y: 0 },
      { type: 'mushroom', dx: 700, y: 0 },
      ...coinArc(220, 150, 290, 6, 85)
    ]
  },
  {
    id: 'sky_rings',
    name: 'Sky Rings',
    difficulty: 3,
    width: 950,
    objects: [
      { type: 'trampoline', dx: 190, y: 0 },
      { type: 'ring', dx: 490, y: 420 },
      { type: 'balloon', dx: 760, y: 390 },
      ...coinArc(240, 240, 460, 6, 90)
    ]
  },
  {
    id: 'double_tnt',
    name: 'Double TNT',
    difficulty: 3,
    width: 920,
    objects: [
      { type: 'tnt', dx: 230, y: 0 },
      { type: 'tnt', dx: 610, y: 0 },
      ...coinArc(280, 200, 440, 6, 75)
    ]
  },
  {
    id: 'pad_express',
    name: 'Pad Express',
    difficulty: 1,
    width: 850,
    objects: [
      { type: 'bouncePad', dx: 220, y: 0 },
      { type: 'bouncePad', dx: 570, y: 0 },
      ...coinLine(240, 210, 6, 75)
    ]
  },
  {
    id: 'mud_and_boing',
    name: 'Mud and Boing',
    difficulty: 3,
    width: 880,
    objects: [
      { type: 'trampoline', dx: 180, y: 0 },
      { type: 'mud', dx: 440, y: 0 },
      { type: 'bouncePad', dx: 700, y: 0 },
      ...coinArc(210, 220, 380, 5, 90)
    ]
  },
  {
    id: 'balloon_ladder',
    name: 'Balloon Ladder',
    difficulty: 2,
    width: 900,
    objects: [
      { type: 'balloon', dx: 200, y: 180 },
      { type: 'balloon', dx: 430, y: 290 },
      { type: 'ring', dx: 680, y: 380 },
      ...coinLine(230, 310, 6, 85)
    ]
  },
  {
    id: 'tnt_ring_combo',
    name: 'TNT Ring Combo',
    difficulty: 2,
    width: 940,
    objects: [
      { type: 'tnt', dx: 210, y: 0 },
      { type: 'ring', dx: 550, y: 380 },
      ...coinArc(250, 220, 420, 6, 80)
    ]
  },
  {
    id: 'mud_field',
    name: 'Mud Field',
    difficulty: 4,
    width: 900,
    objects: [
      { type: 'mud', dx: 210, y: 0 },
      { type: 'mud', dx: 500, y: 0 },
      { type: 'trampoline', dx: 750, y: 0 },
      ...coinLine(260, 280, 5, 95)
    ]
  },
  {
    id: 'mushroom_hop',
    name: 'Mushroom Hop',
    difficulty: 2,
    width: 860,
    objects: [
      { type: 'mushroom', dx: 200, y: 0 },
      { type: 'balloon', dx: 450, y: 260 },
      { type: 'mushroom', dx: 690, y: 0 },
      ...coinArc(230, 180, 330, 5, 90)
    ]
  },
  {
    id: 'ring_tunnel',
    name: 'Ring Tunnel',
    difficulty: 2,
    width: 960,
    objects: [
      { type: 'ring', dx: 220, y: 260 },
      { type: 'ring', dx: 480, y: 280 },
      { type: 'ring', dx: 740, y: 300 },
      ...coinLine(250, 280, 7, 85)
    ]
  },
  {
    id: 'tnt_party',
    name: 'TNT Party',
    difficulty: 3,
    width: 980,
    objects: [
      { type: 'tnt', dx: 200, y: 0 },
      { type: 'balloon', dx: 480, y: 360 },
      { type: 'tnt', dx: 740, y: 0 },
      ...coinArc(240, 220, 440, 6, 85)
    ]
  },
  {
    id: 'pad_and_ring',
    name: 'Pad and Ring',
    difficulty: 2,
    width: 880,
    objects: [
      { type: 'bouncePad', dx: 220, y: 0 },
      { type: 'ring', dx: 560, y: 320 },
      ...coinArc(250, 170, 350, 5, 80)
    ]
  },
  {
    id: 'trampoline_heaven',
    name: 'Trampoline Heaven',
    difficulty: 1,
    width: 940,
    objects: [
      { type: 'trampoline', dx: 180, y: 0 },
      { type: 'trampoline', dx: 470, y: 0 },
      { type: 'trampoline', dx: 760, y: 0 },
      ...coinArc(220, 180, 380, 7, 85)
    ]
  },
  {
    id: 'high_roller',
    name: 'High Roller',
    difficulty: 4,
    width: 960,
    objects: [
      { type: 'mud', dx: 240, y: 0 },
      { type: 'ring', dx: 520, y: 390 },
      { type: 'tnt', dx: 780, y: 0 },
      ...coinLine(300, 390, 5, 80)
    ]
  },
  {
    id: 'balloon_bonanza',
    name: 'Balloon Bonanza',
    difficulty: 1,
    width: 920,
    objects: [
      { type: 'balloon', dx: 190, y: 220 },
      { type: 'balloon', dx: 380, y: 320 },
      { type: 'balloon', dx: 570, y: 260 },
      { type: 'balloon', dx: 760, y: 350 },
      ...coinLine(220, 360, 7, 85)
    ]
  },
  {
    id: 'mud_tramp_mud',
    name: 'Mud Trap',
    difficulty: 4,
    width: 920,
    objects: [
      { type: 'mud', dx: 190, y: 0 },
      { type: 'trampoline', dx: 470, y: 0 },
      { type: 'mud', dx: 740, y: 0 },
      ...coinArc(240, 220, 380, 5, 90)
    ]
  },
  {
    id: 'mushroom_ring',
    name: 'Mushroom Ring',
    difficulty: 2,
    width: 880,
    objects: [
      { type: 'mushroom', dx: 220, y: 0 },
      { type: 'ring', dx: 540, y: 300 },
      ...coinArc(250, 160, 320, 5, 80)
    ]
  },
  {
    id: 'tnt_launchpad',
    name: 'TNT Launchpad',
    difficulty: 3,
    width: 900,
    objects: [
      { type: 'bouncePad', dx: 200, y: 0 },
      { type: 'tnt', dx: 520, y: 0 },
      { type: 'balloon', dx: 760, y: 350 },
      ...coinArc(240, 190, 410, 6, 85)
    ]
  },
  {
    id: 'sky_coin_arch',
    name: 'Sky Coin Arch',
    difficulty: 2,
    width: 880,
    objects: [
      { type: 'trampoline', dx: 220, y: 0 },
      { type: 'balloon', dx: 560, y: 360 },
      ...coinArc(240, 200, 450, 8, 70)
    ]
  },
  {
    id: 'desert_gauntlet',
    name: 'Desert Gauntlet',
    difficulty: 5,
    width: 980,
    objects: [
      { type: 'mud', dx: 200, y: 0 },
      { type: 'mushroom', dx: 470, y: 0 },
      { type: 'mud', dx: 730, y: 0 },
      ...coinLine(280, 310, 5, 90)
    ]
  },
  {
    id: 'candy_rush',
    name: 'Candy Rush',
    difficulty: 3,
    width: 940,
    objects: [
      { type: 'bouncePad', dx: 190, y: 0 },
      { type: 'ring', dx: 470, y: 320 },
      { type: 'mushroom', dx: 740, y: 0 },
      ...coinLine(240, 320, 6, 85)
    ]
  },
  {
    id: 'moon_float',
    name: 'Moon Float',
    difficulty: 4,
    width: 960,
    objects: [
      { type: 'balloon', dx: 220, y: 290 },
      { type: 'ring', dx: 500, y: 420 },
      { type: 'tnt', dx: 780, y: 0 },
      ...coinLine(260, 420, 6, 90)
    ]
  },
  {
    id: 'super_combo',
    name: 'Super Combo',
    difficulty: 3,
    width: 980,
    objects: [
      { type: 'trampoline', dx: 180, y: 0 },
      { type: 'ring', dx: 450, y: 380 },
      { type: 'tnt', dx: 750, y: 0 },
      ...coinArc(210, 200, 420, 7, 85)
    ]
  },
  {
    id: 'gentle_meadow',
    name: 'Gentle Meadow',
    difficulty: 1,
    width: 820,
    objects: [
      { type: 'bouncePad', dx: 240, y: 0 },
      { type: 'balloon', dx: 540, y: 260 },
      ...coinArc(260, 150, 300, 5, 80)
    ]
  },
  {
    id: 'endurance_gap',
    name: 'Endurance Gap',
    difficulty: 5,
    width: 960,
    objects: [
      { type: 'mud', dx: 240, y: 0 },
      { type: 'bouncePad', dx: 640, y: 0 },
      ...coinLine(280, 240, 4, 110)
    ]
  }
];

