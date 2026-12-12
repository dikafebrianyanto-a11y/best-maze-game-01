// Senja Menara — campaign tuning: five floors of a dusk tower, each a bigger
// maze with a tighter clock, more sentries and richer pickings.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 36;

export const FLOORS = [
  { name: "Floor 1 · The Gatehouse", cols: 21, rows: 15, time: 150, sentries: 1, coins: 14, gems: 2, traps: 3, braid: 0.10 },
  { name: "Floor 2 · The Flooded Vault", cols: 25, rows: 17, time: 170, sentries: 2, coins: 18, gems: 3, traps: 5, braid: 0.12 },
  { name: "Floor 3 · The Bell Gallery", cols: 29, rows: 19, time: 190, sentries: 3, coins: 22, gems: 4, traps: 7, braid: 0.14 },
  { name: "Floor 4 · The Cartographer's Den", cols: 33, rows: 21, time: 210, sentries: 4, coins: 26, gems: 5, traps: 9, braid: 0.16 },
  { name: "Floor 5 · The Dusk Crown", cols: 37, rows: 23, time: 240, sentries: 5, coins: 32, gems: 7, traps: 12, braid: 0.18 },
];

export const SHOP = [
  { id: "lantern", icon: "◐", name: "Storm Lantern", blurb: "+1 lantern radius — see and chart further", base: 40, max: 4 },
  { id: "ink", icon: "✎", name: "Surveyor's Ink", blurb: "Minimap charts +1 tile beyond your light", base: 35, max: 3 },
  { id: "boots", icon: "»", name: "Pilgrim Boots", blurb: "Walk 12% faster, sprint drains less", base: 45, max: 3 },
  { id: "hourglass", icon: "⧗", name: "Brass Hourglass", blurb: "+25s on every floor clock, for good", base: 50, max: 3 },
  { id: "compass", icon: "✦", name: "Exit Compass", blurb: "A needle that always points to the stair", base: 60, max: 1 },
  { id: "heart", icon: "♥", name: "Second Wind", blurb: "Sentries and spikes cost half the time", base: 55, max: 1 },
];

export const PALETTE = {
  ink: "#171126",
  parchment: "#f3e2bb",
  parchmentDim: "#cbb287",
  gold: "#f2b544",
  ember: "#e8643c",
  teal: "#3fa7a0",
  violet: "#6c4bb0",
  wallTop: "#70509e",
  wallFace: "#4a3374",
  wallEdge: "#9678c4",
  floorA: "#3a2760",
  floorB: "#432e6a",
  explored: "#1b122e",
};

export const GRADE_CUTS = [
  { grade: "S", frac: 0.45 },
  { grade: "A", frac: 0.32 },
  { grade: "B", frac: 0.20 },
  { grade: "C", frac: 0.10 },
  { grade: "D", frac: 0 },
];

export function gradeFor(timeLeft, timeTotal) {
  const frac = timeTotal > 0 ? timeLeft / timeTotal : 0;
  for (const cut of GRADE_CUTS) if (frac >= cut.frac) return cut.grade;
  return "D";
}

export const GRADE_BONUS = { S: 120, A: 80, B: 50, C: 25, D: 10 };
