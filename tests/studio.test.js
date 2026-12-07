// FloofStudio tests: the document model (diff / history) and the overrides format it writes. Run: node tests/studio.test.js
const assert = require("assert");
const load = require("../tools/load-engine");

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const fresh = () => load({ overrides: false });   // plain data files, nothing applied
const copy = o => JSON.parse(JSON.stringify(o));

test("overrides: path edits, $unset, added and removed entries all apply", () => {
  const FG = fresh();
  const jello = FG.characters.find(c => c.name === "Jello");
  const power = jello.basic.power;
  FG.applyOverrides({
    battle: { "maxSp": 9 }, characters: { Jello: { "basic.power": power + 5, "lore": { $unset: true } } },
    added: { characters: [{ name: "Newbie", element: "Fire", role: "Fighter", rarity: "R", image: "x.webp", weakness: "Water", moves: [] }], enemies: { blob: { name: "Blob", weaknesses: ["Fire"], stats: { hp: 1 }, moves: [] } } },
    removed: { characters: ["Bob"], enemies: ["mossling"] },
  });
  assert.strictEqual(FG.BATTLE.maxSp, 9);
  assert.strictEqual(jello.basic.power, power + 5);
  assert.ok(!("lore" in jello));
  assert.ok(FG.characters.some(c => c.name === "Newbie"));
  assert.ok(!FG.characters.some(c => c.name === "Bob"));
  assert.ok(FG.enemies.blob && !FG.enemies.mossling);
});

test("overrides: an edit can reach a character that was added in the same file", () => {
  const FG = fresh();
  FG.applyOverrides({ added: { characters: [{ name: "Newbie", stats: { hp: 10 } }] }, characters: { Newbie: { "stats.hp": 99 } } });
  assert.strictEqual(FG.characters.find(c => c.name === "Newbie").stats.hp, 99);
});

test("overrides: mergeOverrides stacks local edits on the committed ones", () => {
  const FG = fresh();
  const base = { battle: { a: 1 }, characters: { Jello: { x: 1 } }, added: { characters: [{ name: "A" }] }, removed: { characters: ["Bob"] } };
  FG.mergeOverrides(base, { battle: { b: 2 }, characters: { Jello: { y: 2 }, Mlem: { z: 3 } }, added: { characters: [{ name: "A", v: 2 }, { name: "B" }] }, removed: { characters: ["Bob", "Xeph"] } });
  assert.strictEqual(JSON.stringify(base.battle), JSON.stringify({ a: 1, b: 2 }));
  assert.strictEqual(JSON.stringify(base.characters.Jello), JSON.stringify({ x: 1, y: 2 }));
  assert.strictEqual(base.added.characters.length, 2);
  assert.strictEqual(base.added.characters.find(c => c.name === "A").v, 2);
  assert.strictEqual(JSON.stringify(base.removed.characters.sort()), JSON.stringify(["Bob", "Xeph"]));
});

test("diff: no edits gives an empty overrides object", () => {
  const FG = fresh();
  const snap = FG.Studio.snapshot();
  const d = FG.Studio.diff(snap, copy(snap));
  assert.strictEqual(JSON.stringify(d), JSON.stringify({ characters: {}, enemies: {}, encounters: {}, relics: {}, battle: {}, roleStats: {}, uiAssets: {}, ui: {}, vfx: {}, audio: {}, skins: {} }));
  assert.strictEqual(FG.Studio.countEdits(d), 0);
});

