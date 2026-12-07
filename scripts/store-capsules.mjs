export async function renderStoreCapsules({ logoSource, library = false }) {
  const logo = new Image();
  logo.src = logoSource;
  await logo.decode();
  const sizes = library ? [
    ["library-capsule", 600, 900], ["library-header", 920, 430], ["library-hero", 3840, 1240]
  ] : [
    ["small", 462, 174], ["header", 920, 430], ["main", 1232, 706], ["vertical", 748, 896]
  ];
  const encode = (name, canvas) => [`${name}.png`, canvas.toDataURL("image/png").split(",")[1]];
  const files = sizes.map(([name, width, height]) => {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    const unit = Math.min(width, height * 1.65) / 440;
    const vertical = name === "vertical" || name === "library-capsule", small = name === "small";
    const hero = name === "library-hero";
    const midX = width * .5, titleY = height * (vertical ? .72 : small ? .55 : .58);
    ctx.fillStyle = "#080d13"; ctx.fillRect(0, 0, width, height);

    const line = (points, color, weight) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.strokeStyle = color; ctx.lineWidth = weight; ctx.stroke();
    };
    const grid = unit * 27;
    for (let x = midX % grid; x < width; x += grid)
      line([[x, 0], [x, height]], "#1b2935", 1);
    for (let y = titleY % grid; y < height; y += grid)
      line([[0, y], [width, y]], "#1b2935", 1);

    const x = width * (hero ? .71 : vertical ? .54 : .74);
    const y = height * (hero ? .54 : vertical ? .35 : small ? .39 : .34);
    const r = unit * (hero ? 103 : vertical ? 129 : 104);
    const vertices = [
      [-.54, -.67], [.55, -.45], [.32, .56], [-.77, .35],
      [-.13, -.97], [.96, -.75], [.73, .26], [-.36, .05]
    ].map(([dx, dy]) => [x + dx * r, y + dy * r]);
    ctx.lineJoin = "round";
    const [a, b, c, d, e, f, g, h] = vertices;
    line([e, h, g], "#4d7389", unit);
    line([d, h], "#4d7389", unit);
    line([a, e, f, g, c, d, a, b, f], "#8abbd2", unit * 1.75);
    line([b, c], "#8abbd2", unit * 1.75);

    if (hero) {
      for (const [col, row, scale] of [[-12, -3, .56], [-7, -1, .41], [3, -4, .58], [10, 0, .8], [12, -2, .4]]) {
        const x = midX + col * grid, y = titleY + row * grid, size = grid * scale;
        const diamond = [[x, y - size], [x + size, y], [x, y + size], [x - size, y], [x, y - size]];
        line(diamond, "#2c4d5e", unit * 1.15);
      }
      return encode(name, canvas);
    }

    const left = midX - grid * (vertical ? 7 : 10), top = titleY - grid * (vertical ? 3 : 2);
    ctx.setLineDash([6 * unit, 4 * unit]);
    line([[left, top], [left + 6 * grid, top], [left + 6 * grid, top + 5 * grid]], "#e1b658", unit * 1.35);
    line([[left + 4 * grid, top - 2 * grid], [left + 4 * grid, top + 3 * grid], [left + 9 * grid, top + 3 * grid]], "#427b97", unit);
    ctx.setLineDash([]);

    const logoWidth = width * (small ? .92 : vertical ? .9 : .85);
    const logoHeight = logoWidth * logo.height / logo.width;
    const band = ctx.createLinearGradient(0, titleY - logoHeight * .62, 0, titleY + logoHeight * .72);
    band.addColorStop(0, "rgba(8,13,19,0)");
    band.addColorStop(.24, "rgba(8,13,19,.93)");
    band.addColorStop(.73, "rgba(8,13,19,.94)");
    band.addColorStop(1, "rgba(8,13,19,0)");
    ctx.fillStyle = band;
    ctx.fillRect(0, titleY - logoHeight * .62, width, logoHeight * 1.34);
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(logo, midX - logoWidth / 2, titleY - logoHeight / 2, logoWidth, logoHeight);
    return encode(library ? name : `capsule-${name}`, canvas);
  });

  if (library) {
    function transparentLogo(singleLetter) {
      const source = document.createElement("canvas");
      source.width = singleLetter ? Math.floor(logo.width / 7) : logo.width;
      source.height = Math.floor(logo.height * .89);
      const ctx = source.getContext("2d");
      ctx.drawImage(logo, 0, 0);
      const pixels = ctx.getImageData(0, 0, source.width, source.height);
      let left = source.width, top = source.height, right = 0, bottom = 0;
      for (let i = 0; i < pixels.data.length; i += 4) {
        const brightness = Math.max(pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]);
        const alpha = Math.max(0, Math.round((brightness - 5) * 255 / 250));
        pixels.data.set([255, 255, 255, alpha], i);
        if (alpha < 7) continue;
        const x = i / 4 % source.width, y = Math.floor(i / 4 / source.width);
        left = Math.min(left, x); top = Math.min(top, y);
        right = Math.max(right, x); bottom = Math.max(bottom, y);
      }
      if (left >= right || top >= bottom) throw new Error("Missing tower glyphs");
      ctx.putImageData(pixels, 0, 0);
      const width = right - left + 1, height = bottom - top + 1;
      const canvas = document.createElement("canvas");
      canvas.width = singleLetter ? 720 : 1280;
      const scale = singleLetter ? 570 / Math.max(width, height) : 1216 / width;
      canvas.height = singleLetter ? 720 : Math.ceil(height * scale) + 52;
      canvas.getContext("2d").drawImage(source, left, top, width, height,
        (canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2, width * scale, height * scale);
      return canvas;
    }
    const mark = transparentLogo(true);
    files.push(encode("library-logo-charset", transparentLogo(false)), encode("library-logo-C-alternate", mark));
    for (const [name, size, shortcut] of [["app-icon", 184, false], ["shortcut-icon", 512, true]]) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#080d13";
      if (shortcut) {
        const mid = size / 2, radius = size * .437;
        ctx.beginPath();
        ctx.moveTo(mid, mid - radius);
        ctx.lineTo(mid + radius, mid);
        ctx.lineTo(mid, mid + radius);
        ctx.lineTo(mid - radius, mid);
        ctx.closePath();
        ctx.fill();
      } else ctx.fillRect(0, 0, size, size);
      // Reinforce the glyph and border for Steam's small list and shortcut sizes.
      const scale = size * 1.1, offset = (size - scale) / 2, weight = size * .005;
      for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 0]]) {
        ctx.drawImage(mark, offset + weight * x, offset + weight * y, scale, scale);
      }
      files.push(shortcut ? encode(name, canvas) : [`${name}.jpg`, canvas.toDataURL("image/jpeg", .95).split(",")[1]]);
    }
  }
  return files;
}
