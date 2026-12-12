// Campaign state for Senja Menara: five floors, one purse, a shop between
// floors, and a clock that never stops being the real opponent.

import { FLOORS, SHOP, gradeFor, GRADE_BONUS } from "./config.js";
import { buildFloor, findPath, WALL } from "./maze.js";
import { makeRng, hashSeed } from "./random.js";

export function newCampaign(seed) {
  return {
    seed,
    screen: "title", // title | play | shop | victory | defeat
    floorIndex: 0,
    coins: 30,
    score: 0,
    upgrades: { lantern: 0, ink: 0, boots: 0, hourglass: 0, compass: 0, heart: 0 },
    results: [], // { floor, grade, timeLeft, steps, coins, score }
    totalSteps: 0,
    totalTime: 0,
    message: "",
    messageUntil: 0,
    floor: null,
    run: null,
  };
}

export function lanternRadius(campaign) {
  return 4 + campaign.upgrades.lantern;
}

export function chartRadius(campaign) {
  return lanternRadius(campaign) + 1 + campaign.upgrades.ink;
}

export function walkSpeed(campaign) {
  return 4.6 * Math.pow(1.12, campaign.upgrades.boots);
}

export function startFloor(campaign, index) {
  const spec = FLOORS[index];
  const rng = makeRng(hashSeed(`${campaign.seed}:floor:${index}`));
  const floor = buildFloor(spec, rng);
  const timeTotal = spec.time + campaign.upgrades.hourglass * 25;
  campaign.floorIndex = index;
  campaign.floor = floor;
  campaign.run = {
    px: floor.start[0],
    py: floor.start[1],
    facing: 1,
    moving: false,
    path: [],
    keys: 0,
    coinsFound: 0,
    gemsFound: 0,
    steps: 0,
    timeLeft: timeTotal,
    timeTotal,
    elapsed: 0,
    stamina: 1,
    hurtCooldown: 0,
    charted: new Uint8Array(floor.cols * floor.rows),
    chartedCount: 0,
    openCount: countOpen(floor),
    log: [`Entered ${spec.name}. Find the brass key, then the stair.`],
  };
  campaign.screen = "play";
  chartAround(campaign);
  return floor;
}

function countOpen(floor) {
  let n = 0;
  for (const cell of floor.grid) if (cell !== WALL) n++;
  return n;
}

// The map fills as you go: every tile inside chart radius of the player
// (or a lit torch) is inked onto the parchment minimap for good.
export function chartAround(campaign) {
  const { floor, run } = campaign;
  const radius = chartRadius(campaign);
  const cx = Math.round(run.px);
  const cy = Math.round(run.py);
  const ink = (x, y) => {
    if (x < 0 || y < 0 || x >= floor.cols || y >= floor.rows) return;
    const i = y * floor.cols + x;
    if (!run.charted[i]) {
      run.charted[i] = 1;
      run.chartedCount++;
    }
  };
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      const dx = x - run.px;
      const dy = y - run.py;
      if (dx * dx + dy * dy <= radius * radius) ink(x, y);
    }
  }
  for (const i of floor.torches) {
    const tx = i % floor.cols;
    const ty = (i / floor.cols) | 0;
    if (Math.abs(tx - run.px) + Math.abs(ty - run.py) <= 2) {
      for (let y = ty - 3; y <= ty + 3; y++) {
        for (let x = tx - 3; x <= tx + 3; x++) ink(x, y);
      }
    }
  }
}

export function chartPercent(campaign) {
  const { run } = campaign;
  if (!run || !run.openCount) return 0;
  let open = 0;
  const { floor } = campaign;
  for (let i = 0; i < floor.grid.length; i++) {
    if (floor.grid[i] !== WALL && run.charted[i]) open++;
  }
  return Math.round((open / run.openCount) * 100);
}

function say(campaign, text, now) {
  campaign.message = text;
  campaign.messageUntil = now + 2.6;
  campaign.run.log.unshift(text);
  campaign.run.log = campaign.run.log.slice(0, 5);
}

