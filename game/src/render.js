// All drawing for Senja Menara: the lamplit maze, the parchment minimap
// that fills as you chart it, and the title / shop / results screens.

import { VIEW_W, VIEW_H, TILE, FLOORS, SHOP, PALETTE } from "./config.js";
import { WALL } from "./maze.js";
import { lanternRadius, chartPercent, shopPrice, campaignGrade } from "./state.js";

const MAZE_W = 880;
const PANEL_X = MAZE_W;

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function panel(ctx, x, y, w, h, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke || "rgba(243,226,187,0.25)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = "left", weight = "600", font = "Georgia, serif") {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function duskSky(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, "#241239");
  grad.addColorStop(0.55, "#3a1c4e");
  grad.addColorStop(1, "#5c2740");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // A low sun and scattered early stars, fixed so screenshots are stable.
  ctx.fillStyle = "rgba(242,181,68,0.9)";
  ctx.beginPath();
  ctx.arc(1204, 78, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,240,200,0.75)";
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % VIEW_W;
    const y = (i * 97) % 300;
    ctx.fillRect(x, y, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
  }
}

function towerSilhouette(ctx, baseX, baseY, scale) {
  ctx.fillStyle = "#170d2b";
  const tiers = [
    [150, 300],
    [118, 240],
    [88, 190],
    [58, 150],
    [34, 110],
  ];
  let y = baseY;
  for (const [w, h] of tiers) {
    ctx.fillRect(baseX - (w * scale) / 2, y - h * scale, w * scale, h * scale);
    ctx.fillRect(baseX - (w * scale) / 2 - 8 * scale, y - h * scale - 10 * scale, w * scale + 16 * scale, 12 * scale);
    y -= h * scale;
  }
  ctx.beginPath();
  ctx.moveTo(baseX - 30 * scale, y);
  ctx.lineTo(baseX, y - 84 * scale);
  ctx.lineTo(baseX + 30 * scale, y);
  ctx.closePath();
  ctx.fill();
  // Lit windows climbing the tower.
  ctx.fillStyle = "#f2b544";
  for (let i = 0; i < 14; i++) {
    const wy = baseY - 40 * scale - i * 58 * scale;
    const wx = baseX + ((i % 3) - 1) * 34 * scale;
    ctx.globalAlpha = 0.55 + (i % 4) * 0.12;
    ctx.fillRect(wx - 5 * scale, wy, 10 * scale, 14 * scale);
  }
  ctx.globalAlpha = 1;
}

export function drawTitle(ctx, campaign, hover) {
  duskSky(ctx);
  towerSilhouette(ctx, 262, VIEW_H, 0.55);
  text(ctx, "SENJA MENARA", 640, 108, 64, PALETTE.parchment, "left", "700");
  text(ctx, "The Dusk Cartographer's Maze", 642, 152, 26, PALETTE.gold, "left", "italic 600");
  text(ctx, "Five floors. One lantern. A map that only exists", 642, 196, 19, PALETTE.parchmentDim);
  text(ctx, "where your feet have been.", 642, 222, 19, PALETTE.parchmentDim);

  panel(ctx, 640, 252, 560, 196, "rgba(23,17,38,0.72)");
  text(ctx, "THE CLIMB", 668, 278, 17, PALETTE.gold);
  FLOORS.forEach((floor, i) => {
    const y = 308 + i * 28;
    const done = campaign.results[i];
    text(ctx, `${i + 1}`, 680, y, 17, PALETTE.teal, "center", "700");
    text(ctx, floor.name.split("· ")[1], 706, y, 17, PALETTE.parchment);
    text(ctx, `${floor.cols}×${floor.rows} · ${formatClock(floor.time)} · ${floor.sentries} sentr${floor.sentries > 1 ? "ies" : "y"}`, 1196, y, 15, PALETTE.parchmentDim, "right");
    if (done) text(ctx, done.grade, 1230, y, 18, PALETTE.gold, "center", "700");
  });

  panel(ctx, 640, 466, 560, 118, "rgba(23,17,38,0.72)");
  text(ctx, "HOW TO PLAY", 668, 490, 17, PALETTE.gold);
  text(ctx, "WASD / arrows walk · Shift sprints · click a tile to pathfind", 668, 518, 16.5, PALETTE.parchment);
  text(ctx, "Grab the brass key, open the stair gate, beat the clock.", 668, 544, 16.5, PALETTE.parchment);
  text(ctx, "Coins buy lanterns, ink, boots and time between floors.", 668, 570, 16.5, PALETTE.parchment);

  const button = { id: "start", x: 640, y: 606, w: 560, h: 62 };
  const hot = hover && hover.x >= button.x && hover.x <= button.x + button.w && hover.y >= button.y && hover.y <= button.y + button.h;
  panel(ctx, button.x, button.y, button.w, button.h, hot ? "#e8643c" : "#c94f2e", "#f2b544");
  text(ctx, "▶  BEGIN THE CLIMB  (Enter)", 920, 638, 24, "#fff7e6", "center", "700");
  return [button];
}

