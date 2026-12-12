// Senja Menara — boot, screen flow and the frame loop. The campaign logic
// lives in state.js, drawing in render.js; this file only wires them to
// the canvas, the clock and the player's hands.

import { VIEW_W, VIEW_H, SHOP } from "./config.js";
import { newCampaign, startFloor, tick, buyUpgrade } from "./state.js";
import { drawTitle, drawPlay, drawShop, drawResults, tileAtScreen } from "./render.js";
import { createInput } from "./input.js";
import { ensureAudio, playEvent, startPad } from "./audio.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext("2d");
const input = createInput(canvas, VIEW_W, VIEW_H);

const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 20261212);
const shot = params.get("shot");
let campaign = newCampaign(seed);
if (shot) {
  document.body.classList.add("shot");
  applyShot(campaign, shot);
}

let buttons = [];
let lastTime = performance.now() / 1000;
let stepTimer = 0;

function beginClimb() {
  campaign = newCampaign(seed + Math.floor(Math.random() * 100000));
  startFloor(campaign, 0);
}

function handlePresses(pressed) {
  if (campaign.screen === "title" && (pressed.has("enter") || pressed.has("space"))) beginClimb();
  else if (campaign.screen === "shop") {
    for (let i = 0; i < SHOP.length; i++) {
      if (pressed.has(String(i + 1))) {
        playEvent(buyUpgrade(campaign, SHOP[i].id) ? "buy" : "denied");
      }
    }
    if (pressed.has("enter") || pressed.has("space")) startFloor(campaign, campaign.floorIndex + 1);
  } else if ((campaign.screen === "victory" || campaign.screen === "defeat") && (pressed.has("enter") || pressed.has("space"))) {
    campaign = newCampaign(seed);
    campaign.screen = "title";
  } else if (campaign.screen === "play" && pressed.has("r")) {
    startFloor(campaign, campaign.floorIndex);
  }
}

function handleClick(click) {
  if (!click) return;
  ensureAudio();
  startPad();
  for (const button of buttons) {
    if (click.x < button.x || click.x > button.x + button.w || click.y < button.y || click.y > button.y + button.h) continue;
    if (button.id === "start") beginClimb();
    else if (button.id === "next-floor") startFloor(campaign, campaign.floorIndex + 1);
    else if (button.id === "restart") {
      campaign = newCampaign(seed);
      campaign.screen = "title";
    } else if (button.id.startsWith("buy:")) {
      playEvent(buyUpgrade(campaign, button.id.slice(4)) ? "buy" : "denied");
    }
    return;
  }
  if (campaign.screen === "play") {
    const tile = tileAtScreen(campaign, click.x, click.y);
    if (tile) pendingClickTile = tile;
  }
}

let pendingClickTile = null;

function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - lastTime);
  lastTime = now;

  const pressed = input.consumePressed();
  if (pressed.size) {
    ensureAudio();
    startPad();
    handlePresses(pressed);
  }
  handleClick(input.consumeClick());

  if (campaign.screen === "play" && !shot) {
    const events = [];
    tick(
      campaign,
      { dx: input.dx, dy: input.dy, sprint: input.sprint, clickTile: pendingClickTile },
      dt,
      now,
      events,
    );
    pendingClickTile = null;
    for (const event of events) playEvent(event);
    if (campaign.run && campaign.run.moving) {
      stepTimer -= dt;
      if (stepTimer <= 0) {
        playEvent("step");
        stepTimer = 0.28;
      }
    }
  }

  if (campaign.screen === "title") buttons = drawTitle(ctx, campaign, input.hover);
  else if (campaign.screen === "play") buttons = drawPlay(ctx, campaign, shot ? 12.5 : now);
  else if (campaign.screen === "shop") buttons = drawShop(ctx, campaign, input.hover);
  else buttons = drawResults(ctx, campaign, input.hover, campaign.screen === "victory");

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
