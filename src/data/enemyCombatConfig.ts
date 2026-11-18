import { CELL_HEIGHT, CELL_WIDTH } from "../config";

export const HEART_ATTACK_RADIUS = CELL_WIDTH * 1.75;
export const ENEMY_MORTAR_RANGE_X = CELL_WIDTH * 1.5;
export const ENEMY_MORTAR_RANGE_Y = CELL_HEIGHT * 1.5;
export const ENEMY_MORTAR_AREA = {
  kind: "grid", left: -1, right: 1, top: -1, bottom: 1, cutCorners: true
} as const;
