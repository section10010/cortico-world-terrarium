/*! Static scenes from terrarium-renderer 0.1.5.
MIT License

Copyright (c) 2026 zhiyuHD

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
Local compatibility change: optional soilPresentation / soil.color. */

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/canvas-polyfills.js
function cornerRadii(radii) {
  const corner = (value) => typeof value === "number" ? [value, value] : [value.x ?? 0, value.y ?? 0];
  const values = radii === void 0 ? [0] : Array.isArray(radii) ? radii.slice(0, 4) : [radii];
  if (!values.length)
    values.push(0);
  const [a, b, c, d] = values.map(corner);
  return values.length === 1 ? [a, a, a, a] : values.length === 2 ? [a, b, a, b] : values.length === 3 ? [a, b, c, b] : [a, b, c, d];
}
function roundRect(x, y, width, height, radii) {
  const clamp = ([rx, ry]) => [Math.max(0, rx), Math.max(0, ry)];
  let [tl, tr, br, bl] = cornerRadii(radii).map(clamp);
  const scale = Math.max(0, Math.min(width === 0 ? 1 : width / (tl[0] + tr[0]), width === 0 ? 1 : width / (bl[0] + br[0]), height === 0 ? 1 : height / (tl[1] + bl[1]), height === 0 ? 1 : height / (tr[1] + br[1]), 1));
  if (scale < 1) {
    tl = [tl[0] * scale, tl[1] * scale];
    tr = [tr[0] * scale, tr[1] * scale];
    br = [br[0] * scale, br[1] * scale];
    bl = [bl[0] * scale, bl[1] * scale];
  }
  this.moveTo(x + tl[0], y);
  this.lineTo(x + width - tr[0], y);
  this.arcTo(x + width, y, x + width, y + tr[1], tr[1]);
  this.lineTo(x + width, y + height - br[1]);
  this.arcTo(x + width, y + height, x + width - br[0], y + height, br[0]);
  this.lineTo(x + bl[0], y + height);
  this.arcTo(x, y + height, x, y + height - bl[1], bl[1]);
  this.lineTo(x, y + tl[1]);
  this.arcTo(x, y, x + tl[0], y, tl[0]);
  this.closePath();
}
var installed = false;
function installCanvasPolyfills() {
  if (installed || typeof CanvasRenderingContext2D === "undefined")
    return;
  const prototype = CanvasRenderingContext2D.prototype;
  if (!prototype.roundRect)
    prototype.roundRect = roundRect;
  installed = true;
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/geometry.js
var LAND_SURFACE = { x: 84, y: 204, width: 632, height: 216 };
var WATER_SURFACE = { x: 90, y: 128, width: 620, height: 286 };
function cellPosition(surface, x, y, size) {
  return { x: surface.x + (x + 0.5) * surface.width / size, y: surface.y + (y + 0.5) * surface.height / size };
}
function plotPosition(x, y, size = 5) {
  return cellPosition(LAND_SURFACE, x, y, size);
}
function residentScale(size) {
  return 5 / size;
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/types.js
function sceneSize(scene) {
  return scene.gridSize ?? 5;
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/plant-appearance.js
function blend(from, to, amount) {
  const color = (hex, offset) => Number.parseInt(hex.slice(offset, offset + 2), 16);
  return "#" + [1, 3, 5].map((offset) => Math.round(color(from, offset) * (1 - amount) + color(to, offset) * amount).toString(16).padStart(2, "0")).join("");
}
function plantAppearance(plant, night = false) {
  const stress = 1 - (plant.health ?? 100) / 100;
  const yellow = Math.min(1, stress / 0.65), brown = Math.max(0, (stress - 0.6) / 0.4);
  const age = (healthy, faded) => blend(blend(healthy, faded, yellow), "#826345", brown);
  return {
    leaf: age(night ? "#527d59" : "#65a96a", night ? "#a49b55" : "#c6b258"),
    youngLeaf: age(night ? "#65936a" : "#85bf7e", night ? "#b1a569" : "#d2c47d"),
    stem: age(night ? "#456743" : "#417e4c", "#94834e"),
    vein: age(night ? "#88aa7d" : "#c0d69b", "#e3d0a0"),
    wilt: Math.min(1, (plant.dry ? 0.55 : 0) + stress * 0.5),
    damage: plant.leafDamage ?? 0,
    spots: stress > 0.2 ? Math.min(4, Math.ceil((stress - 0.2) * 5)) : 0
  };
}
function drawLeaf(g, appearance, x, y, rx, ry, angle, index, shape = "oval") {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const outline = () => {
    g.beginPath();
    if (shape === "oval")
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    else {
      g.moveTo(-rx, 0);
      g.bezierCurveTo(-rx * 0.4, -ry * 1.4, rx * 0.65, -ry, rx, 0);
      g.quadraticCurveTo(-rx * 0.1, ry * 1.45, -rx, 0);
      g.closePath();
    }
  };
  outline();
  const holes = Math.max(0, Math.min(3, Math.ceil(appearance.damage / 30) - index % 3));
  if (holes) {
    g.clip();
    outline();
    for (let i = 0; i < holes; i++) {
      const hx = rx * [-0.25, 0.22, 0.82][i], hy = ry * [0.16, -0.2, 0.25][i];
      const radius = Math.min(rx, ry) * (0.2 + appearance.damage / 700);
      g.moveTo(hx + radius, hy);
      g.arc(hx, hy, radius, 0, Math.PI * 2);
    }
  }
  g.fillStyle = index % 2 ? appearance.leaf : appearance.youngLeaf;
  g.fill("evenodd");
  if (holes || appearance.spots)
    g.clip("evenodd");
  g.strokeStyle = appearance.vein;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(-rx * 0.7, 0);
  g.quadraticCurveTo(0, -ry * 0.12, rx * 0.65, 0);
  g.stroke();
  for (let i = 0; i < appearance.spots; i++) {
    g.fillStyle = i % 2 ? "#8e794b" : "#d3bb68";
    g.beginPath();
    g.ellipse(rx * [-0.38, 0.35, -0.05, 0.5][i], ry * [0.35, -0.3, -0.45, 0.25][i], Math.max(1, rx * 0.12), Math.max(0.8, ry * 0.18), i * 0.7, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/garden.js
function drawGardenPlant(g, p, x, base, night, flowersOnly) {
  if (flowersOnly)
    return false;
  if (!["tomato", "strawberry", "mushroom", "fern", "clover", "moss", "basil", "bean", "watermelon", "melon", "wheat"].includes(p.species))
    return false;
  const a = plantAppearance(p, night), h = 16 + p.stage * 17;
  g.save();
  g.translate(x, base);
  g.lineCap = "round";
  g.strokeStyle = a.stem;
  g.lineWidth = 2.5;
  if (p.species === "mushroom") {
    if (!flowersOnly)
      for (const [dx, scale] of [[-12, 0.65], [8, 1], [20, 0.5]]) {
        g.save();
        g.translate(dx, 0);
        g.scale(scale, scale);
        g.fillStyle = "#ead8b8";
        g.beginPath();
        g.roundRect(-4, -h, 8, h, 4);
        g.fill();
        g.fillStyle = (p.health ?? 100) < 40 ? "#a18b65" : "#b96f49";
        g.beginPath();
        g.ellipse(0, -h, 19, 12, 0, Math.PI, Math.PI * 2);
        g.quadraticCurveTo(0, -h + 7, -19, -h);
        g.fill();
        g.restore();
      }
  } else if (p.species === "moss") {
    if (!flowersOnly)
      for (let i = 0; i < 9 + p.stage * 3; i++) {
        g.fillStyle = i % 2 ? a.leaf : a.youngLeaf;
        g.beginPath();
        g.ellipse((i % 6 - 2.5) * 8, -Math.floor(i / 6) * 6, 7, 6, 0, 0, Math.PI * 2);
        g.fill();
      }
  } else if (p.species === "fern") {
    if (!flowersOnly)
      for (const side of [-1, 0, 1]) {
        const top = -h * (side ? 0.75 : 1), end = side * 24;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(end, top * 0.5, end, top);
        g.stroke();
        for (let i = 1; i < 6 + p.stage; i++) {
          const t = i / (6 + p.stage);
          for (const d of [-1, 1])
            drawLeaf(g, a, end * t + d * (12 * (1 - t) + 3), top * t, 12 * (1 - t) + 4, 3, -d * 0.5, i, "pointed");
        }
      }
  } else if (p.species === "strawberry" || p.species === "clover") {
    for (let i = 0; i < 3 + p.stage; i++) {
      const dx = (i % 3 - 1) * 17, dy = -12 - Math.floor(i / 3) * 14;
      if (!flowersOnly) {
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(dx, dy);
        g.stroke();
        for (const angle of [-0.8, 0, 0.8])
          drawLeaf(g, a, dx + Math.sin(angle) * 8, dy - 6, 8, p.species === "clover" ? 7 : 5, angle, i);
      }
      if (p.species === "strawberry" && p.fruitReady && i % 2 === 0) {
        g.fillStyle = "#e7685a";
        g.beginPath();
        g.moveTo(dx - 5, dy + 7);
        g.bezierCurveTo(dx - 10, dy + 14, dx, dy + 25, dx, dy + 22);
        g.bezierCurveTo(dx, dy + 25, dx + 10, dy + 14, dx + 5, dy + 7);
        g.fill();
        g.fillStyle = "#ffe2a4";
        for (const [sx, sy] of [[-2, 12], [2, 15], [0, 19]]) {
          g.beginPath();
          g.arc(dx + sx, dy + sy, 0.8, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  } else if (p.species === "wheat") {
    const ripe = !!p.fruitReady, stalks = 3 + p.stage, spread = 14 + p.stage * 4, ear = 5 + p.stage * 4;
    for (let i = 0; i < 2 + p.stage; i++) {
      const side = i % 2 ? -1 : 1, dx = side * (7 + i * 3.5), top = -h * (0.55 + i % 3 * 0.12);
      g.strokeStyle = i % 2 ? a.leaf : a.youngLeaf;
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(dx * 0.25, 0);
      g.quadraticCurveTo(dx * 0.6, top * 0.55, dx * 0.8, top);
      g.stroke();
    }
    for (let i = 0; i < stalks; i++) {
      const dx = stalks < 2 ? 0 : (i / (stalks - 1) - 0.5) * spread, top = -h - i % 2 * 4 - Math.abs(dx) * 0.12;
      g.strokeStyle = a.stem;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(dx * 0.3, 0);
      g.quadraticCurveTo(dx * 0.8, top * 0.55, dx, top);
      g.stroke();
      if (p.stage < 2)
        continue;
      const gold = ripe ? night ? "#d5a04b" : "#e7b04c" : night ? "#b39a5f" : "#d5bb78";
      g.strokeStyle = gold;
      g.fillStyle = gold;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(dx, top + 2);
      g.lineTo(dx, top - ear);
      g.stroke();
      for (let j = 0; j < Math.round(ear / 3); j++) {
        const y = top - j * 2.7;
        for (const side of [-1, 1]) {
          g.beginPath();
          g.ellipse(dx + side * 1.8, y, 1.7, 2.3, side * 0.35, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.strokeStyle = ripe ? night ? "#c99a55" : "#e3b664" : night ? "#a79468" : "#c7b887";
      g.lineWidth = 0.6;
      for (let j = 0; j < 4; j++) {
        const y = top - j * ear * 0.24;
        g.beginPath();
        g.moveTo(dx, y);
        g.lineTo(dx + (j % 2 ? 2.8 : -2.8), y - ear * 0.24);
        g.stroke();
      }
    }
  } else if (p.species === "watermelon" || p.species === "melon") {
    const watermelon = p.species === "watermelon", ripe = !!p.fruitReady, low = 7 + p.stage * 5;
    const lobed = (lx, ly, r, angle, index) => {
      g.save();
      g.translate(lx, ly);
      g.rotate(angle);
      g.fillStyle = index % 2 ? a.leaf : a.youngLeaf;
      for (const [ex, ey, rx, ry, tilt] of [[0, -0.38, 0.34, 0.62, 0], [-0.44, -0.02, 0.38, 0.46, -0.6], [0.44, -0.02, 0.38, 0.46, 0.6], [0, 0.26, 0.24, 0.34, 0]]) {
        g.beginPath();
        g.ellipse(ex * r, ey * r, rx * r, ry * r, tilt, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = a.vein;
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(0, r * 0.55);
      g.lineTo(0, -r * 0.8);
      g.stroke();
      g.restore();
    };
    const leaf = (lx, ly, r, angle, index) => {
      if (watermelon)
        lobed(lx, ly, r, angle, index);
      else
        drawLeaf(g, a, lx, ly, r, r * 0.92, angle, index, "oval");
    };
    const reach = (watermelon ? 15 : 11) + p.stage * 4;
    for (const side of [-1, 1]) {
      const end = side * reach, rise = low * 0.7, count = 1 + p.stage;
      g.strokeStyle = a.stem;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(end * 0.45, -rise * 0.55, end, -rise);
      g.stroke();
      for (let i = 0; i < count; i++) {
        const t = (i + 1) / (count + 1);
        leaf(end * t, -rise * t - 3, 6 + p.stage * 0.8, side * (0.3 + i * 0.14), i);
      }
    }
    g.strokeStyle = a.stem;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(3, -low * 0.55, 0, -low);
    g.stroke();
    leaf(0, -low - 3, 5.5 + p.stage * 0.8, -0.15, p.stage);
    if (p.stage >= 2) {
      const grow = p.stage - 2, rx = (watermelon ? 15 : 10) + grow * 2 + (ripe ? 2 : 0), ry = rx * (watermelon ? 0.68 : 0.9), cy = -ry - 1;
      g.fillStyle = "rgba(30,28,23,.18)";
      g.beginPath();
      g.ellipse(0, -1, rx + 2, 3, 0, 0, Math.PI * 2);
      g.fill();
      if (watermelon) {
        g.fillStyle = night ? "#426b4a" : "#5f9a58";
        g.beginPath();
        g.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
        g.save();
        g.beginPath();
        g.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
        g.clip();
        g.strokeStyle = night ? "#2f5138" : "#417643";
        g.lineWidth = 2.2;
        for (let i = -2; i <= 2; i++) {
          const sx = i * rx * 0.42;
          g.beginPath();
          g.moveTo(sx * 0.55, cy - ry);
          g.quadraticCurveTo(sx * 1.15, cy, sx * 0.55, cy + ry);
          g.stroke();
        }
        if (ripe) {
          g.fillStyle = night ? "#b8c48f" : "#e3e6b9";
          g.beginPath();
          g.ellipse(-rx * 0.26, cy + ry * 0.1, rx * 0.34, ry * 0.3, -0.25, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        g.strokeStyle = night ? "#aab68d" : "#cbd5a5";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(0, cy - ry + 2);
        g.quadraticCurveTo(-3, cy - ry - 4, -1, cy - ry - 6);
        g.stroke();
      } else {
        g.fillStyle = ripe ? night ? "#d9c98d" : "#f2e4a9" : night ? "#bdb184" : "#e2d29b";
        g.beginPath();
        g.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
        g.save();
        g.beginPath();
        g.ellipse(0, cy, rx, ry, 0, 0, Math.PI * 2);
        g.clip();
        g.strokeStyle = ripe ? night ? "#b6a87a" : "#d7c794" : night ? "#a99d79" : "#cbbd8d";
        g.lineWidth = 0.7;
        for (const f of [-0.5, 0.05, 0.6]) {
          g.beginPath();
          g.moveTo(rx * f, cy - ry);
          g.quadraticCurveTo(rx * f * 1.5, cy, rx * f * 0.8, cy + ry);
          g.stroke();
        }
        for (const dy of [-0.4, 0, 0.4]) {
          g.beginPath();
          g.ellipse(0, cy + ry * dy, rx * 0.92, ry * 0.25, 0, 0, Math.PI);
          g.stroke();
        }
        g.restore();
        g.strokeStyle = night ? "#b3ac8a" : "#d5cba6";
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(0, cy - ry + 2);
        g.quadraticCurveTo(2, cy - ry - 4, 0, cy - ry - 6);
        g.stroke();
      }
    }
  } else {
    if (!flowersOnly) {
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(7, -h * 0.5, 0, -h);
      g.stroke();
      for (let i = 0; i < 3 + p.stage; i++) {
        const side = i % 2 ? -1 : 1;
        drawLeaf(g, a, side * 12, -8 - i * h / (4 + p.stage), p.species === "bean" ? 14 : 11, p.species === "basil" ? 9 : 5, -side * 0.5, i, p.species === "tomato" ? "pointed" : void 0);
      }
    }
    if (p.species === "tomato" && p.fruitReady)
      for (const [dx, dy] of [[-9, -h * 0.55], [11, -h * 0.8], [-5, -h]]) {
        g.fillStyle = night ? "#b95c43" : "#e5654d";
        g.beginPath();
        g.arc(dx, dy, 7, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#72914e";
        g.beginPath();
        g.ellipse(dx, dy - 6, 5, 2, 0, 0, Math.PI * 2);
        g.fill();
      }
  }
  g.restore();
  return true;
}
function drawGardenGround(g, state, size, night) {
  for (const d of state.decorations ?? []) {
    const p = plotPosition(d.x, d.y, size);
    g.fillStyle = night ? "#787b6b" : d.kind === "wood_path" ? "#bd976b" : "#c2c1a5";
    for (let i = 0; i < (d.kind === "pebbles" ? 5 : 3); i++) {
      g.beginPath();
      g.ellipse(p.x + (i % 3 - 1) * 15, p.y + Math.floor(i / 3) * 8, d.kind === "wood_path" ? 18 : 8, 4, 0.1 * i, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (const leaf of state.litter ?? []) {
    const p = plotPosition(leaf.x, leaf.y, size);
    g.fillStyle = night ? "#9c8155" : "#c9a16a";
    for (let i = 0; i < Math.min(leaf.portions, 6); i++) {
      g.beginPath();
      g.ellipse(p.x + (i % 3 - 1) * 11, p.y + 4 + Math.floor(i / 3) * 6, 5, 2, i * 0.7, 0, Math.PI * 2);
      g.fill();
    }
  }
}
function drawDecomposer(g, species, x, y, night) {
  g.save();
  g.translate(x, y);
  g.fillStyle = night ? "#b7aa8f" : "#d9c8a5";
  g.beginPath();
  g.ellipse(0, 3, 13, 4, 0, 0, Math.PI * 2);
  g.fill();
  if (species === "snail") {
    g.fillStyle = "#b58c64";
    g.beginPath();
    g.arc(-2, -3, 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#e3c493";
    g.lineWidth = 1.5;
    g.beginPath();
    for (let i = 0; i < 45; i++) {
      const a = i * 0.2, r = i * 0.13;
      g.lineTo(-2 + Math.cos(a) * r, -3 + Math.sin(a) * r);
    }
    g.stroke();
    g.strokeStyle = "#907558";
    for (const dx of [7, 11]) {
      g.beginPath();
      g.moveTo(dx, 1);
      g.lineTo(dx + 1, -6);
      g.stroke();
    }
  } else {
    g.fillStyle = "#8a9b9e";
    g.beginPath();
    g.ellipse(0, -1, 11, 7, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#cad2c7";
    for (let dx = -6; dx <= 6; dx += 3) {
      g.beginPath();
      g.moveTo(dx, -6);
      g.lineTo(dx, 4);
      g.stroke();
    }
  }
  g.restore();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/pots.js
var finishes = {
  clay: { body: "#bc7350", rim: "#e3a47a", motif: "lines" },
  porcelain: { body: "#79aaa0", rim: "#b8d8c8", motif: "leaf" },
  spring: { body: "#b4b968", rim: "#e1df9a", motif: "sun" },
  slow: { body: "#b99bba", rim: "#dfc4dc", motif: "rings" },
  still: { body: "#819eb7", rim: "#c1dce2", motif: "pause" },
  reservoir: { body: "#5c9da8", rim: "#9dcdd0", motif: "drop" },
  drainage: { body: "#b59a72", rim: "#dfc6a0", motif: "dots" },
  shade: { body: "#647e69", rim: "#b0bea0", motif: "leaf" },
  sun: { body: "#d2a75a", rim: "#f1d596", motif: "sun" },
  healing: { body: "#ad7c8c", rim: "#e2b7bc", motif: "cross" }
};
function drawPot(g, pot, x, y, scale, night) {
  const f = finishes[pot.kind];
  if (!f)
    return;
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.fillStyle = "#222a252b";
  g.beginPath();
  g.ellipse(0, 10, 24, 7, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = night ? 0.8 : 1;
  g.fillStyle = f.body;
  g.beginPath();
  g.moveTo(-23, -4);
  g.lineTo(-17, 20);
  g.quadraticCurveTo(0, 27, 17, 20);
  g.lineTo(23, -4);
  g.closePath();
  g.fill();
  g.fillStyle = f.rim;
  g.beginPath();
  g.roundRect(-26, -9, 52, 11, 4);
  g.fill();
  g.fillStyle = "#594637";
  g.beginPath();
  g.ellipse(0, -6, 21, 3.5, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = f.rim;
  g.fillStyle = f.rim;
  g.lineWidth = 2;
  g.lineCap = "round";
  g.translate(0, 11);
  g.beginPath();
  switch (f.motif) {
    case "pause":
      g.moveTo(-4, -5);
      g.lineTo(-4, 5);
      g.moveTo(4, -5);
      g.lineTo(4, 5);
      break;
    case "cross":
      g.moveTo(-5, 0);
      g.lineTo(5, 0);
      g.moveTo(0, -5);
      g.lineTo(0, 5);
      break;
    case "leaf":
      g.moveTo(-6, 4);
      g.quadraticCurveTo(-7, -8, 7, -5);
      g.quadraticCurveTo(8, 5, -6, 4);
      g.moveTo(-5, 3);
      g.lineTo(4, -3);
      break;
    case "drop":
      g.moveTo(0, -7);
      g.bezierCurveTo(-11, 3, -3, 8, 0, 6);
      g.bezierCurveTo(5, 6, 8, 1, 0, -7);
      break;
    case "sun":
      g.arc(0, 0, 4, 0, Math.PI * 2);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        g.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
        g.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
      }
      break;
    case "rings":
      g.ellipse(0, 0, 8, 3, -0.5, 0, Math.PI * 2);
      g.moveTo(4, 0);
      g.ellipse(0, 0, 4, 6, -0.5, 0, Math.PI * 2);
      break;
    case "dots":
      for (const dx of [-8, 0, 8]) {
        g.moveTo(dx + 1.5, 0);
        g.arc(dx, 0, 1.5, 0, Math.PI * 2);
      }
      break;
    default:
      g.moveTo(-13, -2);
      g.lineTo(13, -2);
      g.moveTo(-11, 4);
      g.lineTo(11, 4);
  }
  g.stroke();
  g.restore();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/pollinators.js
function drawMeadowPlant(g, plant, x, base, night, flowersOnly = false) {
  if (plant.species !== "daisy" && plant.species !== "lavender")
    return false;
  const appearance = plantAppearance(plant, night), height = 15 + plant.stage * 17;
  g.save();
  g.translate(x, base);
  g.lineCap = "round";
  for (const side of plant.stage > 1 ? [-1, 0, 1] : [0]) {
    const tx = side * 15, top = -height + Math.abs(side) * 12;
    if (!flowersOnly) {
      g.strokeStyle = appearance.stem;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(tx * 0.6, top * 0.5, tx, top);
      g.stroke();
      for (const direction of [-1, 1])
        drawLeaf(g, appearance, tx * 0.5 + direction * 8, top * 0.5 + appearance.wilt * 6, plant.species === "lavender" ? 10 : 12, plant.species === "lavender" ? 2 : 4, direction * -0.5, side + direction + 3, "pointed");
    }
    if (!plant.flower)
      continue;
    if (plant.species === "daisy") {
      if (plant.flower === "bloom") {
        for (let i = 0; i < 12; i++) {
          const angle = i * Math.PI / 6;
          g.fillStyle = night ? "#d5ddd4" : i % 2 ? "#fffdf0" : "#e5efe8";
          g.beginPath();
          g.ellipse(tx + Math.cos(angle) * 9, top + Math.sin(angle) * 9, 7, 2.6, angle, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = "#e4b34d";
        g.beginPath();
        g.arc(tx, top, 5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#f8d678";
        g.beginPath();
        g.arc(tx - 1, top - 1, 2, 0, Math.PI * 2);
        g.fill();
      } else {
        g.fillStyle = "#96b77c";
        g.beginPath();
        g.ellipse(tx, top, 4, 7, -0.2, 0, Math.PI * 2);
        g.fill();
      }
    } else {
      for (let row = 0; row < (plant.flower === "bloom" ? 6 : 3); row++)
        for (const direction of [-1, 1]) {
          g.fillStyle = plant.flower === "bud" ? "#9c96b8" : row % 2 ? "#c6b4e9" : "#9275bb";
          g.beginPath();
          g.ellipse(tx + direction * (3.5 - row * 0.3), top - row * 4, 3, 3.6, direction * 0.65, 0, Math.PI * 2);
          g.fill();
        }
    }
  }
  g.restore();
  return true;
}
function drawPollinator(g, species, x, y, night) {
  g.save();
  g.translate(x, y);
  if (species === "butterfly") {
    for (const side of [-1, 1]) {
      g.fillStyle = night ? "#ba937b" : "#e6a06d";
      g.strokeStyle = "#65575e";
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(side * 11, -6, 12, 15, side * 0.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = night ? "#9c9eb2" : "#a6bfdb";
      g.beginPath();
      g.ellipse(side * 10, 10, 10, 10, -side * 0.4, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = "#f9dfad";
      g.beginPath();
      g.arc(side * 14, -7, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#68566a";
      g.beginPath();
      g.arc(side * 14, -7, 2, 0, Math.PI * 2);
      g.fill();
    }
  } else {
    g.fillStyle = "#e0f0edcf";
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(side * 8, -5, 8, 5, -side * 0.6, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = night ? "#bc995a" : "#e9bf63";
    g.beginPath();
    g.ellipse(0, 4, 7, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.beginPath();
    g.ellipse(0, 4, 7, 10, 0, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = "#625647";
    g.fillRect(-8, 0, 16, 3);
    g.fillRect(-8, 7, 16, 3);
    g.restore();
  }
  g.fillStyle = "#4e4a46";
  g.beginPath();
  g.ellipse(0, species === "bee" ? -7 : 2, species === "bee" ? 5 : 2.5, species === "bee" ? 5 : 14, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#4e4a46";
  g.lineWidth = 1;
  for (const side of [-1, 1]) {
    g.beginPath();
    g.moveTo(side, -10);
    g.quadraticCurveTo(side * 3, -18, side * 6, -18);
    g.stroke();
  }
  g.restore();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/neighbors.js
function drawNeighborPlant(g, plant, x, base, night, flowersOnly = false) {
  if (drawGardenPlant(g, plant, x, base, night, flowersOnly))
    return true;
  if (drawMeadowPlant(g, plant, x, base, night, flowersOnly))
    return true;
  if (plant.species !== "sunflower" && plant.species !== "mint")
    return false;
  const height = 13 + plant.stage * 20;
  g.save();
  g.translate(x, base);
  g.lineCap = "round";
  const appearance = plantAppearance(plant, night);
  const stem = appearance.stem;
  g.strokeStyle = stem;
  g.lineWidth = 3 + plant.stage;
  if (plant.species === "sunflower") {
    if (!flowersOnly) {
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-4, -height * 0.5, 0, -height);
      g.stroke();
      for (let i = 0; i <= plant.stage; i++) {
        const side = i % 2 ? -1 : 1, cy = -10 - i * 15;
        drawLeaf(g, appearance, side * 17, cy - 5 + appearance.wilt * 5, 19, 11, -side * (0.35 - appearance.wilt * 0.7), i, "pointed");
      }
    }
    if (plant.seedHead) {
      g.save();
      g.translate(3, -height + 2);
      g.rotate(0.18);
      g.fillStyle = "#ad8744";
      g.beginPath();
      g.arc(0, 0, 19, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = night ? "#544737" : "#6e5036";
      g.beginPath();
      g.arc(0, 0, 15, 0, Math.PI * 2);
      g.fill();
      for (let i = 0; i < 21; i++) {
        const a = i * 2.39996, r = Math.sqrt(i / 21) * 12;
        g.save();
        g.translate(Math.cos(a) * r, Math.sin(a) * r);
        g.rotate(a);
        g.fillStyle = i % 3 ? "#d5bd80" : "#f0dca8";
        g.beginPath();
        g.ellipse(0, 0, 1.5, 2.3, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.restore();
    } else if (plant.flower) {
      g.save();
      g.translate(0, -height);
      if (plant.flower === "bud") {
        g.fillStyle = "#82a44f";
        g.beginPath();
        g.ellipse(0, 0, 9, 12, -0.15, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#b5c878";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(0, 9);
        g.lineTo(0, -10);
        g.stroke();
      } else {
        for (let ring = 0; ring < 2; ring++)
          for (let i = 0; i < 13; i++) {
            const a = i * Math.PI * 2 / 13 + ring * 0.2;
            g.fillStyle = night ? ["#bea552", "#d2b963"][ring] : ["#e7ab3b", "#f5ca59"][ring];
            g.beginPath();
            g.ellipse(Math.cos(a) * 17, Math.sin(a) * 17, 12 - ring * 2, 4.7, a, 0, Math.PI * 2);
            g.fill();
          }
        g.fillStyle = "#705036";
        g.beginPath();
        g.arc(0, 0, 12, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#b58c50";
        for (let i = 0; i < 13; i++) {
          const a = i * 2.39996, r = Math.sqrt(i / 13) * 8;
          g.beginPath();
          g.arc(Math.cos(a) * r, Math.sin(a) * r, 1, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }
  } else {
    for (const side of plant.stage > 1 ? [-1, 0, 1] : [0]) {
      const top = -height * (side ? 0.78 : 1), endX = side * 15;
      if (!flowersOnly) {
        g.strokeStyle = stem;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(endX, top * 0.4, endX, top);
        g.stroke();
        for (let level = 0; level <= plant.stage; level++)
          for (const direction of [-1, 1]) {
            const cy = -8 + top * (0.18 + level * 0.2), cx = endX * Math.min(1, cy / top * 1.3);
            const tipX = cx + direction * (13 + plant.stage * 1.5), tipY = cy - 9;
            drawLeaf(g, appearance, (cx + tipX) / 2, (cy + tipY) / 2 + appearance.wilt * 4, 10 + plant.stage, 6, -direction * (0.4 - appearance.wilt * 0.8), level + (side + 1) * 4 + (direction + 1) / 2, "pointed");
          }
      }
      if (plant.flower)
        for (let i = 0; i < 4; i++)
          for (const direction of [-1, 1]) {
            g.fillStyle = plant.flower === "bud" ? "#a79cc1" : night ? "#b8abc9" : "#d4bde5";
            g.beginPath();
            g.ellipse(endX + direction * 4, top - i * 5, 3, plant.flower === "bud" ? 3 : 2, direction * 0.4, 0, Math.PI * 2);
            g.fill();
          }
    }
  }
  g.restore();
  return true;
}
function drawLadybug(g, x, y, night) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = "#393c37";
  g.lineWidth = 1.5;
  g.lineCap = "round";
  for (const side of [-1, 1])
    for (const dy of [-5, 0, 5]) {
      g.beginPath();
      g.moveTo(side * 7, dy);
      g.lineTo(side * 12, dy + 3);
      g.stroke();
    }
  g.fillStyle = "#343d36";
  g.beginPath();
  g.ellipse(0, -7, 6, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = night ? "#b75642" : "#dc6551";
  g.beginPath();
  g.ellipse(0, 1, 10, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#813f35";
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(0, -8);
  g.lineTo(0, 10);
  g.stroke();
  g.fillStyle = "#343d36";
  for (const [dx, dy, r] of [[-4, -2, 2], [4, -2, 2], [-5, 4, 2.2], [5, 4, 2.2], [0, 7, 1.6]]) {
    g.beginPath();
    g.arc(dx, dy, r, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#fff0d3";
  g.beginPath();
  g.ellipse(-4, -4, 2, 3, 0.6, 0, Math.PI * 2);
  g.fill();
  for (const dx of [-2.5, 2.5]) {
    g.beginPath();
    g.arc(dx, -9, 1.2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/flowers.js
function drawPlantFlowers(g, plant, x, y, night) {
  const stage = plant.flower;
  if (!stage && !plant.seedHead)
    return;
  if (drawNeighborPlant(g, { ...plant, stage: 3, dry: false }, x, y + 73, night, true))
    return;
  g.save();
  g.translate(x, y);
  g.lineCap = "round";
  const stem = (tx, ty) => {
    g.strokeStyle = "#568451";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 8);
    g.quadraticCurveTo(tx * 0.35, ty * 0.6, tx, ty);
    g.stroke();
  };
  const petal = (px, py, rx, ry, angle, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(px, py, rx, ry, angle, 0, Math.PI * 2);
    g.fill();
  };
  const bud = (px, py, color) => {
    petal(px, py, 4, 7, -0.15, color);
    g.fillStyle = "#5f965a";
    g.beginPath();
    g.moveTo(px - 5, py + 3);
    g.lineTo(px, py + 7);
    g.lineTo(px + 5, py + 2);
    g.lineTo(px, py + 4);
    g.fill();
  };
  if (plant.species === "clover") {
    for (const [tx, ty, scale] of [[-16, -19, 0.8], [11, -34, 1], [29, -9, 0.7]]) {
      stem(tx, ty + 8);
      g.save();
      g.translate(tx, ty);
      g.scale(scale, scale);
      if (stage === "bud" || night)
        bud(0, 0, "#d49cb4");
      else {
        petal(0, 2, 13, 11, 0, "#c47b9a");
        for (let ring = 0; ring < 3; ring++) {
          const count = 12 - ring * 3, radius = 9 - ring * 3;
          for (let i = 0; i < count; i++) {
            const angle = i * Math.PI * 2 / count + ring * 0.4;
            petal(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.8, 2.6, 5, angle + Math.PI / 2, ["#edb4c8", "#f7cfda", "#fff0e9"][ring]);
          }
        }
      }
      g.restore();
    }
  } else if (plant.species === "basil") {
    stem(0, -49);
    for (let level = 0; level < 5; level++)
      for (const side of [-1, 1]) {
        const px = side * (8 - level), py = -7 - level * 9;
        stem(px, py + 2);
        if (stage === "bud" || night)
          bud(px, py, "#b7a8ce");
        else {
          petal(px, py, 5, 4, side * 0.6, "#c8b5de");
          petal(px + side * 2, py + 2, 5, 3, -side * 0.25, "#f8efff");
          petal(px - side, py - 2, 3, 4, side * 0.3, "#eee4f7");
          petal(px + side * 3, py + 1, 1.5, 1.5, 0, "#d3a56b");
        }
      }
    bud(0, -51, "#c3b7d4");
  } else {
    for (const [tx, ty] of [[-15, -18], [20, -32], [31, -5]]) {
      stem(tx, ty + 6);
      if (stage === "bud" || night)
        bud(tx, ty, "#d69ab1");
      else {
        petal(tx, ty - 4, 12, 10, -0.15, "#d88fac");
        petal(tx, ty - 7, 9, 7, -0.15, "#f7cbd9");
        petal(tx - 7, ty + 3, 9, 5, 0.6, "#e9a6c0");
        petal(tx + 7, ty + 3, 9, 5, -0.6, "#f0b7ce");
        petal(tx + 1, ty + 5, 5, 6, -0.2, "#fff0e9");
        petal(tx + 1, ty + 2, 2, 2, 0, "#d6ab65");
      }
    }
  }
  g.restore();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/nest-scene.js
function drawAntNest(g, x, y, night) {
  g.save();
  g.fillStyle = "rgba(35,25,18,.2)";
  g.beginPath();
  g.ellipse(x + 2, y + 5, 24, 6, 0, 0, Math.PI * 2);
  g.fill();
  const mound = g.createLinearGradient(0, y - 9, 0, y + 6);
  mound.addColorStop(0, night ? "#a08b67" : "#dfbf87");
  mound.addColorStop(1, night ? "#67543b" : "#aa7e4e");
  g.fillStyle = mound;
  g.beginPath();
  g.moveTo(x - 23, y + 2);
  g.bezierCurveTo(x - 16, y, x - 14, y - 9, x - 3, y - 8);
  g.bezierCurveTo(x + 10, y - 10, x + 16, y - 1, x + 23, y + 3);
  g.bezierCurveTo(x + 12, y + 9, x - 16, y + 8, x - 23, y + 2);
  g.fill();
  g.strokeStyle = night ? "#b09a72" : "#f0d49b";
  g.lineWidth = 1.5;
  g.beginPath();
  g.ellipse(x - 1, y - 1, 10, 4.5, -0.1, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = night ? "#1c1b18" : "#30251e";
  g.beginPath();
  g.ellipse(x - 1, y, 8.5, 3.5, -0.1, 0, Math.PI * 2);
  g.fill();
  for (let pebble = 0; pebble < 9; pebble++) {
    const angle = pebble * 2.4;
    g.fillStyle = pebble % 2 ? night ? "#7f6b4e" : "#b48955" : night ? "#af966d" : "#edce91";
    g.beginPath();
    g.ellipse(x + Math.cos(angle) * (13 + pebble % 3 * 2), y + 2 + Math.sin(angle) * 3.5, 1.5, 0.9, angle, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/scene.js
function bugPositions(bugs, positions = /* @__PURE__ */ new Map(), size = 5) {
  const groups = /* @__PURE__ */ new Map();
  for (const bug of bugs) {
    const tile = `${bug.x},${bug.y}`;
    const group = groups.get(tile) ?? [];
    group.push(bug.id);
    groups.set(tile, group);
  }
  for (const group of groups.values())
    group.sort();
  const result = /* @__PURE__ */ new Map();
  for (const bug of bugs) {
    const position = positions.get(bug.id) ?? bug;
    const group = groups.get(`${bug.x},${bug.y}`);
    const ordinal = group.indexOf(bug.id);
    const columns = Math.min(3, group.length);
    const row = Math.floor(ordinal / columns);
    const rows = Math.ceil(group.length / columns);
    const rowSize = Math.min(columns, group.length - row * columns);
    const spacing = residentScale(size);
    const plot = plotPosition(position.x, position.y, size);
    result.set(bug.id, { x: plot.x + (ordinal % columns - (rowSize - 1) / 2) * 28 * spacing, y: plot.y - 6 * spacing + (row - (rows - 1) / 2) * Math.min(19 * spacing, 24 / rows) });
  }
  return result;
}
function drawScene(canvas, state, positions = /* @__PURE__ */ new Map(), hits = []) {
  const g = canvas.getContext("2d");
  if (!g)
    return;
  const size = sceneSize(state);
  const scale = residentScale(size);
  const plot = (x, y) => plotPosition(x, y, size);
  const night = state.phase === "night";
  const sky = g.createLinearGradient(0, 0, 0, 500);
  sky.addColorStop(0, night ? "#162c47" : "#9ccbcf");
  sky.addColorStop(1, night ? "#657b80" : "#e1e9bd");
  g.fillStyle = sky;
  g.fillRect(0, 0, 800, 500);
  g.fillStyle = night ? "#e8e7ce" : "#fff1a7";
  g.beginPath();
  g.arc(680, 83, night ? 23 : 32, 0, Math.PI * 2);
  g.fill();
  if (night) {
    g.fillStyle = "#d4e0e5";
    for (const [x, y] of [[65, 67], [151, 111], [307, 68], [460, 89], [570, 49], [741, 151]]) {
      g.beginPath();
      g.arc(x, y, 2, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = night ? "#415866" : "#91af91";
  g.beginPath();
  g.ellipse(400, 453, 350, 32, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = night ? "rgba(99,136,147,.2)" : "rgba(236,255,241,.25)";
  g.beginPath();
  g.roundRect(60, 70, 680, 400, 24);
  g.fill();
  g.fillStyle = night ? "#50493e" : "#715438";
  g.beginPath();
  g.roundRect(76, 202, 648, 250, [10, 10, 20, 20]);
  g.fill();
  g.fillStyle = night ? "#756b53" : "#a7875b";
  g.beginPath();
  g.roundRect(76, 194, 648, 236, 12);
  g.fill();
  const cellWidth = LAND_SURFACE.width / size, cellHeight = LAND_SURFACE.height / size;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const center = plot(x, y);
      const cell = state.soil?.find((cell2) => cell2.x === x && cell2.y === y);
      const left = center.x - cellWidth / 2, top = center.y - cellHeight / 2;
      g.fillStyle = state.soilPresentation === "moisture" ? cell.color : `rgba(36,91,107,${(cell?.moisture ?? 0) / 230})`;
      g.fillRect(left + 1, top + 1, cellWidth - 2, cellHeight - 2);
      if (state.soilPresentation !== "moisture" && (cell?.daylight ?? 1) < 0.4) {
        g.fillStyle = "rgba(20,30,40,.18)";
        g.fillRect(left + 1, top + 1, cellWidth - 2, cellHeight - 2);
      }
      g.strokeStyle = night ? "#dce9c51c" : "#f9efd42e";
      g.lineWidth = 1;
      g.beginPath();
      g.rect(left, top, cellWidth, cellHeight);
      g.stroke();
    }
  drawGardenGround(g, state, size, night);
  for (const colony of state.nests ?? [])
    for (const nest of [colony, ...colony.entrances ?? []]) {
      const { x, y } = plot(nest.x, nest.y);
      drawAntNest(g, x, y, night);
    }
  for (const web of state.webs ?? []) {
    const { x, y } = plot(web.x, web.y);
    g.save();
    g.translate(x, y - 38);
    g.strokeStyle = night ? "#cfdfed9c" : "#fff8e5b8";
    g.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(angle) * 28, Math.sin(angle) * 28);
      g.stroke();
    }
    for (const radius of [9, 18, 27]) {
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const angle = i * Math.PI / 4;
        const px = Math.cos(angle) * radius, py = Math.sin(angle) * radius;
        if (!i)
          g.moveTo(px, py);
        else
          g.lineTo(px, py);
      }
      g.stroke();
    }
    g.restore();
  }
  for (const food of state.food ?? []) {
    const { x, y } = plot(food.x, food.y);
    g.fillStyle = "#e4b66c";
    for (let i = 0; i < Math.min(6, food.portions); i++) {
      const fx = x - 8 + i % 3 * 7, fy = y + Math.floor(i / 3) * 6;
      if (food.kind === "sunflower_seed") {
        g.fillStyle = "#645345";
        g.beginPath();
        g.ellipse(fx, fy, 2.5, 4, -0.4, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "#dfd1ad";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(fx - 1, fy - 2);
        g.lineTo(fx + 1, fy + 2);
        g.stroke();
      } else {
        g.fillStyle = "#e4b66c";
        g.beginPath();
        g.arc(fx, fy, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  for (const [index, egg] of (state.eggs ?? []).filter((egg2) => !egg2.inside).entries()) {
    const { x, y } = plot(egg.x, egg.y);
    g.fillStyle = egg.species === "ant" ? "#eee2bd" : "#dbd9b0";
    g.beginPath();
    g.ellipse(x - 12 + index % 4 * 7, y - 4, 3, 4, -0.3, 0, Math.PI * 2);
    g.fill();
  }
  for (const pot of state.economy?.pots ?? []) {
    const { x, y } = plot(pot.x, pot.y);
    drawPot(g, pot, x, y, scale, night);
  }
  for (const plant of [...state.plants].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const { x, y: base } = plot(plant.x, plant.y);
    g.save();
    g.translate(x, base);
    g.scale(scale, scale);
    g.translate(-x, -base);
    const appearance = plantAppearance(plant, night);
    if (appearance.wilt > 0) {
      g.translate(x, base);
      g.rotate(appearance.wilt * 0.16);
      g.scale(1, 1 - appearance.wilt * 0.12);
      g.translate(-x, -base);
    }
    if (drawNeighborPlant(g, plant, x, base, night)) {
      if (["clover", "basil", "bean", "tomato", "strawberry"].includes(plant.species))
        drawPlantFlowers(g, plant, x, base - 16 - plant.stage * 17, night);
      g.restore();
      continue;
    }
    const height = 13 + plant.stage * 20;
    const leaves = 1 + plant.stage * 2;
    g.strokeStyle = appearance.stem;
    g.lineWidth = 4 + plant.stage;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x, base);
    g.quadraticCurveTo(x - 8, base - height * 0.6, x, base - height);
    g.stroke();
    for (let i = 0; i < leaves; i++) {
      const side = i % 2 ? -1 : 1;
      const y = base - height * (0.35 + 0.6 * i / Math.max(1, leaves - 1));
      drawLeaf(g, appearance, x + side * (9 + plant.stage * 3), y - 7 + appearance.wilt * 6, 11 + plant.stage * 3, plant.species === "fern" ? 7 : 11, -side * (0.45 - appearance.wilt * 0.8), i);
    }
    if (plant.species === "clover" && plant.stage > 1) {
      for (const [i, dx] of [-8, 0, 8].entries())
        drawLeaf(g, appearance, x + dx, base - height, 9, 9, 0, i);
    }
    drawPlantFlowers(g, plant, x, base - height, night);
    g.restore();
  }
  for (const facility of state.facilities ?? []) {
    const { x, y } = plot(facility.x, facility.y);
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    g.translate(-x, -y);
    g.globalAlpha = facility.enabled ? 1 : 0.35;
    if (facility.kind === "compost_bin") {
      g.fillStyle = "#795e40";
      g.beginPath();
      g.roundRect(x - 18, y - 30, 36, 37, 5);
      g.fill();
      g.strokeStyle = "#b99d6a";
      g.lineWidth = 2;
      for (const dy of [-23, -13, -3]) {
        g.beginPath();
        g.moveTo(x - 14, y + dy);
        g.lineTo(x + 14, y + dy);
        g.stroke();
      }
      g.fillStyle = "#4d6547";
      g.beginPath();
      g.ellipse(x, y - 30, 19, 6, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#bdd29a";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y - 31);
      g.lineTo(x, y - 40);
      g.stroke();
      g.fillStyle = "#91b77b";
      g.beginPath();
      g.ellipse(x + 4, y - 38, 6, 3, -0.5, 0, Math.PI * 2);
      g.fill();
    } else if (facility.kind === "mulch") {
      g.fillStyle = "#b79157";
      g.beginPath();
      g.ellipse(x, y, 24, 10, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#74522f";
      g.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        g.beginPath();
        g.moveTo(x + i * 7 - 3, y - 4);
        g.lineTo(x + i * 7 + 3, y + 4);
        g.stroke();
      }
    } else if (facility.kind === "shade") {
      g.strokeStyle = "#9b7958";
      g.lineWidth = 3;
      for (const dx of [-25, 25]) {
        g.beginPath();
        g.moveTo(x + dx, y + 4);
        g.lineTo(x + dx, y - 54);
        g.stroke();
      }
      g.fillStyle = "#638b76bb";
      g.beginPath();
      g.moveTo(x - 33, y - 54);
      g.lineTo(x + 28, y - 58);
      g.lineTo(x + 34, y - 41);
      g.lineTo(x - 28, y - 37);
      g.closePath();
      g.fill();
    } else if (facility.kind === "grow_light") {
      g.strokeStyle = "#68847b";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(x + 18, y);
      g.lineTo(x + 18, y - 64);
      g.lineTo(x - 10, y - 64);
      g.stroke();
      g.fillStyle = night ? "#a49b70" : "#ffe9a0";
      g.beginPath();
      g.ellipse(x - 10, y - 60, 14, 5, 0, 0, Math.PI * 2);
      g.fill();
      if (!night && facility.enabled) {
        g.fillStyle = "#ffeda126";
        g.beginPath();
        g.moveTo(x - 22, y - 56);
        g.lineTo(x + 14, y);
        g.lineTo(x - 35, y);
        g.closePath();
        g.fill();
      }
    }
    g.restore();
  }
  for (const item of state.items) {
    const { x, y } = plot(item.x, item.y);
    g.fillStyle = "rgba(30,28,23,.25)";
    g.beginPath();
    g.ellipse(x, y + 7, 21, 6, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = item.id === "coin" ? "#d0a34d" : "#919a94";
    g.beginPath();
    g.ellipse(x, y, item.id === "coin" ? 16 : 19, 10, -0.1, 0, Math.PI * 2);
    g.fill();
    if (item.id === "coin") {
      g.strokeStyle = "#f4d682";
      g.lineWidth = 2;
      g.stroke();
    }
  }
  for (const seed of state.seeds ?? []) {
    const { x, y } = plot(seed.x, seed.y);
    g.fillStyle = "#d9bd75";
    g.beginPath();
    g.ellipse(x, y, 7, 4, -0.3, 0, Math.PI * 2);
    g.fill();
  }
  const surfaceBugs = state.bugs.filter((bug) => !bug.inside);
  const locations = bugPositions(surfaceBugs, positions, sceneSize(state));
  for (const bug of surfaceBugs) {
    const location = locations.get(bug.id);
    const host = bug.species === "aphid" || bug.species === "ladybug" ? state.plants.find((p) => p.x === bug.x && p.y === bug.y) : void 0;
    const onLeaf = host ? (13 + host.stage * 20) * 0.6 * scale : 0;
    const x = location.x, y = location.y - (bug.flying ? 30 * scale : onLeaf);
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    g.translate(-x, -y);
    g.fillStyle = "rgba(33,28,20,.26)";
    g.beginPath();
    g.ellipse(x, y + 9, 14, 4, 0, 0, Math.PI * 2);
    g.fill();
    if (bug.species === "bee" || bug.species === "butterfly") {
      drawPollinator(g, bug.species, x, y, night);
    } else if (bug.flying) {
      g.fillStyle = bug.species === "moth" ? "#d9bfa1" : "rgba(228,246,247,.85)";
      const span = bug.species === "moth" ? 12 : bug.species === "mosquito" ? 8 : 7;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.ellipse(x + side * span * 0.6, y - 3, span, span * 0.55, side * -0.55, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = bug.species === "fruit_fly" ? "#be8056" : bug.species === "moth" ? "#8a6851" : "#465357";
      g.beginPath();
      g.ellipse(x, y, 3, bug.species === "mosquito" ? 8 : 6, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#5d5149";
      g.lineWidth = 1;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, y - 5);
        g.lineTo(x + side * 4, y - 11);
        g.stroke();
      }
      if (bug.species === "moth") {
        g.fillStyle = "#97745c";
        for (const side of [-1, 1]) {
          g.beginPath();
          g.arc(x + side * 9, y - 5, 2.4, 0, Math.PI * 2);
          g.fill();
        }
      }
    } else if (bug.species === "spider") {
      g.strokeStyle = "#282a36";
      g.lineWidth = 2.4;
      for (const side of [-1, 1])
        for (let i = -1; i <= 1; i++) {
          g.beginPath();
          g.moveTo(x + side * 5, y + i * 3);
          g.lineTo(x + side * 16, y + i * 8);
          g.stroke();
        }
      g.fillStyle = "#393848";
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#e3ca9d";
      for (const dx of [-3, 3]) {
        g.beginPath();
        g.arc(x + dx, y - 3, 1.5, 0, Math.PI * 2);
        g.fill();
      }
    } else if (bug.species === "ant") {
      g.strokeStyle = "#3b2b24";
      g.lineWidth = 1.8;
      for (const side of [-1, 1])
        for (const dx of [-5, 0, 5]) {
          g.beginPath();
          g.moveTo(x + dx, y);
          g.lineTo(x + dx - 2, y + side * 8);
          g.stroke();
        }
      g.fillStyle = "#493025";
      for (const [dx, radius] of [[-7, 5], [0, 3], [6, 4]]) {
        g.beginPath();
        g.ellipse(x + dx, y, radius, radius * 0.75, 0, 0, Math.PI * 2);
        g.fill();
      }
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(x + 8, y + side * 2);
        g.lineTo(x + 14, y + side * 6);
        g.stroke();
      }
      if (bug.carrying) {
        g.fillStyle = "#edc06f";
        g.beginPath();
        g.arc(x + 13, y, 3, 0, Math.PI * 2);
        g.fill();
      }
    } else if (bug.species === "snail" || bug.species === "woodlouse") {
      drawDecomposer(g, bug.species, x, y, night);
    } else if (bug.species === "ladybug") {
      drawLadybug(g, x, y, night);
    } else if (bug.species === "beetle") {
      g.fillStyle = "#684337";
      g.beginPath();
      g.ellipse(x, y, 13, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#b57242";
      g.beginPath();
      g.ellipse(x, y - 2, 11, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#58372f";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, y - 9);
      g.lineTo(x, y + 5);
      g.stroke();
      g.fillStyle = "#2c2a26";
      g.beginPath();
      g.arc(x + 10, y + 1, 2, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = "#9bc96c";
      g.beginPath();
      g.ellipse(x, y, 10, 7, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#608943";
      g.lineWidth = 1.4;
      for (const side of [-1, 1])
        for (const dx of [-4, 1, 5]) {
          g.beginPath();
          g.moveTo(x + dx, y + side * 4);
          g.lineTo(x + dx + 3, y + side * 10);
          g.stroke();
        }
      g.fillStyle = "#24352b";
      g.beginPath();
      g.arc(x + 5, y - 2, 1.5, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
  for (const hit of hits) {
    const { x, y } = plot(hit.x, hit.y);
    g.strokeStyle = `rgba(255,210,91,${hit.strength})`;
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3;
      g.beginPath();
      g.moveTo(x + Math.cos(angle) * 8, y + Math.sin(angle) * 8);
      g.lineTo(x + Math.cos(angle) * (13 + 12 * (1 - hit.strength)), y + Math.sin(angle) * (13 + 12 * (1 - hit.strength)));
      g.stroke();
    }
  }
  g.strokeStyle = "rgba(255,255,255,.4)";
  g.lineWidth = 12;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(76, 100);
  g.lineTo(76, 173);
  g.moveTo(94, 92);
  g.lineTo(94, 140);
  g.stroke();
  g.strokeStyle = night ? "#a7c1c7" : "#eff8ea";
  g.lineWidth = 9;
  g.beginPath();
  g.roundRect(60, 70, 680, 400, 24);
  g.stroke();
  g.fillStyle = night ? "#40555a" : "#72906f";
  g.beginPath();
  g.roundRect(90, 460, 620, 15, 7);
  g.fill();
}
function renderLandFrame(canvas, state) {
  drawScene(canvas, state);
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/water-residents.js
function drawWaterPlant(g, plant, now, night) {
  const appearance = plantAppearance(plant, night), height = 22 + plant.stage * 9;
  const sway = Math.sin(now / 1600) * 2;
  g.strokeStyle = appearance.stem;
  g.fillStyle = appearance.leaf;
  g.lineWidth = 2;
  if (plant.species === "vallisneria") {
    for (let i = -2; i <= 2; i++) {
      g.lineWidth = 4;
      g.strokeStyle = i % 2 ? appearance.leaf : appearance.youngLeaf;
      g.beginPath();
      g.moveTo(i * 4, 22);
      g.bezierCurveTo(i * 8, -height * 0.25, i * 15 + sway, -height * 0.7, i * 10 + sway, -height);
      g.stroke();
    }
    return;
  }
  if (plant.species === "java_moss") {
    for (let i = 0; i < 16; i++) {
      const x = (i % 5 - 2) * 7, y = 18 - Math.floor(i / 5) * 8;
      g.strokeStyle = i % 2 ? appearance.leaf : appearance.youngLeaf;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(x, y + 7);
      g.lineTo(x + sway, y - 7);
      g.moveTo(x - 5, y - 2);
      g.lineTo(x + sway, y + 2);
      g.lineTo(x + 6, y - 3);
      g.stroke();
    }
    return;
  }
  if (plant.species === "duckweed") {
    for (let i = 0; i < 3 + plant.stage; i++) {
      const x = (i % 3 - 1) * 14 + sway, y = Math.floor(i / 3) * 10 - 8;
      g.strokeStyle = appearance.stem;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + sway, y + 15, x - 4, y + 25);
      g.stroke();
      for (const dx of [-4, 4]) {
        g.fillStyle = dx < 0 ? appearance.leaf : appearance.youngLeaf;
        g.beginPath();
        g.ellipse(x + dx, y, 7, 4.5, dx / 20, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = appearance.vein;
      g.beginPath();
      g.arc(x, y - 1, 1, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }
  if (plant.species === "waterlily") {
    g.strokeStyle = appearance.stem;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 22);
    g.quadraticCurveTo(-8, 0, sway, -height + 22);
    g.stroke();
    for (const dx of [-13, 12]) {
      g.fillStyle = appearance.leaf;
      g.beginPath();
      g.ellipse(dx, -height + 26, 17, 7, dx / 90, 0.2, Math.PI * 2 - 0.2);
      g.lineTo(dx, -height + 26);
      g.fill();
      g.strokeStyle = appearance.vein;
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(dx, -height + 26);
      g.lineTo(dx + 12, -height + 27);
      g.stroke();
    }
    if (plant.flower) {
      g.save();
      g.translate(sway, -height + 18);
      if (plant.flower === "bloom")
        for (let i = 0; i < 8; i++) {
          g.save();
          g.rotate(i * Math.PI / 4);
          g.fillStyle = i % 2 ? "#f4d5e4" : "#d991b8";
          g.beginPath();
          g.ellipse(0, -6, 3.8, 9, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      else {
        g.fillStyle = "#d99dbb";
        g.beginPath();
        g.ellipse(0, -3, 4, 8, 0.15, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#f2d37b";
      g.beginPath();
      g.arc(0, -1, plant.flower === "bloom" ? 4 : 2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    return;
  }
  for (let strand = -1; strand <= 1; strand++) {
    const x = strand * 11, top = 22 - height + Math.abs(strand) * 6;
    g.strokeStyle = appearance.stem;
    g.lineWidth = plant.species === "algae" ? 4 : 2;
    g.beginPath();
    g.moveTo(x, 22);
    g.quadraticCurveTo(x + strand * 7 + sway, 0, x + sway, top);
    g.stroke();
    if (plant.species === "algae")
      continue;
    for (let y = 14; y > top + 3; y -= 9) {
      g.strokeStyle = appearance.leaf;
      g.fillStyle = appearance.youngLeaf;
      if (plant.species === "hornwort") {
        g.lineWidth = 1.4;
        for (let angle = 0; angle < 5; angle++) {
          const dx = Math.cos(angle * Math.PI / 2) * 10;
          g.beginPath();
          g.moveTo(x + sway / 2, y);
          g.lineTo(x + dx + sway, y - 7);
          g.stroke();
          g.beginPath();
          g.moveTo(x + dx * 0.65 + sway, y - 5);
          g.lineTo(x + dx * 0.85 + sway - 2, y - 9);
          g.stroke();
        }
      } else
        for (const side of [-1, 1]) {
          g.beginPath();
          g.ellipse(x + side * 5 + sway / 2, y - 2, 7, 3, side * -0.6, 0, Math.PI * 2);
          g.fill();
        }
    }
  }
}
function drawWaterFish(g, species, now, night) {
  if (species === "aquatic_snail" || species === "shrimp") {
    g.fillStyle = species === "shrimp" ? "#d99882" : "#c3ad7d";
    g.beginPath();
    g.ellipse(0, 3, 13, 5, -0.15, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#f2dfb3";
    g.lineWidth = 1;
    if (species === "aquatic_snail") {
      g.fillStyle = "#a98c61";
      g.beginPath();
      g.arc(-2, -3, 8, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      for (let i = 0; i < 40; i++) {
        const a = i * 0.22, r = i * 0.14;
        g.lineTo(-2 + Math.cos(a) * r, -3 + Math.sin(a) * r);
      }
      g.stroke();
    } else {
      for (let i = -6; i <= 6; i += 4) {
        g.beginPath();
        g.moveTo(i, 3);
        g.lineTo(i - 3, 10);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(11, 0);
      g.quadraticCurveTo(24, -12, 29, -5);
      g.stroke();
    }
    g.fillStyle = "#33493d";
    g.beginPath();
    g.arc(9, 0, 1.3, 0, Math.PI * 2);
    g.fill();
    return;
  }
  if (species === "medaka") {
    g.scale(0.8, 0.75);
  }
  const neon = species === "neon_tetra", cory = species === "corydoras";
  const tail = Math.sin(now / 220) * 2, length = species === "perch" ? 24 : neon ? 17 : 18;
  const color = species === "goldfish" ? "#f3a545" : species === "perch" ? "#718f78" : cory ? "#d4c09a" : neon ? "#8dcbd0" : "#b9b3e5";
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-length + 3, 0);
  g.lineTo(-length - 12, -10 + tail);
  g.lineTo(-length - 12, 10 + tail);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(0, 0, length, cory ? 9 : neon ? 7 : 11, 0, 0, Math.PI * 2);
  g.fill();
  if (neon) {
    g.strokeStyle = night ? "#66e5f4" : "#228fae";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-13, -2);
    g.lineTo(11, -2);
    g.stroke();
    g.strokeStyle = "#ce5965";
    g.beginPath();
    g.moveTo(-14, 3);
    g.lineTo(1, 3);
    g.stroke();
  } else if (cory) {
    g.fillStyle = "#706655";
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.ellipse(-9 + i * 4, i % 2 ? 3 : -2, 2.5, 2, 0.2, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "#e9dfc7";
    g.lineWidth = 1;
    for (const dy of [3, 7]) {
      g.beginPath();
      g.moveTo(14, 3);
      g.quadraticCurveTo(22, dy, 23, dy + 4);
      g.stroke();
    }
    g.fillStyle = "#a79776";
    g.beginPath();
    g.moveTo(-5, -6);
    g.lineTo(-1, -16);
    g.lineTo(6, -5);
    g.fill();
  } else if (species === "perch") {
    g.strokeStyle = "#425f59";
    g.lineWidth = 2;
    for (const x of [-10, -3, 4]) {
      g.beginPath();
      g.moveTo(x, -8);
      g.lineTo(x - 2, 7);
      g.stroke();
    }
  } else if (species === "goldfish") {
    g.fillStyle = "#ffd285";
    g.beginPath();
    g.ellipse(-1, 5, 8, 3, 0.25, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = "#172e38";
  g.beginPath();
  g.arc(neon ? 11 : 10, -3, 2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffffba";
  g.beginPath();
  g.arc(neon ? 11.5 : 10.5, -3.5, 0.6, 0, Math.PI * 2);
  g.fill();
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/water-scene.js
function drawWaterScene(canvas, state, now, positions) {
  const g = canvas.getContext("2d");
  if (!g)
    return;
  const night = state.phase === "night";
  const size = sceneSize(state), scale = residentScale(size);
  const position = (x, y) => cellPosition(WATER_SURFACE, x, y, size);
  g.fillStyle = night ? "#102e4b" : "#cbe9f1";
  g.fillRect(0, 0, 800, 500);
  const water = g.createLinearGradient(0, 70, 0, 470);
  water.addColorStop(0, night ? "#174762" : "#71c6db");
  water.addColorStop(1, night ? "#153540" : "#4193ac");
  g.fillStyle = water;
  g.beginPath();
  g.roundRect(60, 70, 680, 400, 20);
  g.fill();
  g.strokeStyle = "#d6f3ed";
  g.lineWidth = 7;
  g.stroke();
  g.fillStyle = "#b8a789";
  g.fillRect(66, 435, 668, 27);
  g.font = "16px system-ui";
  g.fillStyle = night ? "#def5fa" : "#164257";
  g.fillText(`O\u2082 ${state.oxygen.toFixed(1)} \xB7 ${state.cleanliness.toFixed(1)} / 100`, 72, 42);
  g.lineWidth = 1;
  g.strokeStyle = "#ffffff25";
  for (let x = 0; x < sceneSize(state); x++)
    for (let y = 0; y < sceneSize(state); y++) {
      const p = position(x, y);
      g.strokeRect(p.x - WATER_SURFACE.width / size / 2, p.y - WATER_SURFACE.height / size / 2, WATER_SURFACE.width / size, WATER_SURFACE.height / size);
    }
  for (const plant of state.plants) {
    const p = position(plant.x, plant.y);
    g.save();
    g.translate(p.x, p.y);
    g.scale(scale, scale);
    g.translate(-p.x, -p.y);
    g.translate(p.x, p.y);
    drawWaterPlant(g, plant, now, night);
    g.restore();
  }
  for (const food of state.food) {
    const p = position(food.x, food.y);
    g.fillStyle = "#f4ca77";
    for (let i = 0; i < food.portions; i++) {
      g.beginPath();
      g.arc(p.x + i % 4 * 5 - 8, p.y + Math.floor(i / 4) * 5, 2, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (const facility of state.facilities ?? []) {
    const p = position(facility.x, facility.y);
    g.save();
    g.translate(p.x, p.y);
    g.scale(scale, scale);
    g.translate(-p.x, -p.y);
    g.globalAlpha = facility.enabled ? 1 : 0.35;
    if (facility.kind === "air_stone") {
      g.fillStyle = "#769cad";
      g.beginPath();
      g.ellipse(p.x, p.y + 12, 15, 7, 0, 0, Math.PI * 2);
      g.fill();
      if (facility.enabled)
        for (let i = 0; i < 5; i++) {
          const rise = (now / 35 + i * 18) % 90;
          g.strokeStyle = "#d4f8ff99";
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(p.x + Math.sin(i + now / 1200) * 9, p.y - rise, 2 + i % 3, 0, Math.PI * 2);
          g.stroke();
        }
    } else if (facility.kind === "filter") {
      g.fillStyle = "#547e82";
      g.beginPath();
      g.roundRect(p.x - 12, p.y - 35, 24, 46, 6);
      g.fill();
      g.strokeStyle = "#b4e9db";
      g.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(p.x - 7, p.y - 24 + i * 8);
        g.lineTo(p.x + 7, p.y - 24 + i * 8);
        g.stroke();
      }
    } else if (facility.kind === "water_light") {
      g.fillStyle = night ? "#7d8580" : "#f9e6a4";
      g.beginPath();
      g.roundRect(p.x - 23, p.y - 45, 46, 8, 4);
      g.fill();
      if (!night && facility.enabled) {
        g.fillStyle = "#ffffba25";
        g.beginPath();
        g.moveTo(p.x - 18, p.y - 37);
        g.lineTo(p.x + 30, p.y + 20);
        g.lineTo(p.x - 30, p.y + 20);
        g.closePath();
        g.fill();
      }
    }
    g.restore();
  }
  for (const [index, egg] of (state.eggs ?? []).entries()) {
    const p = position(egg.x, egg.y);
    g.save();
    g.translate(p.x + index % 3 * 7 - 7, p.y + 12);
    g.scale(scale, scale);
    g.fillStyle = "#f5e7c577";
    g.strokeStyle = "#e6efdd";
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(0, 0, 5, 6, 0.2, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = egg.health < 30 ? "#b38f78" : "#9b8663";
    g.beginPath();
    g.arc(0, 0, 1.2 + Math.min(1, egg.incubationHours / 4) * 1.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  for (const fish of state.fish) {
    const point = positions?.get(fish.id) ?? fish;
    const p = position(point.x, point.y);
    const companions = state.fish.filter((other) => other.x === fish.x && other.y === fish.y).map((other) => other.id).sort();
    const index = companions.indexOf(fish.id), columns = Math.min(3, companions.length);
    const rows = Math.ceil(companions.length / columns);
    p.x += (index % columns - (Math.min(columns, companions.length - Math.floor(index / columns) * columns) - 1) / 2) * 24 * scale;
    p.y += (Math.floor(index / columns) - (rows - 1) / 2) * Math.min(16 * scale, 24 / rows);
    g.save();
    g.translate(p.x, p.y);
    g.scale(scale, scale);
    g.translate(-p.x, -p.y);
    g.translate(p.x, p.y);
    if (fish.juvenile)
      g.scale(0.55, 0.55);
    drawWaterFish(g, fish.species, now, night);
    g.restore();
  }
}
function renderWaterFrame(canvas, state, now = performance.now()) {
  drawWaterScene(canvas, state, now);
}

// node_modules/.pnpm/terrarium-renderer@0.1.5/node_modules/terrarium-renderer/dist/index.js
installCanvasPolyfills();
export {
  renderLandFrame,
  renderWaterFrame
};
