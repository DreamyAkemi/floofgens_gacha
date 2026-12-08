// Writes docs/GAUNTLET_PERKS.md: every Gauntlet perk as it is in the game (data/endless.js), by rarity.
// Usage: node tools/perks-doc.js   (run it again after changing perks, so the doc stays true)
const fs = require("fs"), path = require("path");
const FG = require("./load-engine")();
const E = FG.ENDLESS, I = FG.ENDLESS_ITEMS;
const forWho = it => !it.only ? "" : it.only.character ? `${it.only.character} in the party` : it.only.role ? `${an(it.only.role)} in the party` : it.only.element ? `${an(it.only.element)} ally in the party` : "";
const an = w => `${/^[AEIOU]/.test(w) ? "an" : "a"} ${w}`;
const cell = t => String(t).replace(/\|/g, "\\|");
const pct = (t, k) => t.map((row, i) => `${row[k]}`).join(" / ");
let md = `# Gauntlet perks

Every perk in the game right now, by rarity. Generated from \`data/endless.js\` by \`node tools/perks-doc.js\`:
change the perks there, then run it again.

- Each perk can be taken **once** per run (no stacking).
- "Offered when" = the perk only shows up in picks if the party has that character, role or element.
- A pick offers 3 perks of one rarity. Odds per round are below.
- Total: **${Object.keys(I).length} perks**.

`;
for (const [tier, T] of Object.entries(E.tiers)) {
  const ids = Object.keys(I).filter(id => I[id].tier === tier);
  md += `## ${T.name} (${ids.length})\n\n| Perk | What it does | Offered when |\n|---|---|---|\n`;
  for (const id of ids) {
    const it = I[id];
    md += `| **${cell(it.name)}**${it.cursed ? " *(cursed)*" : ""} | ${cell(it.text)} | ${cell(forWho(it)) || "always"} |\n`;
  }
  md += "\n";
}
md += `## Odds

The pick after clearing each round (%), Bronze / Silver / Gold. Prismatic is never rolled: the picks after Rounds ${E.prismaticAfterRounds.join(", ")} are always Prismatic (Gold fills up an offer once the party's Prismatic perks run out).

| After round | Bronze | Silver | Gold | Prismatic |
|---|---|---|---|---|
${E.tierChances.map((r, i) => `| ${i + 1} | ${E.prismaticAfterRounds.includes(i + 1) ? "Prismatic" : `${r.bronze} | ${r.silver} | ${r.gold}`} |`).join("\n")}

Mini-boss drops (never Prismatic):

| Round | Bronze | Silver | Gold |
|---|---|---|---|
${E.miniTierChances.map((r, i) => `| ${i + 1} | ${r.bronze} | ${r.silver} | ${r.gold} |`).join("\n")}
`;
fs.writeFileSync(path.join(__dirname, "..", "docs", "GAUNTLET_PERKS.md"), md);
console.log(`docs/GAUNTLET_PERKS.md: ${Object.keys(I).length} perks`);
