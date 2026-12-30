// Where the poster artwork sits. Coordinates are in the poster's own 3840 x 2160 frame.
export const COVER = {
  layers: [
    { file: 'robot-back.webp', front: false, box: [1004, 132, 2740, 2028] },
    { file: 'robot-front.webp', front: true, box: [1256, 1820, 336, 68] },
    { file: 'robot-glow.jpg', front: true, box: [0, 0, 3840, 2160], screen: true },
  ],
  earth: { x: 1384, y: 1340, r: 539 },
  lon: 63, lat: 14, tilt: -.244,
  sun: [-.853, .513, .1],
  fit(w, h) {
    const e = this.earth, out = (s, left, top, soft) => ({ s, x: left + e.x * s, y: top + e.y * s, r: e.r * s, soft });
    if (w / h < 1) {                                          // phone: robot and Earth on top, words below
      const s = Math.min(w / 2200, h * .62 / 2160);
      return out(s, w / 2 - 1912 * s, Math.max(56, h * .64 - 2160 * s), true);
    }
    const s = Math.max(w / 3840, h / 2160);
    const left = Math.min(0, Math.max(w - 3840 * s, w / 2 - 1900 * s));
    return out(s, left, (h - 2160 * s) * .25, false);
  },
};