test("diff: changed numbers, new keys, whole arrays, additions and removals, then applying the diff gives the same data back", () => {
  const FG = fresh();
  const pristine = FG.Studio.snapshot();
  const jello = FG.characters.find(c => c.name === "Jello");
  jello.basic.power += 7;
  jello.stats = Object.assign({}, jello.stats || {}, { hp: 1234 });
  jello.moves[0].effects = [{ type: "statMod", stat: "atk", value: 0.1, duration: 2 }];
  delete jello.lore;
  FG.BATTLE.maxSp = 8;
  FG.characters.push({ name: "Newbie", element: "Fire", role: "Fighter", rarity: "R", image: "x.webp", weakness: "Water", moves: [] });
  FG.characters.splice(FG.characters.findIndex(c => c.name === "Bob"), 1);
  FG.enemies.blob = { name: "Blob", weaknesses: ["Fire"], stats: { hp: 1 }, moves: [] };
  delete FG.enemies.mossling;
  const now = FG.Studio.snapshot();
  const d = FG.Studio.diff(pristine, now);
  assert.strictEqual(d.battle.maxSp, 8);
  assert.strictEqual(d.characters.Jello["basic.power"], jello.basic.power);
  assert.strictEqual(d.characters.Jello["stats.hp"], 1234);
  assert.ok("moves.0.effects" in d.characters.Jello || Object.keys(d.characters.Jello).some(k => k.startsWith("moves.0.effects")));
  assert.strictEqual(JSON.stringify(d.characters.Jello.lore), JSON.stringify({ $unset: true }));
  assert.strictEqual(JSON.stringify(d.removed.characters), JSON.stringify(["Bob"]));
  assert.strictEqual(JSON.stringify(d.removed.enemies), JSON.stringify(["mossling"]));
  assert.ok(d.added.characters[0].name === "Newbie" && d.added.enemies.blob);
  // the diff only holds what changed (no untouched characters)
  assert.strictEqual(JSON.stringify(Object.keys(d.characters)), JSON.stringify(["Jello"]));
  // round trip: a fresh copy of the data plus the diff equals the edited data
  const FG2 = fresh();
  FG2.applyOverrides(JSON.parse(JSON.stringify(d)));
  assert.ok(FG2.Studio.deepEqual(FG2.Studio.snapshot(), now));
});

test("skins are editable data: adding, renaming and removing skins diff to the skins section and survive a reload", () => {
  const FG = fresh();
  const snap = FG.Studio.snapshot();
  FG.SKINS.Mlem = [{ id: "beach", name: "Beach Day", image: "assets/portraits/skins/mlem-beach.webp" }];
  FG.SKINS.Erlyn[0].name = "Lunar Night";
  delete FG.SKINS.Jello;
  const d = FG.Studio.diff(snap, FG.Studio.snapshot());
  assert.ok(d.skins.Mlem && d.skins["Erlyn.0.name"] === "Lunar Night" && d.skins.Jello.$unset);
  assert.ok(!d.characters.Mlem, "skins stay out of the character entries");
  const FG2 = fresh(); FG2.applyOverrides(copy(d));
  assert.strictEqual(JSON.stringify(FG2.SKINS), JSON.stringify(FG.SKINS));
});

test("diff: keys with a dot are refused (they cannot be saved as paths)", () => {
  const FG = fresh();
  const p = FG.Studio.snapshot(), n = copy(p);
  n.characters[0]["bad.key"] = 1;
  assert.throws(() => FG.Studio.diff(p, n), /dot/);
});

test("history: undo and redo walk through snapshots; typing in one field merges into one step", () => {
  const FG = fresh();
  const S = FG.Studio;
  const h = new S.History(S.snapshot());
  const jello = FG.characters.find(c => c.name === "Jello");
  jello.basic.power = 41; assert.ok(h.push(S.snapshot(), "Jello power", true));
  jello.basic.power = 42; h.push(S.snapshot(), "Jello power", true);   // merged with the one above
  jello.basic.power = 43; assert.strictEqual(h.push(S.snapshot(), "Jello name"), true);
  assert.strictEqual(h.items.length, 3);
  assert.strictEqual(h.push(S.snapshot(), "nothing changed"), false);
  S.restore(h.undo());
  assert.strictEqual(jello === FG.characters.find(c => c.name === "Jello"), false, "restore swaps the contents of the array");
  assert.strictEqual(FG.characters.find(c => c.name === "Jello").basic.power, 42);
  S.restore(h.undo());
  S.restore(h.undo() || S.snapshot());
  assert.ok(!h.canUndo && h.canRedo);
  S.restore(h.redo());
  assert.strictEqual(FG.characters.find(c => c.name === "Jello").basic.power, 42);
  // a new edit after an undo drops the redo branch
  FG.characters.find(c => c.name === "Jello").basic.power = 50; h.push(S.snapshot(), "again");
  assert.ok(!h.canRedo);
});

