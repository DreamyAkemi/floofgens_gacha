// Run with: node tests/voice.test.js
const assert = require("assert");
const { execFileSync } = require("child_process");
const path = require("path");
const FG = require("../tools/load-engine")();
const { parse } = require("../tools/voice-lines");
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const same = (a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);   // (the engine runs in its own context: compare by value)

test("data/voice-lines.js is up to date with docs/VOICE_LINES.md", () => {
  execFileSync("node", [path.join(__dirname, "../tools/voice-lines.js"), "--check"], { stdio: "pipe" });
});

test("the parser reads characters, moments and bullets, and skips empty bullets, notes and the instructions", () => {
  const md = "# Voice lines\n- not a line\n## Moments every character has\n| `start` | x |\n## Polar\n### dodge\n> a note\n- Too slow!\n- \n-   Missed me, {enemy}.\n### start\n-\n## Saffra\n### kill\n* Ashes.\n";
  same(parse(md), { Polar: { dodge: ["Too slow!", "Missed me, {enemy}."] }, Saffra: { kill: ["Ashes."] } });
});

test("every character and moment in the lines file exists (no typo hides a line)", () => {
  const known = new Set(["start", "ultimate", "skill", "kill", "hit", "lowHp", "allyDown", "down", "victory", "counter", "ratsBurst", "implant", "batonPass",
    "followUp", "jackpot", "tailwind", "soulRend", "fullPyre", "wardFlares", "dodge", "allyDodge", "fullFlourish"]);
  for (const [who, moments] of Object.entries(FG.VOICE_LINES)) {
    assert.ok(FG.characters.some(c => c.name === who), `unknown character ${who}`);
    for (const m of Object.keys(moments)) assert.ok(known.has(m), `${who}: unknown moment ${m}`);
  }
});

// fake lines and a fight's units, to check who speaks when
const withLines = (lines, fn) => { const old = FG.VOICE_LINES; FG.VOICE_LINES = lines; try { fn(); } finally { FG.VOICE_LINES = old; } };
const units = () => ({
  ally0: { id: "ally0", side: "ally", name: "Polar", maxHp: 1000, alive: true },
  ally1: { id: "ally1", side: "ally", name: "Saffra", maxHp: 1000, alive: true },
  enemy0: { id: "enemy0", side: "enemy", name: "Mossling", maxHp: 500, alive: true },
});
const always = () => 0;   // every chance roll passes, the first line is picked

test("kills, ultimates (with {enemy}), low HP, dodges and full [Flourish] speak; nothing without written lines", () => withLines({
  Polar: { kill: ["Bye {enemy}"], ultimate: ["Showtime, {enemy}!"], dodge: ["Too slow"], allyDodge: ["Nice step, {ally}"], fullFlourish: ["Encore"], lowHp: ["Ow"] },
}, () => {
  const v = FG.Voice.tracker(always), u = units();
  const ult = v.see({ type: "act", casterId: "ally0", ult: true }, u, [{ type: "damage", targetId: "enemy0", by: "ally0", amount: 5, hpAfter: 495 }]);
  same(ult.map(x => x.text), ["Showtime, Mossling!"]);
  v.see({ type: "damage", targetId: "enemy0", by: "ally0", amount: 495, hpAfter: 0 }, u);
  same(v.see({ type: "down", targetId: "enemy0" }, u).map(x => x.text), ["Bye Mossling"]);
  same(v.see({ type: "damage", targetId: "ally0", by: "enemy0", amount: 100, hpAfter: 250 }, u).map(x => x.text), ["Ow"], "dropped below 30%");
  same(v.see({ type: "damage", targetId: "ally0", by: "enemy0", amount: 50, hpAfter: 200 }, u), [], "already below: once");
  same(v.see({ type: "dodge", targetId: "ally0", attackerId: "enemy0" }, u).map(x => x.text), ["Too slow"]);
  same(v.see({ type: "dodge", targetId: "ally1", attackerId: "enemy0" }, u).map(x => x.id + ":" + x.text), ["ally0:Nice step, Saffra"], "Polar comments on an ally's dodge");
  same(v.see({ type: "charge", targetId: "ally0", name: "Flourish", count: 5, max: 5 }, u).map(x => x.text), ["Encore"]);
  same(v.see({ type: "charge", targetId: "ally0", name: "Flourish", count: 5, max: 5 }, u), [], "only when it fills");
  same(v.see({ type: "act", casterId: "ally1", ult: true }, u), [], "Saffra has no lines here");
}));

