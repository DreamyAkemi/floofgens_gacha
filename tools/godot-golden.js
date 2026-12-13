// Writes godot/tests/golden/*.json: records from the browser engine that the Godot port must reproduce exactly.
//   node tools/godot-golden.js
const fs = require("fs");
const path = require("path");
const FG = require("./load-engine")();
const out = path.join(__dirname, "../godot/tests/golden");
fs.mkdirSync(out, { recursive: true });
const write = (name, data) => fs.writeFileSync(path.join(out, name), JSON.stringify(data));

// the random numbers
const seeds = [0, 1, 7, 42, 123456, 4294967295, 2654435769].map(seed => {
  const r = FG.makeRng(seed);
  const values = Array.from({ length: 200 }, () => r.next());
  return { seed, values, state: r.state() };
});
const r = FG.makeRng(42);
const shuffle42 = r.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
write("rng.json", { seeds, shuffle42, pickAfter: r.pick([10, 20, 30, 40, 50]) });
console.log("golden records written to godot/tests/golden/");
