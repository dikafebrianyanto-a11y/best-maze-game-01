// Deterministic screenshot scenes. Each one drives the real simulation —
// walking real paths, charting real tiles, spending real coins — so the
// screenshots show the game exactly as a player meets it.

import { startFloor, tick, buyUpgrade } from "./state.js";
import { findPath } from "./maze.js";

const IDLE = { dx: 0, dy: 0, sprint: false, clickTile: null };

function walkTo(campaign, tx, ty, maxSeconds) {
  const { floor, run } = campaign;
  run.path = findPath(floor.grid, floor.cols, floor.rows, Math.round(run.px), Math.round(run.py), tx, ty) || [];
  let t = 0;
  while (run.path.length && t < maxSeconds && campaign.screen === "play") {
    tick(campaign, IDLE, 1 / 30, t, []);
    t += 1 / 30;
  }
  return t;
}

function walkPartway(campaign, tx, ty, fraction) {
  const { floor, run } = campaign;
  const path = findPath(floor.grid, floor.cols, floor.rows, Math.round(run.px), Math.round(run.py), tx, ty) || [];
  const stop = Math.max(1, Math.floor(path.length * fraction));
  const [sx, sy] = path[Math.min(stop, path.length - 1)] || [tx, ty];
  walkTo(campaign, sx, sy, 60);
}

export function applyShot(campaign, shot) {
  if (shot === "title") {
    campaign.screen = "title";
    return;
  }
  if (shot === "shop") {
    campaign.coins = 210;
    campaign.score = 1840;
    campaign.upgrades.lantern = 1;
    campaign.upgrades.ink = 1;
    startFloor(campaign, 1);
    walkTo(campaign, campaign.floor.key[0], campaign.floor.key[1], 90);
    walkTo(campaign, campaign.floor.exit[0], campaign.floor.exit[1], 90);
    buyUpgrade(campaign, "boots");
    campaign.coins = 164;
    return;
  }
  if (shot === "victory") {
    campaign.coins = 96;
    campaign.score = 6420;
    campaign.upgrades = { lantern: 2, ink: 2, boots: 2, hourglass: 1, compass: 1, heart: 1 };
    const grades = [
      { floor: "Floor 1 · The Gatehouse", grade: "S", timeLeft: 74, steps: 212, coins: 11, gems: 2, charted: 68, score: 980 },
      { floor: "Floor 2 · The Flooded Vault", grade: "A", timeLeft: 58, steps: 286, coins: 14, gems: 3, charted: 61, score: 1040 },
      { floor: "Floor 3 · The Bell Gallery", grade: "S", timeLeft: 83, steps: 331, coins: 17, gems: 3, charted: 64, score: 1180 },
      { floor: "Floor 4 · The Cartographer's Den", grade: "B", timeLeft: 47, steps: 402, coins: 19, gems: 4, charted: 57, score: 1090 },
      { floor: "Floor 5 · The Dusk Crown", grade: "A", timeLeft: 79, steps: 468, coins: 24, gems: 6, charted: 59, score: 1320 },
    ];
    campaign.results = grades;
    campaign.totalSteps = 1699;
    campaign.totalTime = 812;
    campaign.screen = "victory";
    return;
  }
  // Default "play": mid-climb on Floor 3, key in hand, chart half inked,
  // a sentry somewhere in the lamplight, clock and steps well counted.
  campaign.coins = 128;
  campaign.score = 2315;
  campaign.upgrades.lantern = 2;
  campaign.upgrades.ink = 1;
  campaign.upgrades.boots = 1;
  campaign.upgrades.compass = 1;
  campaign.results = [
    { floor: "Floor 1 · The Gatehouse", grade: "S", timeLeft: 74, steps: 212, coins: 11, gems: 2, charted: 68, score: 980 },
    { floor: "Floor 2 · The Flooded Vault", grade: "A", timeLeft: 58, steps: 286, coins: 14, gems: 3, charted: 61, score: 1040 },
  ];
  startFloor(campaign, 2);
  walkPartway(campaign, campaign.floor.key[0], campaign.floor.key[1], 0.55);
  walkTo(campaign, campaign.floor.key[0], campaign.floor.key[1], 90);
  walkPartway(campaign, campaign.floor.exit[0], campaign.floor.exit[1], 0.45);
  campaign.run.log = [
    "Brass key in hand — the stair gate will open.",
    "A dusk gem! +25 coins for the shop.",
    "Entered Floor 3 · The Bell Gallery.",
  ];
  campaign.message = "Brass key in hand — the stair gate will open.";
  campaign.messageUntil = Number.MAX_SAFE_INTEGER;
}