test("frequent moments only speak sometimes; a line is not repeated twice in a row", () => withLines({ Polar: { dodge: ["A", "B"] } }, () => {
  const never = FG.Voice.tracker(() => 0.99), u = units();
  same(never.see({ type: "dodge", targetId: "ally0", attackerId: "enemy0" }, u), []);
  let r = 0; const seq = [0, 0, 0, 0];   // chance passes, then the first of the remaining lines
  const v = FG.Voice.tracker(() => seq[r++ % seq.length]);
  const a = v.see({ type: "dodge", targetId: "ally0", attackerId: "enemy0" }, u)[0].text;
  const b = v.see({ type: "dodge", targetId: "ally0", attackerId: "enemy0" }, u)[0].text;
  assert.notStrictEqual(a, b);
}));

test("a real fight's events make lines (engine events carry what the rules read)", () => {
  const lines = {};
  for (const c of FG.characters) lines[c.name] = { kill: ["k"], ultimate: ["u"], skill: ["s"], victory: ["v"], dodge: ["d"], fullFlourish: ["f"], fullPyre: ["p"] };
  withLines(lines, () => {
    const team = ["Polar", "Saffra", "Godking"].map(n => FG.characters.find(c => c.name === n));
    const s = FG.startBattle(team, FG.encounters.alphaHard, 3);
    for (let g = 0; s.phase === "player" && g < 3000; g++) { const a = FG.autoChoose(s); FG.act(s, a.key, a.targetId); }
    const u = Object.fromEntries([...s.allies, ...s.enemies].map(x => [x.id, x]));
    const v = FG.Voice.tracker(always), seen = new Set();
    s.events.forEach((ev, i) => { for (const x of v.see(ev, u, s.events.slice(i + 1, i + 60))) seen.add(x.moment); });
    for (const m of ["kill", "ultimate", "skill", "dodge", "victory"]) assert.ok(seen.has(m), `no ${m} in a whole fight: ${[...seen]}`);
  });
});

test("[Pyre] reaching 100 is an event (once, when it fills)", () => {
  const team = ["Saffra", "Godking", "DRLa"].map(n => FG.characters.find(c => c.name === n));
  const s = FG.startBattle(team, FG.encounters.alphaEasy, 1, { autoEnemies: false });
  const sa = s.allies[0];
  sa.energy = 90; const from = s.events.length;
  FG.engine.gainPyre(s, sa, 30); FG.engine.gainPyre(s, sa, 30);
  same(s.events.slice(from).filter(e => e.type === "pyreFull").map(e => e.targetId), [sa.id]);
});

test("one bubble at a time: minor lines are dropped while one shows and keep apart; an important line waits its turn (not too long)", () => {
  const g = FG.Voice.gate(), ms = () => 1000;
  const minor = (t) => ({ id: "ally0", text: t, priority: false }), big = (t) => ({ id: "ally1", text: t, priority: true });
  same(g.offer([minor("a"), big("B")], 0, ms).text, "B", "one per event, the important one first");
  same(g.offer([minor("b")], 500, ms), null, "a bubble is showing: dropped");
  same(g.offer([big("K")], 600, ms), null, "important: waits");
  same(g.after(900), null, "still showing");
  same(g.after(1300).text, "K", "then it shows");
  same(g.offer([minor("c")], 2600, ms).text, "c", "free again");
  same(g.offer([minor("d")], 4000, ms), null, "minor lines keep 4 s apart");
  const late = FG.Voice.gate();
  late.offer([big("A")], 0, () => 1000); late.offer([big("B")], 100, () => 1000);
  same(late.after(5000), null, "a line that waited too long is dropped");
});

test("frequent moments speak rarely, a fight opens with one line", () => {
  const C = FG.Voice.CHANCE;
  for (const m of ["dodge", "followUp", "ratsBurst", "allyDodge"]) assert.ok(C[m] <= 0.25, `${m}: ${C[m]}`);
  withLines({ Polar: { start: ["Hi"] }, Saffra: { start: ["Yo"] } }, () => same(FG.Voice.tracker(always).start(units()).length, 1));
});

let failed = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message, process.env.TRACE ? e.stack : ""); }
}
console.log(failed ? `\n${failed} failed` : `\nall ${tests.length} passed`);
process.exit(failed ? 1 : 0);
