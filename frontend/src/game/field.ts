// Center expansion on the original stairs and mural coordinates.
export const WIDTH = 720, HEIGHT = 364;
export const LEFT = 240 - WIDTH / 2, RIGHT = LEFT + WIDTH;
export const TOP = 135 - HEIGHT / 2, BOTTOM = TOP + HEIGHT;
export const ART_HEIGHT = 203;
export const WINDOW_HEIGHT = Math.ceil(29 * HEIGHT / ART_HEIGHT);

export function cameraOffset(x: number, y: number) {
  return {
    x: Math.round(Math.max(LEFT, Math.min(RIGHT - 480, x - 240))),
    y: Math.round(Math.max(TOP - 14, Math.min(BOTTOM - 256, y - 135))),
  };
}