function penalty(campaign) {
  return campaign.upgrades.heart ? 8 : 15;
}

// One simulation tick. input: { dx, dy, sprint, clickTile } — keyboard
// steers directly, a mouse click pathfinds through charted or open tiles.
export function tick(campaign, input, dt, now, events) {
  if (campaign.screen !== "play") return;
  const { floor, run } = campaign;
  run.elapsed += dt;
  run.timeLeft -= dt;
  campaign.totalTime += dt;
  if (run.hurtCooldown > 0) run.hurtCooldown -= dt;
  if (run.timeLeft <= 0) {
    run.timeLeft = 0;
    campaign.screen = "defeat";
    events.push("defeat");
    return;
  }

  if (input.clickTile) {
    const [tx, ty] = input.clickTile;
    const path = findPath(floor.grid, floor.cols, floor.rows, Math.round(run.px), Math.round(run.py), tx, ty);
    if (path) run.path = path;
  }

  let vx = input.dx;
  let vy = input.dy;
  if (vx || vy) run.path = [];
  if (!vx && !vy && run.path.length) {
    const [tx, ty] = run.path[0];
    const dx = tx - run.px;
    const dy = ty - run.py;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) {
      run.px = tx;
      run.py = ty;
      run.path.shift();
    } else {
      vx = dx / dist;
      vy = dy / dist;
    }
  }
  const magnitude = Math.hypot(vx, vy);
  if (magnitude > 1) {
    vx /= magnitude;
    vy /= magnitude;
  }

  const sprinting = input.sprint && run.stamina > 0.02 && (vx || vy);
  run.stamina = Math.max(0, Math.min(1, run.stamina + (sprinting ? -dt * 0.42 : dt * 0.3)));
  const speed = walkSpeed(campaign) * (sprinting ? 1.55 : 1);
  run.moving = Boolean(vx || vy);
  if (vx) run.facing = vx;
  moveAxis(campaign, vx * speed * dt, 0);
  moveAxis(campaign, 0, vy * speed * dt);
  chartAround(campaign);
  collect(campaign, now, events);
  moveSentries(campaign, dt, now, events);
}

function blocked(campaign, x, y) {
  const { floor, run } = campaign;
  const tx = Math.floor(x + 0.5);
  const ty = Math.floor(y + 0.5);
  if (tx < 0 || ty < 0 || tx >= floor.cols || ty >= floor.rows) return true;
  if (floor.grid[ty * floor.cols + tx] === WALL) return true;
  // The stair gate stays shut until the brass key turns.
  if (tx === floor.exit[0] && ty === floor.exit[1] && run.keys === 0) return true;
  return false;
}

function moveAxis(campaign, dx, dy) {
  const { run } = campaign;
  const beforeX = run.px;
  const beforeY = run.py;
  const nx = run.px + dx;
  const ny = run.py + dy;
  const r = 0.32;
  const corners = [
    [nx - r, ny - r],
    [nx + r, ny - r],
    [nx - r, ny + r],
    [nx + r, ny + r],
  ];
  if (corners.some(([x, y]) => blocked(campaign, x, y))) return;
  run.px = nx;
  run.py = ny;
  run.steps += Math.hypot(run.px - beforeX, run.py - beforeY);
  campaign.totalSteps += Math.hypot(run.px - beforeX, run.py - beforeY);
}

function collect(campaign, now, events) {
  const { floor, run } = campaign;
  const tx = Math.round(run.px);
  const ty = Math.round(run.py);
  const i = ty * floor.cols + tx;
  if (floor.coins.has(i)) {
    floor.coins.delete(i);
    run.coinsFound++;
    campaign.coins += 5;
    campaign.score += 25;
    events.push("coin");
  }
  if (floor.gems.has(i)) {
    floor.gems.delete(i);
    run.gemsFound++;
    campaign.coins += 25;
    campaign.score += 150;
    say(campaign, "A dusk gem! +25 coins for the shop.", now);
    events.push("gem");
  }
  if (floor.traps.has(i) && run.hurtCooldown <= 0) {
    floor.traps.delete(i);
    const cost = penalty(campaign);
    run.timeLeft -= cost;
    run.hurtCooldown = 1.2;
    say(campaign, `Spike trap! The clock loses ${cost}s.`, now);
    events.push("trap");
  }
  if (tx === floor.key[0] && ty === floor.key[1] && run.keys === 0) {
    run.keys = 1;
    campaign.score += 200;
    say(campaign, "Brass key in hand — the stair gate will open.", now);
    events.push("key");
  }
  if (tx === floor.exit[0] && ty === floor.exit[1] && run.keys > 0) {
    finishFloor(campaign, events);
  }
}

