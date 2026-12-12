// Voice lines: turns docs/VOICE_LINES.md (the file the lines are written in) into data/voice-lines.js (what the game loads).
//   node tools/voice-lines.js          write data/voice-lines.js
//   node tools/voice-lines.js --check  exit 1 if data/voice-lines.js is out of date (tests/voice.test.js runs this)
// Format: "## Name" (a character), "### moment", then "- line" bullets. Empty bullets, "> notes" and anything before the
// first character heading (the instructions and the table) are skipped.
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const MD = path.join(ROOT, "docs/VOICE_LINES.md"), OUT = path.join(ROOT, "data/voice-lines.js");

const parse = text => {
  const out = {};
  let who = null, moment = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    let m;
    if ((m = line.match(/^##\s+(.+)$/)) && !line.startsWith("###")) { who = m[1].trim(); moment = null; if (/^Moments\b/.test(who)) who = null; continue; }
    if ((m = line.match(/^###\s+(\w+)/))) { moment = who ? m[1] : null; continue; }
    if (!who || !moment || !(m = line.match(/^[-*]\s*(.*)$/))) continue;
    const said = m[1].trim();
    if (!said) continue;
    ((out[who] = out[who] || {})[moment] = out[who][moment] || []).push(said);
  }
  return out;
};

const render = lines => `// Voice lines shown in speech bubbles during fights (js/voice.js decides when). MADE BY tools/voice-lines.js FROM
// docs/VOICE_LINES.md: edit that file, then run \`node tools/voice-lines.js\`. { character: { moment: [lines] } }
FG.VOICE_LINES = ${JSON.stringify(lines, null, 2)};
`;

if (require.main === module) {
  const want = render(parse(fs.readFileSync(MD, "utf8")));
  if (process.argv.includes("--check")) {
    const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    if (have !== want) { console.error("data/voice-lines.js is out of date: run node tools/voice-lines.js"); process.exit(1); }
    console.log("voice lines up to date");
  } else {
    fs.writeFileSync(OUT, want);
    const n = Object.values(parse(fs.readFileSync(MD, "utf8"))).reduce((a, m) => a + Object.values(m).reduce((b, l) => b + l.length, 0), 0);
    console.log(`wrote data/voice-lines.js (${n} lines)`);
  }
}
module.exports = { parse, render };
