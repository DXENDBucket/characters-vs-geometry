export async function renderStoreCapsules(logoSource) {
  const logo = new Image();
  logo.src = logoSource;
  await logo.decode();
  const sizes = [
    ["small", 462, 174], ["header", 920, 430], ["main", 1232, 706], ["vertical", 748, 896]
  ];
  return sizes.map(([name, width, height]) => {
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    const unit = Math.min(width, height * 1.65) / 440;
    const vertical = name === "vertical", small = name === "small";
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

    const x = width * (vertical ? .54 : .74), y = height * (vertical ? .35 : small ? .39 : .34), r = unit * (vertical ? 129 : 104);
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
    return [`capsule-${name}.png`, canvas.toDataURL("image/png").split(",")[1]];
  });
}
