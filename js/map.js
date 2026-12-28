// Village layout: tile grid, buildings and collision queries.
(function (root) {
  const TILE = 32;
  const COLS = 30;
  const ROWS = 20;

  const T = { GRASS: 0, PATH: 1, WATER: 2, TREE: 3, FENCE: 4, FLOWERS: 5, BUILDING: 6, WELL: 7, CROPS: 8 };
  const SOLID = new Set([T.WATER, T.TREE, T.FENCE, T.BUILDING, T.WELL]);

  const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(T.GRASS));

  function fill(tile, x, y, w = 1, h = 1) {
    for (let r = y; r < y + h; r++) {
      for (let c = x; c < x + w; c++) grid[r][c] = tile;
    }
  }

  // Tree border
  fill(T.TREE, 0, 0, COLS, 1);
  fill(T.TREE, 0, ROWS - 1, COLS, 1);
  fill(T.TREE, 0, 0, 1, ROWS);
  fill(T.TREE, COLS - 1, 0, 1, ROWS);

  // Connected roads: two main streets joined by three lanes
  fill(T.PATH, 2, 5, 26, 2);
  fill(T.PATH, 2, 14, 26, 2);
  fill(T.PATH, 7, 7, 2, 7);
  fill(T.PATH, 14, 7, 2, 7);
  fill(T.PATH, 21, 7, 2, 7);

  // Scenery
  fill(T.WATER, 10, 8, 3, 2);
  fill(T.WATER, 11, 10, 2, 1);
  fill(T.WELL, 18, 8);
  [[2, 8], [3, 8], [5, 9], [2, 10], [25, 8], [27, 9], [24, 10], [8, 2], [15, 1], [22, 2], [15, 17], [2, 17], [27, 17]]
    .forEach(([c, r]) => fill(T.TREE, c, r));
  [[4, 7], [5, 7], [17, 9], [19, 9], [18, 10], [26, 7], [25, 10], [9, 3], [16, 3], [23, 3], [12, 17], [23, 17]]
    .forEach(([c, r]) => fill(T.FLOWERS, c, r));
  fill(T.FENCE, 3, 17, 5, 1);
  fill(T.FENCE, 17, 17, 4, 1);
  fill(T.CROPS, 8, 17, 3, 2);
  fill(T.CROPS, 24, 17, 3, 2);

  // Every building is 4x3 tiles with its door on the bottom edge, facing a road.
  const buildings = [
    { id: 'bakery',  name: 'Bakery',      x: 2,  y: 2,  wall: '#f0d9a8', roof: '#b5522f' },
    { id: 'post',    name: 'Post Office', x: 10, y: 2,  wall: '#efe6d2', roof: '#a8322f' },
    { id: 'library', name: 'Library',     x: 17, y: 2,  wall: '#d8cfe8', roof: '#584a86' },
    { id: 'clinic',  name: 'Clinic',      x: 24, y: 2,  wall: '#e8f0ee', roof: '#2f7d7a' },
    { id: 'smithy',  name: 'Smithy',      x: 2,  y: 11, wall: '#c9bfb2', roof: '#4d4a52' },
    { id: 'florist', name: 'Florist',     x: 10, y: 11, wall: '#f8dbe2', roof: '#b04a78' },
    { id: 'school',  name: 'School',      x: 17, y: 11, wall: '#f3e7b4', roof: '#3f6ea8' },
    { id: 'mill',    name: 'Mill',        x: 24, y: 11, wall: '#dfc9a0', roof: '#6d7a35' },
  ];

  const byId = {};
  for (const b of buildings) {
    b.w = 4;
    b.h = 3;
    b.door = { x: (b.x + 2) * TILE, y: (b.y + b.h) * TILE };
    fill(T.BUILDING, b.x, b.y, b.w, b.h);
    byId[b.id] = b;
  }

  function tileAt(px, py) {
    const c = Math.floor(px / TILE);
    const r = Math.floor(py / TILE);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return T.TREE;
    return grid[r][c];
  }

  // True if the rectangle overlaps any solid tile (rectangle must be smaller than a tile).
  function collides(x, y, w, h) {
    const right = x + w - 0.01;
    const bottom = y + h - 0.01;
    return [[x, y], [right, y], [x, bottom], [right, bottom]]
      .some(([px, py]) => SOLID.has(tileAt(px, py)));
  }

  root.Village = { TILE, COLS, ROWS, T, grid, buildings, byId, tileAt, collides };
})(typeof window !== 'undefined' ? window : globalThis);
