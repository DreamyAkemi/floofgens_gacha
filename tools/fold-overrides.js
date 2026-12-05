// Merges the edits saved in data/dev-overrides.js into the data files, then empties them.
//   node tools/fold-overrides.js          (writes the files; review with git diff)
//   node tools/fold-overrides.js --check  (only says what would change)
// Characters (edits, new, removed) are folded into data/characters.js. Enemies, battle numbers and role stats keep living in
// dev-overrides.js for now: their data files carry hand-written comments that a tool should not rewrite.
const fs = require("fs");
const path = require("path");
const load = require("./load-engine");

const root = path.join(__dirname, "..");
const FG = load({ overrides: false });
const overrides = JSON.parse(JSON.stringify(FG.OVERRIDES));   // data/dev-overrides.js (loaded with the other data files; not applied yet)

FG.applyOverrides(overrides);
const file = path.join(root, "data/characters.js");
const before = fs.readFileSync(file, "utf8");
const after = FG.Studio.charactersFileText(before, FG.characters);
const rest = FG.Studio.afterFold(overrides);

const edits = FG.Studio.countEdits(overrides) - FG.Studio.countEdits(rest);
console.log(`${edits} character edit${edits === 1 ? "" : "s"} to fold; ${FG.Studio.countEdits(rest)} other edit${FG.Studio.countEdits(rest) === 1 ? "" : "s"} stay in data/dev-overrides.js`);
if (process.argv.includes("--check")) process.exit(0);
fs.writeFileSync(file, after);
fs.writeFileSync(path.join(root, "data/dev-overrides.js"), FG.Studio.overridesFile(rest));
console.log("Wrote data/characters.js and data/dev-overrides.js. Run the tests, then commit.");
