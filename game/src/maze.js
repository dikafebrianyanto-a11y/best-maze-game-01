// Maze generation and pathfinding for Senja Menara.
//
// Each floor is carved with a randomized depth-first walk over odd cells,
// then "braided": a fraction of dead ends are knocked through so the maze
// has loops worth choosing between instead of one forced corridor. The
// exit stair sits on the farthest reachable tile, the brass key on a tile
// that is far from both start and exit, and pickings are scattered by
// distance so detours pay.

export const WALL = 1;
export const OPEN = 0;

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function carveMaze(cols, rows, rng, braid) {
  const grid = new Uint8Array(cols * rows).fill(WALL);
  const at = (x, y) => y * cols + x;
  const stack = [[1, 1]];
  grid[at(1, 1)] = OPEN;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx * 2;
      const ny = cy + dy * 2;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[at(nx, ny)] === WALL) {
        options.push([nx, ny, dx, dy]);
      }
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = rng.pick(options);
    grid[at(cx + dx, cy + dy)] = OPEN;
    grid[at(nx, ny)] = OPEN;
    stack.push([nx, ny]);
  }
  // Braid: open extra loops at dead ends so route choice matters.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[at(x, y)] !== OPEN) continue;
      let walls = 0;
      for (const [dx, dy] of DIRS) if (grid[at(x + dx, y + dy)] === WALL) walls++;
      if (walls === 3 && rng.chance(braid)) {
        const sealed = DIRS.filter(([dx, dy]) => {
          const bx = x + dx * 2;
          const by = y + dy * 2;
          return grid[at(x + dx, y + dy)] === WALL && bx > 0 && by > 0 && bx < cols - 1 && by < rows - 1 && grid[at(bx, by)] === OPEN;
        });
        if (sealed.length) {
          const [dx, dy] = rng.pick(sealed);
          grid[at(x + dx, y + dy)] = OPEN;
        }
      }
    }
  }
  return grid;
}

export function distancesFrom(grid, cols, rows, sx, sy) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [sy * cols + sx];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (grid[ni] === WALL || dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

export function findPath(grid, cols, rows, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(cols * rows).fill(-2);
  const queue = [sy * cols + sx];
  prev[sy * cols + sx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    if (cx === tx && cy === ty) break;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (grid[ni] === WALL || prev[ni] !== -2) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const target = ty * cols + tx;
  if (prev[target] === -2) return null;
  const path = [];
  for (let cur = target; cur !== -1; cur = prev[cur]) {
    path.push([cur % cols, (cur / cols) | 0]);
  }
  path.reverse();
  path.shift();
  return path;
}

function farthestTile(dist, cols, rows, exclude) {
  let best = null;
  let bestDist = -1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = dist[y * cols + x];
      if (d > bestDist && !exclude.has(y * cols + x)) {
        bestDist = d;
        best = [x, y];
      }
    }
  }
  return { tile: best, dist: bestDist };
}

// Builds one floor: maze, start, locked exit, key, pickings, traps and
// sentry patrol routes (each sentry walks a loop between two far tiles).
export function buildFloor(spec, rng) {
  const { cols, rows } = spec;
  const grid = carveMaze(cols, rows, rng, spec.braid);
  const start = [1, 1];
  const fromStart = distancesFrom(grid, cols, rows, start[0], start[1]);
  const exitInfo = farthestTile(fromStart, cols, rows, new Set());
  const exit = exitInfo.tile;
  const fromExit = distancesFrom(grid, cols, rows, exit[0], exit[1]);

  // Key: far from start AND far from exit, so the route bends.
  let key = null;
  let keyScore = -1;
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x;
      if (grid[i] === WALL || fromStart[i] < 6) continue;
      const score = Math.min(fromStart[i], fromExit[i]) + rng.next() * 4;
      if (score > keyScore) {
        keyScore = score;
        key = [x, y];
      }
    }
  }

  const taken = new Set([start[1] * cols + start[0], exit[1] * cols + exit[0], key[1] * cols + key[0]]);
  const openTiles = [];
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x;
      if (grid[i] === OPEN && !taken.has(i) && fromStart[i] >= 3) openTiles.push([x, y, fromStart[i]]);
    }
  }
  const shuffled = rng.shuffle(openTiles);
  const scatter = (count, minDist) => {
    const out = [];
    for (const [x, y, d] of shuffled) {
      if (out.length >= count) break;
      if (d < minDist) continue;
      const i = y * cols + x;
      if (taken.has(i)) continue;
      taken.add(i);
      out.push([x, y]);
    }
    return out;
  };

  const coins = scatter(spec.coins, 3);
  const gems = scatter(spec.gems, 10);
  const traps = scatter(spec.traps, 6);
  const torches = scatter(Math.max(3, (cols / 6) | 0), 5);

  const sentries = [];
  for (let s = 0; s < spec.sentries; s++) {
    const home = scatter(1, 12)[0] || [cols - 2, 1];
    const away = farthestTile(distancesFrom(grid, cols, rows, home[0], home[1]), cols, rows, new Set([home[1] * cols + home[0]]));
    const route = findPath(grid, cols, rows, home[0], home[1], away.tile[0], away.tile[1]) || [];
    sentries.push({ x: home[0], y: home[1], route, step: 0, dir: 1, wait: rng.range(0, 1.5) });
  }

  return {
    spec,
    cols,
    rows,
    grid,
    start,
    exit,
    key,
    coins: new Set(coins.map(([x, y]) => y * cols + x)),
    gems: new Set(gems.map(([x, y]) => y * cols + x)),
    traps: new Set(traps.map(([x, y]) => y * cols + x)),
    torches: new Set(torches.map(([x, y]) => y * cols + x)),
    sentries,
    shortest: exitInfo.dist,
  };
}
