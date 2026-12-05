// Staged image changes (not saved yet), kept in memory and mirrored in IndexedDB so they survive a reload.
// S.assets.staged: Map path -> { kind: "put" | "delete", blob, type, bytes, w, h, isNew, saved }
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio;
  const A = S.assets = { staged: new Map(), manifest: (FG.ASSET_MANIFEST || []).slice(), urls: new Map(), dims: new Map() };

  // ---- IndexedDB (best effort: without it, staged images simply live until the page closes) ----
  const idb = () => new Promise(resolve => {
    try {
      const req = indexedDB.open("fg-studio", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("assets", { keyPath: "path" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
  let dbp = null;
  const db = () => (dbp = dbp || idb());
  const tx = async (mode, fn) => { const d = await db(); if (!d) return null; return new Promise(res => { try { const t = d.transaction("assets", mode), r = fn(t.objectStore("assets")); t.oncomplete = () => res(r && r.result); t.onerror = () => res(null); } catch (e) { res(null); } }); };
  const persist = (path) => { const s = A.staged.get(path); return s ? tx("readwrite", st => st.put({ path, ...s })) : tx("readwrite", st => st.delete(path)); };

  // Load what an earlier visit left behind. Entries that were already saved are dropped: the commit has them.
  A.load = async () => {
    const all = await tx("readonly", st => st.getAll());
    for (const rec of all || []) {
      if (rec.saved) { await tx("readwrite", st => st.delete(rec.path)); continue; }
      const { path, ...rest } = rec;
      A.staged.set(path, rest);
    }
    return A.staged.size;
  };

  // ---- reading ----
  // Address of an image for previews: the staged picture when there is one, else the file on the site.
  A.url = path => {
    if (!path) return "";
    const s = A.staged.get(path);
    if (s && s.kind === "put" && s.blob) {
      if (!A.urls.has(path) || A.urls.get(path).blob !== s.blob) { if (A.urls.has(path)) URL.revokeObjectURL(A.urls.get(path).url); A.urls.set(path, { blob: s.blob, url: URL.createObjectURL(s.blob) }); }
      return A.urls.get(path).url;
    }
    return `../${path}`;
  };
  A.state = path => { const s = A.staged.get(path); return !s ? null : s.kind === "delete" ? "deleted" : s.isNew ? "new" : "changed"; };
  A.pending = () => [...A.staged.entries()].filter(([, s]) => !s.saved);
  A.pendingCount = () => A.pending().length;

  // Every file shown in the library: the manifest plus staged additions, minus staged deletions (those stay listed, marked).
  A.list = () => {
    const m = new Map(A.manifest.map(e => [e.path, { path: e.path, bytes: e.bytes }]));
    for (const [path, s] of A.staged) if (s.kind === "put" && !m.has(path)) m.set(path, { path, bytes: s.bytes });
    return S.sortManifest([...m.values()]).map(e => Object.assign(e, { bytes: A.staged.has(e.path) && A.staged.get(e.path).kind === "put" ? A.staged.get(e.path).bytes : e.bytes }));
  };

  // natural size of an image (cached)
  A.dimensions = path => {
    if (A.dims.has(path)) return A.dims.get(path);
    const p = new Promise(res => { const im = new Image(); im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight }); im.onerror = () => res(null); im.src = A.url(path); });
    A.dims.set(path, p);
    return p;
  };

  // ---- changing ----
  const changed = path => { A.dims.delete(path); persist(path); if (S.app) S.app.emit("assets"); if (S.app) S.app.emit("change"); };
  A.put = (path, blob, { w, h, isNew = false } = {}) => {
    const prev = A.staged.get(path);
    A.staged.set(path, { kind: "put", blob, type: blob.type, bytes: blob.size, w, h, isNew: prev ? prev.isNew : isNew });
    changed(path);
  };
  A.remove = path => {   // a file that only exists as a staged addition just disappears; a real file is staged for deletion
    const prev = A.staged.get(path);
    if (prev && prev.isNew) A.staged.delete(path); else A.staged.set(path, { kind: "delete", bytes: 0 });
    changed(path);
  };
  A.revert = path => { A.staged.delete(path); changed(path); };
  A.revertAll = () => { const paths = [...A.staged.keys()]; A.staged.clear(); paths.forEach(persist); if (S.app) { S.app.emit("assets"); S.app.emit("change"); } };

  // After a successful save: the pending entries are committed (kept only for preview), and the manifest follows.
  A.markSaved = () => {
    A.manifest = S.updateManifest(A.manifest, new Map(A.pending()));
    for (const [path, s] of A.staged) if (!s.saved) { if (s.kind === "delete") A.staged.delete(path); else s.saved = true; persist(path); }
    if (S.app) { S.app.emit("assets"); S.app.emit("change"); }
  };

  // The cache-busting number of assets/ui moves up by one while an unsaved change in that folder is waiting.
  A.syncVersion = (baseVersion) => {
    const waiting = A.pending().some(([p]) => p.startsWith("assets/ui/"));
    FG.UI_META.version = baseVersion + (waiting ? 1 : 0);
  };

  A.encodeBase64 = async blob => {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
})();
