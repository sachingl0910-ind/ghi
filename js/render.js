// All canvas drawing. The static village is painted once and reused each frame.
(function () {
  const { TILE, COLS, ROWS, T, grid, buildings } = window.Village;

  function rect(g, color, x, y, w, h) {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  }

  function circle(g, color, x, y, r) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  function drawTile(g, c, r) {
    const x = c * TILE;
    const y = r * TILE;
    const tile = grid[r][c];
    const seed = (c * 37 + r * 91) % 17;

    rect(g, (c + r) % 2 ? '#7fb65a' : '#84bb5f', x, y, TILE, TILE);
    if (seed < 6) rect(g, '#6fa64c', x + seed * 4 + 3, y + ((seed * 7) % 24) + 3, 2, 5);

    if (tile === T.PATH) {
      rect(g, '#d9bd85', x, y, TILE, TILE);
      rect(g, '#c6a76e', x + (seed % 5) * 5 + 3, y + (seed % 4) * 6 + 4, 4, 3);
      rect(g, '#e6cf9d', x + (seed % 3) * 8 + 8, y + (seed % 6) * 3 + 12, 3, 3);
    } else if (tile === T.WATER) {
      rect(g, '#4f97c4', x, y, TILE, TILE);
      rect(g, '#8ec4e2', x + 5 + (seed % 8), y + 9, 12, 2);
      rect(g, '#8ec4e2', x + 12 - (seed % 6), y + 22, 9, 2);
    } else if (tile === T.TREE) {
      rect(g, '#6b4a2b', x + 13, y + 20, 6, 10);
      circle(g, '#2f6b3a', x + 16, y + 14, 13);
      circle(g, '#3f8448', x + 12, y + 11, 7);
    } else if (tile === T.FENCE) {
      rect(g, '#8a6238', x, y + 12, TILE, 4);
      rect(g, '#8a6238', x, y + 21, TILE, 4);
      rect(g, '#a5794a', x + 4, y + 6, 5, 22);
      rect(g, '#a5794a', x + 21, y + 6, 5, 22);
    } else if (tile === T.FLOWERS) {
      const colors = ['#f6e05e', '#f08aa8', '#fff', '#c792ea'];
      [[8, 9], [22, 7], [14, 20], [25, 23], [6, 25]].forEach(([dx, dy], i) => {
        circle(g, colors[(i + seed) % 4], x + dx, y + dy, 3);
        circle(g, '#d98e1f', x + dx, y + dy, 1);
      });
    } else if (tile === T.CROPS) {
      rect(g, '#9a7145', x, y, TILE, TILE);
      for (let i = 5; i < TILE; i += 11) {
        for (let j = 6; j < TILE; j += 11) circle(g, '#5f9e3f', x + i, y + j, 3);
      }
    } else if (tile === T.WELL) {
      circle(g, '#8d8d93', x + 16, y + 18, 13);
      circle(g, '#24485e', x + 16, y + 18, 8);
      rect(g, '#6b4a2b', x + 4, y + 2, 3, 17);
      rect(g, '#6b4a2b', x + 25, y + 2, 3, 17);
      rect(g, '#a8432f', x + 2, y, 28, 5);
    }
  }

  function drawBuilding(g, b) {
    const x = b.x * TILE;
    const y = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;

    rect(g, 'rgba(0,0,0,0.18)', x + 6, y + 8, w, h - 6);
    rect(g, b.wall, x + 4, y + 36, w - 8, h - 36);

    g.fillStyle = b.roof;
    g.beginPath();
    g.moveTo(x, y + 42);
    g.lineTo(x + 18, y + 2);
    g.lineTo(x + w - 18, y + 2);
    g.lineTo(x + w, y + 42);
    g.closePath();
    g.fill();

    // Name sign on the roof
    rect(g, '#5a3f26', x + 14, y + 13, w - 28, 19);
    rect(g, '#f6e8c4', x + 16, y + 15, w - 32, 15);
    g.fillStyle = '#3b2a18';
    g.font = 'bold 12px "Trebuchet MS", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(b.name, x + w / 2, y + 23);

    // Door and windows
    rect(g, '#5a3a22', b.door.x - 12, b.door.y - 36, 24, 36);
    rect(g, '#7a5232', b.door.x - 9, b.door.y - 33, 18, 33);
    circle(g, '#f2c94c', b.door.x + 5, b.door.y - 17, 2);
    for (const wx of [x + 18, x + w - 40]) {
      rect(g, '#5a3f26', wx, y + 52, 22, 22);
      rect(g, '#bfe3f2', wx + 2, y + 54, 18, 18);
      rect(g, '#5a3f26', wx + 10, y + 54, 2, 18);
      rect(g, '#5a3f26', wx + 2, y + 62, 18, 2);
    }
  }

  function createBackground() {
    const canvas = document.createElement('canvas');
    canvas.width = COLS * TILE;
    canvas.height = ROWS * TILE;
    const g = canvas.getContext('2d');
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) drawTile(g, c, r);
    }
    buildings.forEach((b) => drawBuilding(g, b));
    return canvas;
  }

  function envelope(g, x, y, scale = 1) {
    const w = 18 * scale;
    const h = 12 * scale;
    rect(g, '#fffdf4', x - w / 2, y - h / 2, w, h);
    g.strokeStyle = '#7a5232';
    g.lineWidth = 1.5;
    g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.beginPath();
    g.moveTo(x - w / 2, y - h / 2);
    g.lineTo(x, y + 1);
    g.lineTo(x + w / 2, y - h / 2);
    g.stroke();
    circle(g, '#c0392b', x, y + 1, 2 * scale);
  }

  // Bouncing marker and doorstep ring over the current destination.
  function marker(g, door, time, isDelivery) {
    const color = isDelivery ? '#e8532f' : '#f2b632';
    const pulse = (time * 1.4) % 1;

    g.strokeStyle = color;
    g.lineWidth = 3;
    g.globalAlpha = 1 - pulse;
    g.beginPath();
    g.ellipse(door.x, door.y + 12, 12 + pulse * 22, 6 + pulse * 10, 0, 0, Math.PI * 2);
    g.stroke();
    g.globalAlpha = 1;

    const y = door.y - 58 + Math.sin(time * 5) * 5;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(door.x - 8, y + 11);
    g.lineTo(door.x + 8, y + 11);
    g.lineTo(door.x, y + 22);
    g.fill();
    circle(g, color, door.x, y, 16);
    if (isDelivery) {
      envelope(g, door.x, y);
    } else {
      g.fillStyle = '#3b2a18';
      g.font = 'bold 20px "Trebuchet MS", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('!', door.x, y + 1);
    }
  }

  // Arrow circling the messenger, pointing at the destination.
  function compass(g, player, door, isDelivery) {
    const dx = door.x - player.x;
    const dy = door.y + 10 - player.y;
    if (Math.hypot(dx, dy) < 90) return;
    const angle = Math.atan2(dy, dx);
    g.save();
    g.translate(player.x + Math.cos(angle) * 32, player.y - 12 + Math.sin(angle) * 32);
    g.rotate(angle);
    g.fillStyle = isDelivery ? '#e8532f' : '#f2b632';
    g.strokeStyle = '#3b2a18';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(9, 0);
    g.lineTo(-5, -7);
    g.lineTo(-2, 0);
    g.lineTo(-5, 7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }

  // player.x / player.y is the centre of the messenger's feet.
  function messenger(g, player, carrying) {
    const { x, y, facing, step, moving } = player;
    const swing = moving ? Math.sin(step) * 4 : 0;

    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.ellipse(x, y + 1, 11, 5, 0, 0, Math.PI * 2);
    g.fill();

    rect(g, '#3b2f4a', x - 7, y - 9 + Math.max(0, swing), 5, 9 - Math.abs(swing) / 2);
    rect(g, '#3b2f4a', x + 2, y - 9 + Math.max(0, -swing), 5, 9 - Math.abs(swing) / 2);
    rect(g, '#2f6fb0', x - 9, y - 23, 18, 15);
    circle(g, '#f1c9a0', x, y - 29, 8);
    rect(g, '#a8322f', x - 9, y - 39, 18, 7);

    if (facing === 'down') {
      rect(g, '#a8322f', x - 6, y - 33, 12, 3);
      rect(g, '#2b1d10', x - 4, y - 29, 2, 3);
      rect(g, '#2b1d10', x + 2, y - 29, 2, 3);
    } else if (facing === 'left' || facing === 'right') {
      const side = facing === 'left' ? -1 : 1;
      rect(g, '#a8322f', side < 0 ? x - 13 : x + 5, y - 34, 8, 3);
      rect(g, '#2b1d10', x + side * 4 - 1, y - 29, 2, 3);
    }

    // Satchel
    const bag = facing === 'left' ? 2 : -12;
    rect(g, '#8a5a2b', x + bag, y - 17, 10, 10);
    if (carrying) envelope(g, x + bag + 5, y - 19, 0.7);
  }

  window.Render = { createBackground, marker, compass, messenger };
})();