function moveSentries(campaign, dt, now, events) {
  const { floor, run } = campaign;
  for (const sentry of floor.sentries) {
    if (sentry.wait > 0) {
      sentry.wait -= dt;
    } else if (sentry.route.length) {
      const [tx, ty] = sentry.route[sentry.step];
      const dx = tx - sentry.x;
      const dy = ty - sentry.y;
      const dist = Math.hypot(dx, dy);
      const step = 1.9 * dt;
      if (dist <= step) {
        sentry.x = tx;
        sentry.y = ty;
        sentry.step += sentry.dir;
        if (sentry.step >= sentry.route.length || sentry.step < 0) {
          sentry.dir *= -1;
          sentry.step += sentry.dir * 2;
          sentry.wait = 0.8;
        }
      } else {
        sentry.x += (dx / dist) * step;
        sentry.y += (dy / dist) * step;
      }
    }
    const caught = Math.hypot(sentry.x - run.px, sentry.y - run.py) < 0.55;
    if (caught && run.hurtCooldown <= 0) {
      const cost = penalty(campaign);
      run.timeLeft -= cost;
      run.hurtCooldown = 2.5;
      sentry.wait = 2.2; // the warden reels from the lantern glare
      say(campaign, `A sentry grabbed you! −${cost}s, but it reels from the light.`, now);
      events.push("caught");
    }
  }
}

export function finishFloor(campaign, events) {
  const { floor, run } = campaign;
  const grade = gradeFor(run.timeLeft, run.timeTotal);
  const timeBonus = Math.round(run.timeLeft) * 4;
  const chartBonus = chartPercent(campaign) * 2;
  const floorScore = 500 + timeBonus + chartBonus + GRADE_BONUS[grade];
  campaign.score += floorScore;
  campaign.coins += 20 + GRADE_BONUS[grade] / 5;
  campaign.results.push({
    floor: floor.spec.name,
    grade,
    timeLeft: Math.round(run.timeLeft),
    steps: Math.round(run.steps),
    coins: run.coinsFound,
    gems: run.gemsFound,
    charted: chartPercent(campaign),
    score: floorScore,
  });
  events.push("floor-clear");
  campaign.screen = campaign.floorIndex >= FLOORS.length - 1 ? "victory" : "shop";
}

export function shopPrice(campaign, item) {
  const owned = campaign.upgrades[item.id];
  return Math.round(item.base * Math.pow(1.7, owned));
}

export function buyUpgrade(campaign, itemId) {
  const item = SHOP.find((entry) => entry.id === itemId);
  if (!item) return false;
  if (campaign.upgrades[itemId] >= item.max) return false;
  const price = shopPrice(campaign, item);
  if (campaign.coins < price) return false;
  campaign.coins -= price;
  campaign.upgrades[itemId]++;
  return true;
}

export function campaignGrade(campaign) {
  const grades = campaign.results.map((r) => r.grade).join("");
  const points = campaign.results.reduce((sum, r) => sum + ({ S: 5, A: 4, B: 3, C: 2, D: 1 })[r.grade], 0);
  const avg = campaign.results.length ? points / campaign.results.length : 0;
  const letter = avg >= 4.6 ? "S" : avg >= 3.6 ? "A" : avg >= 2.6 ? "B" : avg >= 1.6 ? "C" : "D";
  return { letter, grades };
}