test("overridesFile: the saved file loads back as FG.OVERRIDES", () => {
  const FG = fresh();
  const o = { battle: { maxSp: 8 }, roleStats: {}, characters: { Jello: { "basic.power": 99 } }, enemies: {} };
  const vm = require("vm"), ctx = { FG: {} };
  vm.runInNewContext(FG.Studio.overridesFile(o), ctx);
  assert.strictEqual(JSON.stringify(ctx.FG.OVERRIDES), JSON.stringify(o));
});

test("github: commits several files in one commit to a branch that is created from main the first time", async () => {
  const FG = fresh();
  const calls = [];
  const fakeFetch = async (url, opts) => {
    const path = url.replace("https://api.github.com/repos/o/r", ""), method = opts.method;
    calls.push([method, path, opts.body ? JSON.parse(opts.body) : null, opts.headers.Authorization]);
    const reply = (status, data) => ({ status, ok: status < 400, json: async () => data });
    if (method === "GET" && path === "/git/ref/heads/studio") return reply(404, { message: "Not Found" });
    if (method === "GET" && path === "/git/ref/heads/main") return reply(200, { object: { sha: "base1" } });
    if (method === "POST" && path === "/git/refs") return reply(201, {});
    if (method === "GET" && path === "/git/commits/base1") return reply(200, { tree: { sha: "tree0" } });
    if (method === "POST" && path === "/git/blobs") return reply(201, { sha: "blob" + calls.length });
    if (method === "POST" && path === "/git/trees") return reply(201, { sha: "tree1" });
    if (method === "POST" && path === "/git/commits") return reply(201, { sha: "c1" });
    if (method === "PATCH" && path === "/git/refs/heads/studio") return reply(200, {});
    return reply(500, { message: "unexpected " + method + " " + path });
  };
  const gh = FG.Studio.github({ owner: "o", repo: "r", branch: "studio", token: "T", fetch: fakeFetch });
  const out = await gh.commit([{ path: "data/dev-overrides.js", text: "x" }, { path: "assets/a.webp", base64: "AAAA" }], "msg");
  assert.strictEqual(out.sha, "c1");
  assert.ok(out.commitUrl.endsWith("/commit/c1"));
  const tree = calls.find(c => c[1] === "/git/trees")[2];
  assert.strictEqual(tree.base_tree, "tree0");
  assert.strictEqual(tree.tree.length, 2);
  assert.strictEqual(calls.find(c => c[1] === "/git/commits" && c[0] === "POST")[2].parents[0], "base1");
  assert.ok(calls.every(c => c[3] === "Bearer T"));
  assert.ok(gh.pullRequestUrl().endsWith("/compare/main...studio?expand=1"));
});

test("github: a refused token gives a readable message", async () => {
  const FG = fresh();
  const gh = FG.Studio.github({ owner: "o", repo: "r", branch: "b", token: "bad", fetch: async () => ({ status: 401, ok: false, json: async () => ({ message: "Bad credentials" }) }) });
  await assert.rejects(() => gh.commit([{ path: "a", text: "b" }], "m"), /token/);
});

test("fold: writing the roster is stable (same text again), keeps every value, and edits land in the file and leave other overrides alone", () => {
  const fs = require("fs"), path = require("path");
  const text = fs.readFileSync(path.join(__dirname, "../data/characters.js"), "utf8");
  const FG = fresh();
  const once = FG.Studio.charactersFileText(text, FG.characters);
  assert.ok(FG.Studio.charactersFileText(once, FG.characters) === once, "writing twice must give the same text");
  const reread = fresh(); require("vm").runInContext(once.replace(/^[\s\S]*?(?=FG\.characters = )/, ""), (() => { const c = require("vm").createContext({ FG: reread }); return c; })());
  assert.ok(FG.Studio.deepEqual(reread.characters, FG.characters), "no value changed");
  const overrides = { battle: { maxSp: 8 }, roleStats: {}, characters: { Jello: { "basic.power": 77 } }, enemies: {}, added: { characters: [{ name: "Newbie" }], enemies: { blob: { name: "Blob" } } }, removed: { characters: ["Bob"] } };
  const rest = FG.Studio.afterFold(overrides);
  assert.strictEqual(JSON.stringify(rest), JSON.stringify({ battle: { maxSp: 8 }, roleStats: {}, characters: {}, enemies: {}, added: { enemies: { blob: { name: "Blob" } } } }));
  FG.applyOverrides(overrides);
  const out = FG.Studio.charactersFileText(text, FG.characters);
  assert.ok(out.startsWith(text.slice(0, text.indexOf("FG.characters = "))), "the comment header is kept");
  assert.ok(out.includes('"Newbie"') && !out.includes('"Bob"') && out.includes("77"));
});

