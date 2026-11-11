import assert from "node:assert/strict";
import { test } from "node:test";
import { createTypeScriptLoader } from "./helpers/load-typescript.mjs";

const { renderSizeForViewport, alignedCanvasSize, canvasPixelOffset, MAX_RENDER_PIXELS, MAX_RENDER_SCALE, MAX_RENDER_DIMENSION } =
  createTypeScriptLoader()("src/render/renderResolution.ts");
const base = { logicalWidth: 1280, logicalHeight: 760, displayWidth: 1818, displayHeight: 1080, devicePixelRatio: 1 };

test("maximized Windows canvases align their size and origin to physical pixels", () => {
  for (const dpr of [1, 1.25, 1.5, 1.75, 2]) {
    const size = alignedCanvasSize(1280, 729, dpr);
    assert(Math.abs(size.width * dpr - Math.round(size.width * dpr)) < 1e-9);
    assert(Math.abs(size.height * dpr - Math.round(size.height * dpr)) < 1e-9);
    const quantized = { width: Math.round(size.width * 64) / 64, height: Math.round(size.height * 64) / 64 };
    assert.deepEqual(alignedCanvasSize(quantized.width, quantized.height, dpr), size);
    const offset = canvasPixelOffset(.25, 12.5, dpr);
    assert(Math.abs((.25 + offset.x) * dpr - Math.round((.25 + offset.x) * dpr)) < 1e-9);
    assert(Math.abs((12.5 + offset.y) * dpr - Math.round((12.5 + offset.y) * dpr)) < 1e-9);
  }
  assert.equal(alignedCanvasSize(1280, 729, 1.5).height * 1.5, 1093);
});

test("framebuffer matches visible physical pixels without changing logical size", () => {
  assert.deepEqual(renderSizeForViewport(base), { width: 1818, height: 1080 });
  assert.deepEqual(renderSizeForViewport({ ...base, displayWidth: 1280, displayHeight: 760, devicePixelRatio: 2 }), { width: 2560, height: 1520 });
  assert.deepEqual(renderSizeForViewport({ ...base, displayWidth: 800, displayHeight: 475 }), { width: 1280, height: 760 });
  assert.equal(base.logicalWidth, 1280);
});

test("high-DPI and ultrawide sizes obey pixel, scale and GPU limits", () => {
  for (const logicalWidth of [640, 1280, 2700, 8000]) {
    for (const devicePixelRatio of [1, 1.25, 1.5, 2, 3, 4]) {
      for (const maxDimension of [2048, 4096]) {
        const size = renderSizeForViewport({ ...base, logicalWidth, displayWidth: logicalWidth * 3,
          displayHeight: 2280, devicePixelRatio, maxDimension });
        assert(size.width * size.height <= MAX_RENDER_PIXELS);
        assert(size.width <= logicalWidth * MAX_RENDER_SCALE && size.height <= 760 * MAX_RENDER_SCALE);
        assert(size.width <= Math.min(MAX_RENDER_DIMENSION, maxDimension) && size.height <= maxDimension);
        assert(Number.isInteger(size.width) && Number.isInteger(size.height) && size.width > 0 && size.height > 0);
      }
    }
  }
});

test("fractional DPI follows OS scaling and invalid DPI falls back safely", () => {
  assert.deepEqual(renderSizeForViewport({ ...base, displayWidth: 1280, displayHeight: 760, devicePixelRatio: 1.25 }), { width: 1600, height: 950 });
  for (const devicePixelRatio of [NaN, Infinity, 0, -1]) {
    assert.deepEqual(renderSizeForViewport({ ...base, devicePixelRatio }), renderSizeForViewport(base));
  }
});
