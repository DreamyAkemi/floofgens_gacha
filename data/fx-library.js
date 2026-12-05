// The VFX library: composed combat effects made in FloofStudio's VFX Studio (format: js/fx-core.js, player: js/fx-player.js).
// An ability uses one by putting its id in its "vfx" field. Edits made in Studio are saved to data/dev-overrides.js (section vfx, "fx.<id>").
FG.VFX.fx = {
  waterSweep: {
    v: 1, name: "Water sweep (sprite sheet)", tags: ["water", "sheet", "test"],
    markers: [{ t: 0.17, type: "impact" }, { t: 0.5, type: "end" }],
    layers: [
      { id: "sweep", name: "Crescent sweep", type: "sprite", start: 0, dur: 0.5,
        anchor: { at: "target", ox: -10, oy: 6 }, transform: { scale: 0.85, rot: -4, alpha: 1 },
        sprite: { src: "assets/fx/monsoon-sweep.webp", cols: 3, rows: 2, count: 6, timing: "fps", fps: 12, loop: false, hold: false, originX: 0.5, originY: 0.55 } },
    ],
  },
  // Phase 2 showcase: the same sheet, dressed with particles, impact shapes and combat motion
  tidalSweep: {
    v: 1, name: "Tidal sweep (full hit)", tags: ["water", "sheet", "particles", "impact"],
    markers: [{ t: 0.02, type: "sound", name: "wave" }, { t: 0.17, type: "impact" }, { t: 0.2, type: "number" }, { t: 0.7, type: "end" }],
    layers: [
      { id: "lunge", name: "Caster lunge", type: "motion", start: 0, dur: 0.34, anchor: { at: "field" }, motion: { kind: "lunge", who: "caster", amp: 26 } },
      { id: "spray", name: "Spray behind the card", type: "particles", start: 0.16, dur: 0.6, anchor: { at: "target", ox: 0, oy: -6, depth: "behind" }, transform: { scale: 1, alpha: 1 },
        particles: { emit: "burst", count: 9, seed: 4, shape: "blob", colors: ["#2f7fd6", "#1d4f8c"], highlight: 0.45, highlightColor: "#8fd3ff", dir: 0, aim: "target", spread: 150,
          speed: [140, 300], gravity: 650, drag: 1.4, life: [0.35, 0.55], size: [9, 15], sizeCurve: "pop", rx: 30, ry: 12 } },
      { id: "sweep", name: "Crescent sweep", type: "sprite", start: 0, dur: 0.5,
        anchor: { at: "target", ox: -10, oy: 6 }, transform: { scale: 0.85, rot: -4, alpha: 1 },
        sprite: { src: "assets/fx/monsoon-sweep.webp", cols: 3, rows: 2, count: 6, timing: "fps", fps: 12, loop: false, hold: false, originX: 0.5, originY: 0.55 } },
      { id: "flashCard", name: "Hit frame on the card", type: "flash", start: 0.17, dur: 0.12, anchor: { at: "target" }, transform: { alpha: 0.55 }, flash: { shape: "tint", color: "#eafaff" } },
      { id: "ring", name: "Shockwave", type: "flash", start: 0.16, dur: 0.3, anchor: { at: "target", oy: 8 }, transform: { scale: 1, sy: 0.55, alpha: 1 },
        flash: { shape: "ring", color: "#8fd3ff", color3: "#1d4f8c", radius: 92, points: 7, thick: 11, seed: 3 } },
      { id: "star", name: "Impact star", type: "flash", start: 0.15, dur: 0.22, anchor: { at: "target", ox: 6, oy: -4 }, transform: { scale: 1, rot: 8, alpha: 1 },
        flash: { shape: "burst", color: "#eafaff", color2: "#ffffff", color3: "#2f7fd6", radius: 58, points: 8, inner: 0.42, jag: 0.4, seed: 5 } },
      { id: "drops", name: "Droplets", type: "particles", start: 0.16, dur: 0.65, anchor: { at: "target" }, transform: { scale: 1, alpha: 1 },
        particles: { emit: "burst", count: 16, seed: 7, shape: "drop", colors: ["#2f7fd6", "#4fa6ec", "#1d4f8c"], highlight: 0.4, highlightColor: "#eafaff", dir: 0, aim: "target", spread: 115,
          speed: [220, 520], gravity: 950, drag: 1.2, life: [0.3, 0.6], size: [4, 9], sizeCurve: "shrink", stretch: 0.7, rx: 14, ry: 8 } },
      { id: "streaks", name: "Brush streaks", type: "particles", start: 0.16, dur: 0.35, anchor: { at: "target" }, transform: { scale: 1, alpha: 1 },
        particles: { emit: "burst", count: 6, seed: 2, shape: "streak", colors: ["#bfe9ff", "#eafaff"], dir: 0, aim: "target", spread: 70, speed: [420, 700], drag: 4, life: [0.16, 0.28], size: [3, 5], sizeCurve: "shrink", stretch: 0.8 } },
      { id: "shake", name: "Camera shake", type: "motion", start: 0.17, dur: 0.28, anchor: { at: "field" }, motion: { kind: "shake", who: "camera", amp: 7, freq: 30, seed: 1 } },
      { id: "recoil", name: "Target recoil", type: "motion", start: 0.17, dur: 0.34, anchor: { at: "field" }, motion: { kind: "recoil", who: "targets", amp: 14 } },
    ],
  },
};