test("assets: crop rectangle keeps the shape, stays inside the picture and zooms in on a point", () => {
  const S = fresh().Studio;
  const wide = S.cropRect(1000, 500, 1);                       // landscape photo -> centred square
  assert.deepStrictEqual(JSON.stringify(wide), JSON.stringify({ x: 250, y: 0, w: 500, h: 500 }));
  const tall = S.cropRect(500, 1000, 1);
  assert.strictEqual(tall.w, 500); assert.strictEqual(tall.h, 500); assert.strictEqual(tall.y, 250);
  const zoomed = S.cropRect(1000, 1000, 1, 2, 0, 0);            // 2x zoom aimed past the corner is pulled back inside
  assert.strictEqual(zoomed.x, 0); assert.strictEqual(zoomed.w, 500);
  const far = S.cropRect(1000, 1000, 2, 1, 5000, 5000);         // 2:1 shape, centre far outside
  assert.ok(far.x + far.w <= 1000 && far.y + far.h <= 1000 && Math.abs(far.w / far.h - 2) < 1e-9);
  const free = S.cropRect(640, 480, null);                       // no aspect: the whole picture
  assert.strictEqual(free.w, 640); assert.strictEqual(free.h, 480);
  assert.strictEqual(JSON.stringify(S.outputSize({ w: 500, h: 250 }, 680)), JSON.stringify({ w: 500, h: 250 }), "never bigger than the crop");
  assert.strictEqual(JSON.stringify(S.outputSize({ w: 1000, h: 500 }, 400)), JSON.stringify({ w: 400, h: 200 }));
});

test("assets: usage finds portraits, element icons and UI slots; code-referenced files are protected", () => {
  const FG = fresh(), S = FG.Studio;
  const jello = FG.characters.find(c => c.name === "Jello");
  assert.ok(S.assetUsage(jello.image).some(u => u.kind === "character" && u.label.includes("Jello")));
  assert.ok(S.assetUsage(FG.ELEMENTS.Fire.icon).some(u => u.kind === "element"));
  assert.ok(S.assetUsage(FG.UI_ASSETS.button).some(u => u.kind === "slot"));
  assert.ok(S.assetUsage(FG.UI_ASSETS.icons.heal).some(u => u.slot === "icons.heal"));
  assert.strictEqual(S.assetUsage("assets/portraits/nobody.webp").length, 0);
  assert.ok(S.assetInCode("assets/icons/ultimate.svg") && S.assetInCode("assets/tutorial/board.webp") && !S.assetInCode(jello.image));
  assert.strictEqual(S.slugify("My Cool Art (final).PNG"), "my-cool-art-final");
});

test("assets: manifest follows staged puts and deletes; commit files skip what is already saved", async () => {
  const S = fresh().Studio;
  const manifest = [{ path: "assets/ui/a.webp", bytes: 10 }, { path: "assets/ui/b.webp", bytes: 20 }];
  const staged = new Map([["assets/ui/a.webp", { kind: "put", bytes: 99, blob: "A" }], ["assets/ui/b.webp", { kind: "delete" }], ["assets/ui/c.webp", { kind: "put", bytes: 5, blob: "C" }], ["assets/ui/d.webp", { kind: "put", bytes: 1, blob: "D", saved: true }]]);
  assert.strictEqual(JSON.stringify(S.updateManifest(manifest, staged)), JSON.stringify([{ path: "assets/ui/a.webp", bytes: 99 }, { path: "assets/ui/c.webp", bytes: 5 }, { path: "assets/ui/d.webp", bytes: 1 }]));
  const files = await S.stagedCommitFiles(staged, async b => `b64:${b}`);
  assert.strictEqual(JSON.stringify(files), JSON.stringify([{ path: "assets/ui/a.webp", base64: "b64:A" }, { path: "assets/ui/b.webp", delete: true }, { path: "assets/ui/c.webp", base64: "b64:C" }]));
  assert.ok(S.manifestFile(manifest).includes('{ "path": "assets/ui/a.webp", "bytes": 10 }'));
});