function cameraFor(campaign) {
  const { floor, run } = campaign;
  const worldW = floor.cols * TILE;
  const worldH = floor.rows * TILE;
  const cx = Math.max(0, Math.min(worldW - MAZE_W, run.px * TILE + TILE / 2 - MAZE_W / 2));
  const cy = Math.max(0, Math.min(worldH - VIEW_H, run.py * TILE + TILE / 2 - VIEW_H / 2));
  return { cx: worldW < MAZE_W ? (worldW - MAZE_W) / 2 : cx, cy: worldH < VIEW_H ? (worldH - VIEW_H) / 2 : cy };
}

export function tileAtScreen(campaign, x, y) {
  if (x >= MAZE_W) return null;
  const { cx, cy } = cameraFor(campaign);
  return [Math.floor((x + cx) / TILE), Math.floor((y + cy) / TILE)];
}

function drawMaze(ctx, campaign, now) {
  const { floor, run } = campaign;
  const { cx, cy } = cameraFor(campaign);
  const radius = lanternRadius(campaign);
  ctx.fillStyle = "#120a24";
  ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, MAZE_W, VIEW_H);
  ctx.clip();

  const x0 = Math.max(0, Math.floor(cx / TILE));
  const x1 = Math.min(floor.cols - 1, Math.ceil((cx + MAZE_W) / TILE));
  const y0 = Math.max(0, Math.floor(cy / TILE));
  const y1 = Math.min(floor.rows - 1, Math.ceil((cy + VIEW_H) / TILE));

  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const i = ty * floor.cols + tx;
      const sx = tx * TILE - cx;
      const sy = ty * TILE - cy;
      const dist = Math.hypot(tx - run.px, ty - run.py);
      const lit = dist <= radius;
      const charted = run.charted[i];
      if (!lit && !charted) {
        ctx.fillStyle = "#0d0720";
        ctx.fillRect(sx, sy, TILE, TILE);
        continue;
      }
      // Charted tiles stay readable from memory; lamplight is brightest.
      const fade = lit ? Math.max(0.58, 1 - dist / (radius + 2.5)) : 0.64;
      ctx.globalAlpha = fade;
      if (floor.grid[i] === WALL) {
        ctx.fillStyle = PALETTE.wallFace;
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = PALETTE.wallTop;
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 10);
        ctx.fillStyle = PALETTE.wallEdge;
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, 3);
        if ((tx * 7 + ty * 13) % 9 === 0) {
          ctx.fillStyle = "rgba(63,167,160,0.5)";
          ctx.fillRect(sx + 8, sy + TILE - 12, 5, 7);
        }
      } else {
        ctx.fillStyle = (tx + ty) % 2 ? PALETTE.floorA : PALETTE.floorB;
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.strokeStyle = "rgba(122,94,168,0.16)";
        ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
      }
      ctx.globalAlpha = 1;
    }
  }

  const drawAt = (tx, ty, fn) => {
    const dist = Math.hypot(tx - run.px, ty - run.py);
    if (dist > radius + 0.6 && !run.charted[ty * floor.cols + tx]) return;
    ctx.save();
    ctx.globalAlpha = dist <= radius ? 1 : 0.45;
    fn(tx * TILE - cx + TILE / 2, ty * TILE - cy + TILE / 2);
    ctx.restore();
  };

  for (const i of floor.torches) {
    drawAt(i % floor.cols, (i / floor.cols) | 0, (x, y) => {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 52);
      glow.addColorStop(0, "rgba(242,181,68,0.4)");
      glow.addColorStop(1, "rgba(242,181,68,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 52, y - 52, 104, 104);
      ctx.fillStyle = "#8a5a33";
      ctx.fillRect(x - 2, y - 2, 4, 12);
      ctx.fillStyle = "#ffb84d";
      ctx.beginPath();
      ctx.ellipse(x, y - 8 + Math.sin(now * 9 + x) * 1.4, 5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  for (const i of floor.coins) {
    drawAt(i % floor.cols, (i / floor.cols) | 0, (x, y) => {
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(x, y + Math.sin(now * 3 + x * 0.1) * 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#a86f14";
      ctx.beginPath();
      ctx.arc(x, y + Math.sin(now * 3 + x * 0.1) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  for (const i of floor.gems) {
    drawAt(i % floor.cols, (i / floor.cols) | 0, (x, y) => {
      ctx.fillStyle = PALETTE.teal;
      ctx.beginPath();
      ctx.moveTo(x, y - 11);
      ctx.lineTo(x + 8, y);
      ctx.lineTo(x, y + 11);
      ctx.lineTo(x - 8, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.fillRect(x - 2, y - 6, 3, 5);
    });
  }
  for (const i of floor.traps) {
    drawAt(i % floor.cols, (i / floor.cols) | 0, (x, y) => {
      ctx.fillStyle = "rgba(232,100,60,0.85)";
      for (let s = -1; s <= 1; s++) {
        ctx.beginPath();
        ctx.moveTo(x + s * 9 - 4, y + 8);
        ctx.lineTo(x + s * 9, y - 7);
        ctx.lineTo(x + s * 9 + 4, y + 8);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  // The brass key, glinting.
  if (run.keys === 0) {
    drawAt(floor.key[0], floor.key[1], (x, y) => {
      const bob = Math.sin(now * 2.6) * 3;
      const glow = ctx.createRadialGradient(x, y + bob, 2, x, y + bob, 34);
      glow.addColorStop(0, "rgba(242,181,68,0.55)");
      glow.addColorStop(1, "rgba(242,181,68,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - 34, y + bob - 34, 68, 68);
      ctx.strokeStyle = "#ffd97a";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x - 7, y + bob, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + bob);
      ctx.lineTo(x + 15, y + bob);
      ctx.moveTo(x + 10, y + bob);
      ctx.lineTo(x + 10, y + bob + 7);
      ctx.moveTo(x + 15, y + bob);
      ctx.lineTo(x + 15, y + bob + 7);
      ctx.stroke();
    });
  }

  // The stair gate: barred until the key turns, then a lit way up.
  drawAt(floor.exit[0], floor.exit[1], (x, y) => {
    const open = run.keys > 0;
    ctx.fillStyle = open ? "#f7c948" : "#5c4a7a";
    ctx.fillRect(x - 15, y - 16, 30, 32);
    ctx.fillStyle = open ? "#fff3cf" : "#2c1e47";
    for (let s = 0; s < 4; s++) ctx.fillRect(x - 12 + s * 7, y + 8 - s * 6, 6, 4 + s * 6);
    if (!open) {
      ctx.strokeStyle = "#cbb287";
      ctx.lineWidth = 3;
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(x + b * 9, y - 16);
        ctx.lineTo(x + b * 9, y + 16);
        ctx.stroke();
      }
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(x - 6, y - 3, 12, 11);
    }
    text(ctx, open ? "STAIR ↑" : "LOCKED", x, y - 26, 13, open ? "#ffd97a" : PALETTE.parchmentDim, "center", "700", "system-ui, sans-serif");
  });

  // Sentries: hooded wardens with ember eyes.
  for (const sentry of floor.sentries) {
    drawAt(Math.round(sentry.x), Math.round(sentry.y), () => {
      const x = sentry.x * TILE - cx + TILE / 2;
      const y = sentry.y * TILE - cy + TILE / 2;
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(x, y + 13, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1d1433";
      ctx.beginPath();
      ctx.moveTo(x - 11, y + 14);
      ctx.quadraticCurveTo(x - 12, y - 12, x, y - 16);
      ctx.quadraticCurveTo(x + 12, y - 12, x + 11, y + 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#e8643c";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#ffcf5c";
      ctx.fillRect(x - 6, y - 7, 4, 3);
      ctx.fillRect(x + 2, y - 7, 4, 3);
    });
  }

  // Path the mouse asked for, dotted in ink.
  if (run.path.length) {
    ctx.fillStyle = "rgba(243,226,187,0.8)";
    for (const [tx, ty] of run.path) {
      ctx.beginPath();
      ctx.arc(tx * TILE - cx + TILE / 2, ty * TILE - cy + TILE / 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The cartographer, lantern first.
  const px = run.px * TILE - cx + TILE / 2;
  const py = run.py * TILE - cy + TILE / 2;
  const hurt = run.hurtCooldown > 0 && Math.floor(now * 10) % 2 === 0;
  const glow = ctx.createRadialGradient(px, py, 8, px, py, radius * TILE * 1.15);
  glow.addColorStop(0, "rgba(255,205,110,0.34)");
  glow.addColorStop(0.6, "rgba(255,170,80,0.12)");
  glow.addColorStop(1, "rgba(255,150,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(px - radius * TILE * 1.2, py - radius * TILE * 1.2, radius * TILE * 2.4, radius * TILE * 2.4);
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  ctx.beginPath();
  ctx.ellipse(px, py + 14, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = run.moving ? Math.sin(now * 12) * 1.6 : 0;
  ctx.fillStyle = hurt ? "#e8643c" : "#3fa7a0";
  ctx.beginPath();
  ctx.moveTo(px - 10, py + 14);
  ctx.quadraticCurveTo(px - 11, py - 6 + bob, px, py - 8 + bob);
  ctx.quadraticCurveTo(px + 11, py - 6 + bob, px + 10, py + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f2c99a";
  ctx.beginPath();
  ctx.arc(px, py - 11 + bob, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6c4bb0";
  ctx.beginPath();
  ctx.ellipse(px, py - 15 + bob, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(px - 6, py - 23 + bob, 12, 8);
  // Lantern in the leading hand.
  const lx = px + run.facing * 14;
  const ly = py + 2 + bob;
  ctx.strokeStyle = "#8a5a33";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + run.facing * 7, py - 2 + bob);
  ctx.lineTo(lx, ly - 6);
  ctx.stroke();
  ctx.fillStyle = "#2c1e47";
  ctx.fillRect(lx - 5, ly - 6, 10, 13);
  ctx.fillStyle = "#ffd97a";
  ctx.fillRect(lx - 3, ly - 4, 6, 9);

  // Fog: darkness closes in past the lantern's reach.
  const fog = ctx.createRadialGradient(px, py, radius * TILE * 0.55, px, py, radius * TILE * 1.45);
  fog.addColorStop(0, "rgba(8,4,20,0)");
  fog.addColorStop(1, "rgba(8,4,20,0.52)");
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, MAZE_W, VIEW_H);
  ctx.restore();
}

function drawMinimap(ctx, campaign, now) {
  const { floor, run } = campaign;
  const boxX = PANEL_X + 24;
  const boxY = 194;
  const boxW = VIEW_W - PANEL_X - 48;
  const boxH = 226;
  panel(ctx, boxX - 8, boxY - 34, boxW + 16, boxH + 46, "#e8d5a8", "#8a6d3b");
  text(ctx, `✎ CHART — ${chartPercent(campaign)}% inked`, boxX, boxY - 16, 16, "#4a3566", "left", "700");
  const cell = Math.min(boxW / floor.cols, boxH / floor.rows);
  const ox = boxX + (boxW - cell * floor.cols) / 2;
  const oy = boxY + (boxH - cell * floor.rows) / 2;
  ctx.fillStyle = "#d9c08a";
  ctx.fillRect(ox, oy, cell * floor.cols, cell * floor.rows);
  for (let ty = 0; ty < floor.rows; ty++) {
    for (let tx = 0; tx < floor.cols; tx++) {
      const i = ty * floor.cols + tx;
      if (!run.charted[i]) continue;
      ctx.fillStyle = floor.grid[i] === WALL ? "#4a3566" : "#f6ead0";
      ctx.fillRect(ox + tx * cell, oy + ty * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const mark = (tx, ty, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * cell, oy + (ty + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (run.charted[floor.key[1] * floor.cols + floor.key[0]] && run.keys === 0) mark(floor.key[0], floor.key[1], "#d9930d", 4);
  const exitCharted = run.charted[floor.exit[1] * floor.cols + floor.exit[0]];
  if (exitCharted || campaign.upgrades.compass) {
    const [ex, ey] = floor.exit;
    ctx.fillStyle = "#c94f2e";
    ctx.font = `700 ${Math.max(11, cell * 1.5)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", ox + (ex + 0.5) * cell, oy + (ey + 0.5) * cell);
  }
  for (const sentry of floor.sentries) {
    if (run.charted[Math.round(sentry.y) * floor.cols + Math.round(sentry.x)]) mark(sentry.x, sentry.y, "#e8643c", 3);
  }
  const pulse = 4 + Math.sin(now * 5) * 1.2;
  mark(run.px, run.py, "#ffffff", pulse + 2);
  mark(run.px, run.py, "#3fa7a0", pulse);
}

function drawPanel(ctx, campaign, now) {
  const { floor, run } = campaign;
  ctx.fillStyle = "#1b122e";
  ctx.fillRect(PANEL_X, 0, VIEW_W - PANEL_X, VIEW_H);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(PANEL_X, 0, 3, VIEW_H);
  text(ctx, "SENJA MENARA", PANEL_X + 24, 34, 23, PALETTE.parchment, "left", "700");
  text(ctx, floor.spec.name, PANEL_X + 24, 62, 16.5, PALETTE.gold);

  // The counted, timed run: clock, steps, chart, purse.
  const urgent = run.timeLeft < 30;
  panel(ctx, PANEL_X + 24, 82, 160, 62, urgent ? "#5c1f1f" : "#241839", urgent ? "#e8643c" : undefined);
  text(ctx, "⏱ TIME LEFT", PANEL_X + 40, 100, 13, PALETTE.parchmentDim, "left", "700", "system-ui, sans-serif");
  text(ctx, formatClock(run.timeLeft), PANEL_X + 40, 126, 30, urgent ? "#ffb59d" : PALETTE.parchment, "left", "700", "system-ui, sans-serif");
  panel(ctx, PANEL_X + 196, 82, 160, 62, "#241839");
  text(ctx, "👣 STEPS", PANEL_X + 212, 100, 13, PALETTE.parchmentDim, "left", "700", "system-ui, sans-serif");
  text(ctx, String(Math.round(run.steps)), PANEL_X + 212, 126, 30, PALETTE.parchment, "left", "700", "system-ui, sans-serif");

  drawMinimap(ctx, campaign, now);

  const statsY = 486;
  text(ctx, run.keys ? "🔑 Brass key — stair gate open!" : "🔑 Find the brass key", PANEL_X + 24, statsY, 17, run.keys ? "#ffd97a" : PALETTE.parchment);
  text(ctx, `● ${campaign.coins} coins   ◆ ${run.gemsFound} gems   ★ score ${campaign.score}`, PANEL_X + 24, statsY + 30, 16.5, PALETTE.parchment);
  // Stamina bar.
  text(ctx, "Stamina (Shift)", PANEL_X + 24, statsY + 60, 14, PALETTE.parchmentDim, "left", "600", "system-ui, sans-serif");
  panel(ctx, PANEL_X + 24, statsY + 72, 352, 12, "#120a24");
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(PANEL_X + 26, statsY + 74, 348 * run.stamina, 8);
  // Compass needle once bought.
  if (campaign.upgrades.compass) {
    const angle = Math.atan2(floor.exit[1] - run.py, floor.exit[0] - run.px);
    const cxp = PANEL_X + 330;
    const cyp = statsY + 22;
    ctx.strokeStyle = PALETTE.parchmentDim;
    ctx.beginPath();
    ctx.arc(cxp, cyp, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#e8643c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cxp, cyp);
    ctx.lineTo(cxp + Math.cos(angle) * 16, cyp + Math.sin(angle) * 16);
    ctx.stroke();
    text(ctx, "stair", cxp, cyp + 32, 12, PALETTE.parchmentDim, "center", "600", "system-ui, sans-serif");
  }
  // Expedition log.
  text(ctx, "EXPEDITION LOG", PANEL_X + 24, 612, 13, PALETTE.gold, "left", "700", "system-ui, sans-serif");
  run.log.slice(0, 3).forEach((line, i) => {
    text(ctx, `· ${line}`, PANEL_X + 24, 636 + i * 24, 14.5, i === 0 ? PALETTE.parchment : PALETTE.parchmentDim, "left", "500", "system-ui, sans-serif");
  });
}

export function drawPlay(ctx, campaign, now) {
  drawMaze(ctx, campaign, now);
  drawPanel(ctx, campaign, now);
  if (campaign.message && now < campaign.messageUntil) {
    panel(ctx, 190, 24, 500, 44, "rgba(23,17,38,0.88)", PALETTE.gold);
    text(ctx, campaign.message, 440, 46, 17, PALETTE.parchment, "center");
  }
  return [];
}

export function drawShop(ctx, campaign, hover) {
  duskSky(ctx);
  towerSilhouette(ctx, 1150, VIEW_H, 0.5);
  const last = campaign.results[campaign.results.length - 1];
  text(ctx, "THE LANDING SHOP", 70, 66, 44, PALETTE.parchment, "left", "700");
  if (last) {
    text(ctx, `${last.floor} cleared — grade ${last.grade} · ${last.timeLeft}s to spare · ${last.steps} steps · chart ${last.charted}%`, 72, 104, 19, PALETTE.gold);
  }
  text(ctx, `Purse: ● ${campaign.coins} coins    Score: ★ ${campaign.score}`, 72, 136, 20, PALETTE.parchment);
  text(ctx, `Next: ${FLOORS[campaign.floorIndex + 1].name} — bigger maze, tighter clock. Spend before you climb.`, 72, 166, 17, PALETTE.parchmentDim);

  const buttons = [];
  SHOP.forEach((item, i) => {
    const col = i % 2;
    const row = (i / 2) | 0;
    const x = 70 + col * 470;
    const y = 196 + row * 128;
    const owned = campaign.upgrades[item.id];
    const maxed = owned >= item.max;
    const price = shopPrice(campaign, item);
    const afford = campaign.coins >= price;
    const button = { id: `buy:${item.id}`, x, y, w: 450, h: 112 };
    buttons.push(button);
    const hot = hover && hover.x >= x && hover.x <= x + 450 && hover.y >= y && hover.y <= y + 112;
    panel(ctx, x, y, 450, 112, hot && !maxed && afford ? "rgba(60,40,96,0.95)" : "rgba(23,17,38,0.88)", maxed ? PALETTE.teal : afford ? PALETTE.gold : "rgba(243,226,187,0.2)");
    text(ctx, item.icon, x + 38, y + 42, 34, PALETTE.gold, "center");
    text(ctx, `${i + 1}. ${item.name}`, x + 76, y + 34, 21, PALETTE.parchment, "left", "700");
    text(ctx, item.blurb, x + 76, y + 62, 15, PALETTE.parchmentDim, "left", "500", "system-ui, sans-serif");
    const pips = "●".repeat(owned) + "○".repeat(item.max - owned);
    text(ctx, pips, x + 76, y + 90, 15, PALETTE.teal, "left", "700", "system-ui, sans-serif");
    text(ctx, maxed ? "MAX" : `● ${price}`, x + 424, y + 88, 20, maxed ? PALETTE.teal : afford ? PALETTE.gold : "#8d7aa8", "right", "700", "system-ui, sans-serif");
  });

  const next = { id: "next-floor", x: 70, y: 592, w: 920, h: 64 };
  buttons.push(next);
  const hot = hover && hover.x >= next.x && hover.x <= next.x + next.w && hover.y >= next.y && hover.y <= next.y + next.h;
  panel(ctx, next.x, next.y, next.w, next.h, hot ? "#e8643c" : "#c94f2e", "#f2b544");
  text(ctx, `CLIMB TO ${FLOORS[campaign.floorIndex + 1].name.toUpperCase()}  (Enter)`, 530, 624, 23, "#fff7e6", "center", "700");
  return buttons;
}

export function drawResults(ctx, campaign, hover, victory) {
  duskSky(ctx);
  towerSilhouette(ctx, 262, VIEW_H, 0.55);
  const grade = campaignGrade(campaign);
  text(ctx, victory ? "THE DUSK CROWN IS YOURS" : "THE LANTERN GOES OUT", 600, 92, 42, PALETTE.parchment, "left", "700");
  text(ctx, victory ? "Five floors charted, key by key, against the clock." : "The clock won this floor — the tower keeps its map.", 602, 130, 19, PALETTE.parchmentDim);
  panel(ctx, 600, 162, 600, 320, "rgba(23,17,38,0.85)");
  text(ctx, "FLOOR", 628, 190, 14, PALETTE.gold, "left", "700", "system-ui, sans-serif");
  text(ctx, "GRADE", 950, 190, 14, PALETTE.gold, "center", "700", "system-ui, sans-serif");
  text(ctx, "TIME LEFT", 1040, 190, 14, PALETTE.gold, "center", "700", "system-ui, sans-serif");
  text(ctx, "STEPS", 1130, 190, 14, PALETTE.gold, "center", "700", "system-ui, sans-serif");
  FLOORS.forEach((floor, i) => {
    const y = 226 + i * 48;
    const r = campaign.results[i];
    text(ctx, floor.name, 628, y, 17, r ? PALETTE.parchment : "#8d7aa8");
    text(ctx, r ? r.grade : "—", 950, y, 22, PALETTE.gold, "center", "700");
    text(ctx, r ? formatClock(r.timeLeft) : "—", 1040, y, 17, PALETTE.parchment, "center", "600", "system-ui, sans-serif");
    text(ctx, r ? String(r.steps) : "—", 1130, y, 17, PALETTE.parchment, "center", "600", "system-ui, sans-serif");
  });
  text(ctx, `Campaign grade ${grade.letter}   ·   ★ score ${campaign.score}   ·   ● ${campaign.coins} coins left`, 600, 522, 22, PALETTE.gold, "left", "700");
  text(ctx, `Total: ${Math.round(campaign.totalSteps)} steps in ${formatClock(campaign.totalTime)} of climbing.`, 600, 554, 18, PALETTE.parchment);
  const button = { id: "restart", x: 600, y: 592, w: 600, h: 62 };
  const hot = hover && hover.x >= button.x && hover.x <= button.x + button.w && hover.y >= button.y && hover.y <= button.y + button.h;
  panel(ctx, button.x, button.y, button.w, button.h, hot ? "#e8643c" : "#c94f2e", "#f2b544");
  text(ctx, "↻  CLIMB AGAIN  (Enter)", 900, 623, 23, "#fff7e6", "center", "700");
  return [button];
}
