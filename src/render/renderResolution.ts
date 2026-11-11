export const MAX_RENDER_SCALE = 2;
export const MAX_RENDER_PIXELS = 4_000_000;
export const MAX_RENDER_DIMENSION = 4096;

/** CSS pixels can cover half a device pixel at Windows 125%/150% scaling. */
export function alignedCanvasSize(width: number, height: number, dpr: number) {
  const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  // Browser layout quantizes CSS dimensions to 1/64 px; tolerate that rounding on repeat calls.
  const align = (size: number) => Math.max(1, Math.floor(size * ratio + .02)) / ratio;
  return { width: align(width), height: align(height) };
}

export function canvasPixelOffset(left: number, top: number, dpr: number) {
  const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  return { x: Math.round(left * ratio) / ratio - left, y: Math.round(top * ratio) / ratio - top };
}

export function renderSizeForViewport(viewport: {
  logicalWidth: number;
  logicalHeight: number;
  displayWidth: number;
  displayHeight: number;
  devicePixelRatio: number;
  maxDimension?: number;
}) {
  const { logicalWidth, logicalHeight, displayWidth, displayHeight } = viewport;
  const dpr = Number.isFinite(viewport.devicePixelRatio) ? Math.max(1, viewport.devicePixelRatio) : 1;
  const width = Math.max(logicalWidth, Math.round(displayWidth * dpr));
  const height = Math.max(logicalHeight, Math.round(displayHeight * dpr));
  const limit = Math.min(MAX_RENDER_DIMENSION, viewport.maxDimension ?? MAX_RENDER_DIMENSION);
  const scale = Math.min(1, logicalWidth * MAX_RENDER_SCALE / width, logicalHeight * MAX_RENDER_SCALE / height,
    Math.sqrt(MAX_RENDER_PIXELS / (width * height)), limit / width, limit / height);
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) };
}