test("ui slots and the cache-busting version are editable data (overrides section ui / uiAssets)", () => {
  const FG = fresh();
  const pristine = FG.Studio.snapshot();
  FG.UI_ASSETS.button = "assets/ui/new-button.webp";
  FG.UI_ASSETS.icons.heal = "assets/ui/heal2.webp";
  FG.UI_META.version += 1;
  const d = FG.Studio.diff(pristine, FG.Studio.snapshot());
  assert.strictEqual(d.uiAssets.button, "assets/ui/new-button.webp");
  assert.strictEqual(d.uiAssets["icons.heal"], "assets/ui/heal2.webp");
  assert.strictEqual(d.ui.version, pristine.ui.version + 1);
  const FG2 = fresh(); FG2.applyOverrides(JSON.parse(JSON.stringify(d)));
  assert.strictEqual(FG2.UI_ASSETS.icons.heal, "assets/ui/heal2.webp");
  assert.strictEqual(FG2.asset("x.webp"), `x.webp?v=${pristine.ui.version + 1}`);
});

test("github: a deleted file goes into the tree with a null sha", async () => {
  const FG = fresh();
  let tree = null;
  const reply = (status, data) => ({ status, ok: status < 400, json: async () => data });
  const gh = FG.Studio.github({ owner: "o", repo: "r", branch: "b", token: "T", fetch: async (url, o) => {
    const path = url.replace("https://api.github.com/repos/o/r", "");
    if (path === "/git/ref/heads/b") return reply(200, { object: { sha: "h" } });
    if (path === "/git/commits/h") return reply(200, { tree: { sha: "t0" } });
    if (path === "/git/trees") { tree = JSON.parse(o.body).tree; return reply(201, { sha: "t1" }); }
    if (path === "/git/commits") return reply(201, { sha: "c" });
    return reply(200, {});
  } });
  await gh.commit([{ path: "assets/ui/old.webp", delete: true }], "m");
  assert.strictEqual(tree[0].sha, null);
});

test("encounters and relics are edited, added and removed like enemies, and round trip through overrides", () => {
  const FG = fresh();
  const pristine = FG.Studio.snapshot();
  const first = Object.keys(FG.encounters)[0];
  FG.encounters[first].name = "Renamed fight";
  FG.encounters[first].waves[0][0] = "emberImp";
  FG.encounters.newFight = { name: "New fight", waves: [["mossling"]] };
  FG.relics.luckyCharm.enabled = true;
  FG.relics.mine = { name: "Mine", enabled: true, effects: [] };
  delete FG.relics.whetstone;
  const d = FG.Studio.diff(pristine, FG.Studio.snapshot());
  assert.strictEqual(d.encounters[first].name, "Renamed fight");
  assert.strictEqual(d.encounters[first]["waves.0.0"], "emberImp");
  assert.ok(d.added.encounters.newFight && d.added.relics.mine);
  assert.strictEqual(JSON.stringify(d.removed.relics), JSON.stringify(["whetstone"]));
  assert.strictEqual(d.relics.luckyCharm.enabled, true);
  const FG2 = fresh(); FG2.applyOverrides(JSON.parse(JSON.stringify(d)));
  assert.ok(FG2.Studio.deepEqual(FG2.Studio.snapshot(), FG.Studio.snapshot()));
  assert.strictEqual(FG.Studio.countEdits(d), 2 + 1 + 1 + 1 + 1);
});

test("VFX library effects are editable data: edits diff to small paths and survive a reload; the classic presets are gone", () => {
  const FG = fresh();
  const pristine = FG.Studio.snapshot();
  const id = Object.keys(FG.VFX.fx)[0];
  FG.VFX.fx[id].name = "Renamed";
  FG.VFX.fx.mine = { v: 1, name: "Mine", markers: [{ t: 0.1, type: "impact" }, { t: 0.5, type: "end" }], layers: [] };
  const d = FG.Studio.diff(pristine, FG.Studio.snapshot());
  assert.strictEqual(d.vfx[`fx.${id}.name`], "Renamed");
  assert.ok(d.vfx["fx.mine"]);
  const FG2 = fresh(); FG2.applyOverrides(JSON.parse(JSON.stringify(d)));
  assert.ok(FG2.Studio.deepEqual(FG2.Studio.snapshot(), FG.Studio.snapshot()));
  assert.strictEqual(Object.keys(FG.VFX).join(), "fx", "only the library is left");
});

