// Saving from the browser: commits files to a branch of the repository through the GitHub REST API (git data API, so several
// files - e.g. an overrides file and new images - land in ONE commit). Works in any browser; needs a token with
// "Contents: read and write" on this repository (fine-grained token), kept in this browser only (localStorage).
//
//   const gh = FG.Studio.github({ owner, repo, branch, base, token, fetch })
//   await gh.commit([{ path, text } | { path, base64 } | { path, delete: true }], "message")     -> { commitUrl, branch }
(() => {
  FG.Studio = FG.Studio || {};
  FG.Studio.github = ({ owner, repo, branch, base = "main", token, fetch: f = (typeof fetch !== "undefined" ? fetch.bind(globalThis) : null) }) => {
    const root = `https://api.github.com/repos/${owner}/${repo}`;
    const call = async (method, path, body) => {
      const res = await f(root + path, {
        method,
        headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = res.status === 204 ? null : await res.json().catch(() => null);
      if (!res.ok) {
        const err = new Error(res.status === 401 ? "GitHub refused the token (expired or wrong?)"
          : res.status === 403 || res.status === 404 && path.includes("/git/") ? `GitHub says no (${(data && data.message) || res.status}): the token needs "Contents: read and write" on ${owner}/${repo}`
          : `GitHub error ${res.status}: ${(data && data.message) || ""}`);
        err.status = res.status;
        throw err;
      }
      return data;
    };

    // The commit the branch points at; the branch is created from `base` the first time.
    const headOf = async () => {
      try { return (await call("GET", `/git/ref/heads/${encodeURIComponent(branch).replace(/%2F/g, "/")}`)).object.sha; }
      catch (e) {
        if (e.status !== 404) throw e;
        const sha = (await call("GET", `/git/ref/heads/${base}`)).object.sha;
        await call("POST", "/git/refs", { ref: `refs/heads/${branch}`, sha });
        return sha;
      }
    };

    return {
      owner, repo, branch, base,
      // Does the token work for this repository at all? (reads the repository)
      async check() { const r = await call("GET", ""); return { name: r.full_name, canPush: !!(r.permissions && r.permissions.push) }; },
      async commit(files, message) {
        const head = await headOf();
        const headCommit = await call("GET", `/git/commits/${head}`);
        const tree = [];
        for (const file of files) {
          if (file.delete) { tree.push({ path: file.path, mode: "100644", type: "blob", sha: null }); continue; }   // sha null removes the file
          const blob = await call("POST", "/git/blobs", file.base64 !== undefined ? { content: file.base64, encoding: "base64" } : { content: file.text, encoding: "utf-8" });
          tree.push({ path: file.path, mode: "100644", type: "blob", sha: blob.sha });
        }
        const newTree = await call("POST", "/git/trees", { base_tree: headCommit.tree.sha, tree });
        const commit = await call("POST", "/git/commits", { message, tree: newTree.sha, parents: [head] });
        await call("PATCH", `/git/refs/heads/${branch}`, { sha: commit.sha, force: false });
        return { sha: commit.sha, commitUrl: `https://github.com/${owner}/${repo}/commit/${commit.sha}`, branch };
      },
      // A page that opens a pull request from the branch (the user presses the green button; nothing is merged from here).
      pullRequestUrl: () => `https://github.com/${owner}/${repo}/compare/${base}...${branch}?expand=1`,
      // Last text of a file on the branch (null when the branch or the file does not exist yet).
      async read(path) {
        try {
          const r = await call("GET", `/contents/${path}?ref=${encodeURIComponent(branch)}`);
          return r.encoding === "base64" ? decodeURIComponent(escape(atob(r.content.replace(/\n/g, "")))) : r.content;
        } catch (e) { if (e.status === 404) return null; throw e; }
      },
    };
  };
})();
