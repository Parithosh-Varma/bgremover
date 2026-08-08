const BGRemover = {
  colorDistance(r1, g1, b1, r2, g2, b2) {
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  },

  hexToRgb(hex) {
    hex = hex.replace('#', '');
    return {
      r: parseInt(hex.substring(0, 2), 16),
      g: parseInt(hex.substring(2, 4), 16),
      b: parseInt(hex.substring(4, 6), 16)
    };
  },

  rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  },

  removeBackground(imageData, targetColor, tolerance, edgeBlur) {
    const data = imageData.data;
    const len = data.length;
    const maxDist = tolerance * 255 / 100;
    const tr = targetColor.r;
    const tg = targetColor.g;
    const tb = targetColor.b;

    const alphaMap = new Uint8Array(len / 4);

    for (let i = 0; i < len; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const dist = this.colorDistance(r, g, b, tr, tg, tb);

      if (dist <= maxDist) {
        alphaMap[i / 4] = 0;
      } else if (dist <= maxDist * 1.4) {
        const ratio = (dist - maxDist) / (maxDist * 0.4);
        alphaMap[i / 4] = Math.round(ratio * 255);
      } else {
        alphaMap[i / 4] = 255;
      }
    }

    if (edgeBlur > 0) {
      this.smoothEdges(alphaMap, imageData.width, imageData.height, edgeBlur);
    }

    for (let i = 0; i < len; i += 4) {
      data[i + 3] = alphaMap[i / 4];
    }

    return imageData;
  },

  smoothEdges(alphaMap, width, height, radius) {
    const copy = new Uint8Array(alphaMap);
    const size = radius * 2 + 1;
    const total = size * size;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        let count = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              sum += copy[ny * width + nx];
              count++;
            }
          }
        }
        alphaMap[y * width + x] = Math.round(sum / count);
      }
    }
  },

  floodFill(imageData, startX, startY, tolerance) {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const startIdx = (startY * width + startX) * 4;
    const tr = data[startIdx];
    const tg = data[startIdx + 1];
    const tb = data[startIdx + 2];
    const maxDist = tolerance * 255 / 100;

    const visited = new Uint8Array(width * height);
    const queue = [startX + startY * width];
    visited[startX + startY * width] = 1;

    while (queue.length > 0) {
      const idx = queue.pop();
      const x = idx % width;
      const y = Math.floor(idx / width);
      const pi = idx * 4;

      const dist = this.colorDistance(data[pi], data[pi + 1], data[pi + 2], tr, tg, tb);
      if (dist > maxDist) continue;

      data[pi + 3] = 0;

      const neighbors = [
        [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]
      ];

      for (const [nx, ny] of neighbors) {
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const ni = ny * width + nx;
          if (!visited[ni]) {
            visited[ni] = 1;
            queue.push(ni);
          }
        }
      }
    }
  },

  getColorAt(imageData, x, y) {
    const data = imageData.data;
    const width = imageData.width;
    const idx = (y * width + x) * 4;
    return {
      r: data[idx],
      g: data[idx + 1],
      b: data[idx + 2],
      a: data[idx + 3]
    };
  },

  process(canvas, targetColor, tolerance, edgeBlur, mode) {
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    if (mode === 'flood') {
      const cx = Math.floor(canvas.width / 2);
      const cy = Math.floor(canvas.height / 2);
      this.floodFill(imageData, cx, cy, tolerance);
      if (edgeBlur > 0) {
        this.smoothEdgesAlpha(imageData, edgeBlur);
      }
    } else {
      this.removeBackground(imageData, targetColor, tolerance, edgeBlur);
    }

    ctx.putImageData(imageData, 0, 0);
    return imageData;
  },

  smoothEdgesAlpha(imageData, radius) {
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    const alpha = new Uint8Array(width * height);

    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = data[i * 4 + 3];
    }

    const copy = new Uint8Array(alpha);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0, count = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
              sum += copy[ny * width + nx];
              count++;
            }
          }
        }
        alpha[y * width + x] = Math.round(sum / count);
      }
    }

    for (let i = 0; i < alpha.length; i++) {
      data[i * 4 + 3] = alpha[i];
    }
  }
};