test("audio is editable data and the melody writer is deterministic, in range and fills every bar", () => {
  const FG = fresh();
  const pristine = FG.Studio.snapshot();
  FG.AUDIO.sfx.click.layers[0].vol = 0.5;
  FG.AUDIO.songs.home.bpm = 80;
  FG.AUDIO.songs.mine = { name: "Mine", bpm: 100, barSteps: 16, chords: [[48, 0]], melody: [], melodyVoices: [], tracks: [] };
  const d = FG.Studio.diff(pristine, FG.Studio.snapshot());
  assert.strictEqual(d.audio["sfx.click.layers.0.vol"], 0.5);
  assert.strictEqual(d.audio["songs.home.bpm"], 80);
  assert.ok(d.audio["songs.mine"]);
  const FG2 = fresh(); FG2.applyOverrides(JSON.parse(JSON.stringify(d)));
  assert.ok(FG2.Studio.deepEqual(FG2.Studio.snapshot(), FG.Studio.snapshot()));
  for (const p of Object.values(FG.AUDIO.sfx)) for (const L of p.layers) assert.ok(FG.Studio.SFX_LAYERS[L.type], `no form for sound layer ${L.type}`);
  for (const p of Object.values(FG.AUDIO.songs)) for (const t of p.tracks) assert.ok(FG.Studio.INSTRUMENTS.some(i => i.id === t.inst), `unknown instrument ${t.inst}`);
  const chords = FG.AUDIO.songs.battle.chords, S = FG.Studio;
  const a = S.composeMelody({ chords, seed: 7, mode: "minor", lo: 64, hi: 88 }), b = S.composeMelody({ chords, seed: 7, mode: "minor", lo: 64, hi: 88 }), c2 = S.composeMelody({ chords, seed: 8, mode: "minor", lo: 64, hi: 88 });
  assert.strictEqual(JSON.stringify(a), JSON.stringify(b));
  assert.notStrictEqual(JSON.stringify(a), JSON.stringify(c2));
  const total = chords.length * 16;
  assert.ok(a.every(([st, m, len]) => st >= 0 && st + len <= total && len >= 1 && m >= 64 && m <= 88));
  a.forEach((x, i) => { if (i) assert.ok(a[i - 1][0] + a[i - 1][2] <= x[0], "notes overlap"); });   // rests are allowed, overlaps are not
  for (let bar = 0; bar < chords.length; bar++) assert.ok(a.some(x => x[0] >= bar * 16 && x[0] < bar * 16 + 16), `bar ${bar} is empty`);
  // different seeds give really different tunes (rhythm and contour), not variations of one random walk
  const sigs = new Set(), rhy = new Set();
  for (let seed = 1; seed <= 20; seed++) { const m = S.composeMelody({ chords, seed, mode: "minor", lo: 64, hi: 88 }); sigs.add(JSON.stringify(m)); rhy.add(m.map(x => x[0] + ":" + x[2]).join(",")); }
  assert.strictEqual(sigs.size, 20); assert.ok(rhy.size >= 12, `only ${rhy.size} different rhythms in 20 seeds`);
  assert.strictEqual(S.noteName(60), "C4"); assert.strictEqual(S.chordLabel([40, 1]), "Em");
});

