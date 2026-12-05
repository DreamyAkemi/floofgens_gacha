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
};
