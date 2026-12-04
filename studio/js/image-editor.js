// Image editor dialog: crop (drag to move, wheel / slider to zoom), resize, convert to WebP / PNG, with a live preview of the result
// and its file size. Resolves to { blob, w, h } or null when cancelled.
FG.Studio = FG.Studio || {};
(() => {
  const S = FG.Studio, { h } = S;
  const MIME = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };
  const kb = n => (n >= 1048576 ? `${(n / 1048576).toFixed(2)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

  const loadImage = file => new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => resolve({ im, url });
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file is not a picture this browser can open.")); };
    im.src = url;
  });
  const toBlob = (canvas, mime, q) => new Promise(res => canvas.toBlob(res, mime, q));

  // opts: { file, aspect (w/h of the slot, or null), width (suggested output width), ext (of the file being made), title }
  S.imageEditor = async ({ file, aspect = null, width = 1000, ext = "webp", title = "Prepare image" }) => {
    const mime = MIME[ext];
    if (ext === "svg") {   // vector art is used as it is
      if (!/svg/i.test(file.type) && !/\.svg$/i.test(file.name)) { S.toast("This slot holds an SVG: choose an .svg file.", "error"); return null; }
      return { blob: file, w: 0, h: 0 };
    }
    if (!mime) { S.toast(`Cannot make .${ext} files here.`, "error"); return null; }
    let src;
    try { src = await loadImage(file); } catch (e) { S.toast(e.message, "error"); return null; }
    const { im } = src, sw = im.naturalWidth, sh = im.naturalHeight;

    const st = { zoom: 1, cx: sw / 2, cy: sh / 2, lock: !!aspect, outW: Math.min(width, Math.round(aspect && sw / sh > aspect ? sh * aspect : aspect ? sw : sw)) || width, q: 0.9, asIs: false };
    st.outW = Math.max(16, Math.min(width, sw));
    let result = null, token = 0;

    // ---- crop view ----
    const VW = 520, VH = 340, fit = Math.min(VW / sw, VH / sh), dw = Math.round(sw * fit), dh = Math.round(sh * fit);
    const view = h("canvas", { class: "crop-canvas", width: dw, height: dh });
    const cropNow = () => S.cropRect(sw, sh, st.lock ? aspect : null, st.zoom, st.cx, st.cy);
    const draw = () => {
      const c = view.getContext("2d"), r = cropNow();
      c.clearRect(0, 0, dw, dh);
      c.drawImage(im, 0, 0, dw, dh);
      c.fillStyle = "#000a"; c.fillRect(0, 0, dw, dh);
      c.drawImage(im, r.x, r.y, r.w, r.h, r.x * fit, r.y * fit, r.w * fit, r.h * fit);
      c.strokeStyle = "#f2c14e"; c.lineWidth = 2; c.strokeRect(r.x * fit + 1, r.y * fit + 1, r.w * fit - 2, r.h * fit - 2);
    };
    let drag = null;
    view.addEventListener("pointerdown", e => { drag = { x: e.clientX, y: e.clientY, cx: st.cx, cy: st.cy }; view.setPointerCapture(e.pointerId); });
    view.addEventListener("pointermove", e => { if (!drag) return; st.cx = drag.cx - (e.clientX - drag.x) / fit; st.cy = drag.cy - (e.clientY - drag.y) / fit; redo(); });
    view.addEventListener("pointerup", () => { drag = null; });
    view.addEventListener("wheel", e => { e.preventDefault(); st.zoom = Math.min(6, Math.max(1, st.zoom * (1 - e.deltaY * 0.0012))); zoomInput.value = st.zoom; redo(); }, { passive: false });

    // ---- result ----
    const preview = h("img", { class: "out-preview", alt: "" }), info = h("div", { class: "out-info" }), warn = h("div", { class: "out-warn" });
    const encode = async () => {
      const my = ++token;
      if (st.asIs) {
        result = { blob: file, w: sw, h: sh };
        preview.src = src.url; info.textContent = `${sw} × ${sh} · file used exactly as it is · ${kb(file.size)}`; warn.textContent = ""; apply.disabled = false;
        return;
      }
      const r = cropNow(), size = S.outputSize(r, st.outW);
      const canvas = h("canvas", { width: size.w, height: size.h }), c = canvas.getContext("2d");
      c.imageSmoothingQuality = "high";
      c.drawImage(im, r.x, r.y, r.w, r.h, 0, 0, size.w, size.h);
      const blob = await toBlob(canvas, mime, st.q);
      if (my !== token) return;
      if (!blob || blob.type !== mime) {
        result = null; apply.disabled = true;
        warn.textContent = mime === "image/webp" ? "This browser cannot create WebP files. Try Chrome or Edge for image work, or tick “Use the file as it is” with a file that is already .webp." : "This browser could not create that format.";
        info.textContent = ""; return;
      }
      warn.textContent = "";
      result = { blob, w: size.w, h: size.h };
      if (preview.dataset.url) URL.revokeObjectURL(preview.dataset.url);
      preview.dataset.url = URL.createObjectURL(blob); preview.src = preview.dataset.url;
      info.textContent = `${size.w} × ${size.h} · ${ext.toUpperCase()} · ${kb(blob.size)}`;
      apply.disabled = false;
    };
    let timer = null;
    const redo = () => { draw(); clearTimeout(timer); timer = setTimeout(encode, 120); };

    // ---- controls ----
    const zoomInput = h("input", { type: "range", min: 1, max: 6, step: 0.01, value: 1, oninput: e => { st.zoom = Number(e.target.value); redo(); } });
    const lock = aspect ? h("label", { class: "chk-row" }, h("input", { type: "checkbox", checked: true, onchange: e => { st.lock = e.target.checked; redo(); } }), ` Keep the slot's shape (${aspect === 1 ? "square" : `${aspect.toFixed(2)} : 1`})`) : null;
    const widthInput = h("input", { type: "number", class: "num", min: 16, max: 4096, value: st.outW, oninput: e => { st.outW = Math.max(16, Number(e.target.value) || 16); redo(); } });
    const quality = ext === "png" ? null : h("label", { class: "stack" }, h("span", null, "Quality"), h("input", { type: "range", min: 0.4, max: 1, step: 0.01, value: st.q, oninput: e => { st.q = Number(e.target.value); redo(); } }));
    const asIsBox = file.type === mime ? h("label", { class: "chk-row" }, h("input", { type: "checkbox", onchange: e => { st.asIs = e.target.checked; for (const el of [zoomInput, widthInput]) el.disabled = st.asIs; redo(); } }), " Use the file as it is (no crop or resize)") : null;

    const apply = h("button", { class: "btn primary", disabled: true }, "Use this image");
    return new Promise(resolve => {
      const m = S.modal(title, h("div", { class: "img-editor" },
        h("div", { class: "crop-col" }, view, h("div", { class: "muted" }, "Drag to move the picture, scroll or use the slider to zoom."), h("label", { class: "stack" }, h("span", null, "Zoom"), zoomInput)),
        h("div", { class: "opts-col" }, lock, h("label", { class: "stack" }, h("span", null, "Width in pixels"), widthInput), quality, asIsBox,
          h("div", { class: "checker out-box" }, preview), info, warn)),
        [{ label: "Cancel", onclick: c => { c(); resolve(null); } }]);
      m.box.classList.add("wide");
      m.box.querySelector(".modal-foot").append(apply);
      apply.addEventListener("click", () => { if (result) { m.close(); resolve(result); } });
      m.box.querySelector(".modal-head .icon-btn").addEventListener("click", () => resolve(null));
      redo();
    }).finally(() => { URL.revokeObjectURL(src.url); if (preview.dataset.url) URL.revokeObjectURL(preview.dataset.url); });
  };
})();