test("music tools: pattern tracks convert to notes, MIDI round trips, composeSong is deterministic and fills the length", () => {
  const FG = fresh(), S = FG.Studio;
  const song = FG.AUDIO.songs.battle, total = song.chords.length * song.barSteps;
  for (const t of song.tracks.filter(x => (x.hits || []).length)) { const r = S.patternToNotes(song, t); assert.ok(r.notes.length > 0); assert.ok(r.notes.every(n => n[0] >= 0 && n[0] < total && n[2] > 0)); }
  const a = S.composeSong({ style: "boss", bars: 8, tonic: 2, seed: 5 }), b = S.composeSong({ style: "boss", bars: 8, tonic: 2, seed: 5 }), c = S.composeSong({ style: "boss", bars: 8, tonic: 2, seed: 6 });
  assert.deepStrictEqual(a, b); assert.notDeepStrictEqual(a, c); assert.strictEqual(a.chords.length, 8);
  for (const t of a.tracks) assert.ok(t.notes.every(n => n[0] >= 0 && n[0] + n[2] <= 8 * a.barSteps + 1e-6), t.name);
  // a piano file: program 0 + sustain pedal. The note is let go at 2 steps but the pedal holds it until 6.
  const midi = Uint8Array.from([0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,120, 0x4d,0x54,0x72,0x6b,0,0,0,26,
    0,0xc0,0, 0,0xb0,0x40,0x7f, 0,0x90,0x3c,0x64, 60,0x80,0x3c,0, 120,0xb0,0x40,0, 0,0xff,0x2f,0]);
  const pm = S.midiImport(midi);
  assert.strictEqual(pm.tracks.length, 1); assert.strictEqual(S.gmInstrument(pm.tracks[0].program), "piano");
  assert.strictEqual(JSON.stringify(pm.tracks[0].notes.map(n => [n[0], n[1], n[2]])), "[[0,60,6]]");
  const withPiano = S.composeSong({ style: "cozy", bars: 4, seed: 3 }); withPiano.melodyVoices[0].inst = "softpiano";
  assert.strictEqual(S.gmInstrument(S.midiImport(S.midiExport(withPiano)).tracks[0].program), "softpiano");
  // every style, many seeds: valid songs that really differ (meter, instruments, texture), notes inside the song, instruments that exist
  const ids = new Set(S.instruments().map(i => i.id)), looks = new Set(), meters = new Set();
  for (const style of Object.keys(S.STYLES)) for (let seed = 1; seed <= 8; seed++) {
    const g = S.composeSong({ style, bars: 8 + (seed % 3) * 4, tonic: seed % 12, seed }), tot = g.chords.length * g.barSteps;
    assert.ok([12, 16].includes(g.barSteps)); meters.add(g.barSteps);
    for (const t of g.tracks) { assert.ok(ids.has(t.inst), `${style}: unknown instrument ${t.inst}`); assert.ok(t.notes.length > 0 && t.notes.every(n => n[0] >= 0 && n[0] + n[2] <= tot + 1e-6), `${style}/${t.name} notes out of range`); }
    assert.ok(g.melody.length > 0 && g.melody.every(n => n[0] + n[2] <= tot + 1e-6)); assert.ok(ids.has(g.melodyVoices[0].inst));
    looks.add(g.melodyVoices[0].inst + "|" + g.tracks.map(t => t.name + ":" + t.inst).join());
  }
  assert.strictEqual(meters.size, 2); assert.ok(looks.size >= 40, `only ${looks.size} different sounding arrangements in 80 songs`);
  const known = new Set(S.instruments().map(i => i.id));   // every instrument a MIDI file can map to exists in the menus
  for (let prog = 0; prog < 128; prog++) assert.ok(known.has(S.gmInstrument(prog)), `program ${prog} -> ${S.gmInstrument(prog)}`);
  // the same style with other seeds must not be the same arrangement
  const arr = new Set(), tempos = new Set();
  for (let seed = 1; seed <= 12; seed++) { const g = S.composeSong({ style: "battle", bars: 8, tonic: 4, seed }); arr.add(g.tracks.map(t => t.name + t.notes.length).join() + g.chords.map(S.chordLabel).join()); tempos.add(g.bpm); }
  assert.ok(arr.size >= 9, `only ${arr.size} different arrangements in 12 seeds`); assert.ok(tempos.size >= 8);
  const m = S.midiImport(S.midiExport(a));
  assert.strictEqual(m.bpm, a.bpm); assert.ok(m.tracks.length >= a.tracks.length);
  assert.strictEqual(m.tracks.reduce((n, t) => n + t.notes.length, 0) > 0, true);
});

let failed = 0;
(async () => {
for (const [name, fn] of tests) {
  try { await fn(); console.log("  ok  ", name); }
  catch (e) { failed++; console.log("  FAIL", name, "\n      ", e.message); }
}
console.log(failed ? `\n${failed} failed` : `\nall ${tests.length} passed`);
process.exit(failed ? 1 : 0);
})();
