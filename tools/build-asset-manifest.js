// Writes studio/asset-manifest.js: the list of image files FloofStudio's library shows (a browser cannot list a folder).
//   node tools/build-asset-manifest.js
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const load = require("./load-engine");
const FG = load({ overrides: false });
const out = [];
for (const folder of FG.Studio.ASSET_FOLDERS) {
  const dir = path.join(root, folder.path);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir)) {
    const stat = fs.statSync(path.join(dir, f));
    if (stat.isFile() && /\.(webp|png|jpe?g|svg|gif)$/i.test(f)) out.push({ path: folder.path + f, bytes: stat.size });
  }
}
fs.writeFileSync(path.join(root, "studio/asset-manifest.js"), FG.Studio.manifestFile(out));
console.log(`studio/asset-manifest.js: ${out.length} files`);
