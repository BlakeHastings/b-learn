<script lang="ts">
  import { api, errorText } from "../lib/api";
  import { app, hrefOf, refreshSession, switchStore, toast } from "../lib/state.svelte";
  import { slug } from "../lib/words";
  import Icon from "./Icon.svelte";

  const s = $derived(app.session!.store!);
  const systems: Record<string, string> = { web: "web", file: "local files", "google-drive": "Google Drive", airtable: "Airtable" };

  let srcName = $state(""), srcSystem = $state("web"), srcScope = $state(""), srcErr = $state("");
  let exportFolder = $state(`${app.session?.defaultFolder ?? ""}\\exports\\${slug(app.session?.store?.name ?? "store")}`);
  let exportMsg = $state("");

  async function setPrivate(e: Event) {
    const box = e.currentTarget as HTMLInputElement;
    try {
      await api("/api/store", { method: "PATCH", body: { private: box.checked } });
      await refreshSession();
      toast(app.session?.store?.private ? "This store is now private." : "This store is no longer private.");
    } catch (err) { box.checked = !box.checked; toast(errorText(err)); }
  }

  async function addSource() {
    srcErr = "";
    try {
      await api("/api/sources", { method: "POST", body: { name: srcName.trim(), system: srcSystem, scope: srcScope.trim() } });
      await refreshSession();
      srcName = ""; srcScope = "";
      toast("Source added");
    } catch (e) { srcErr = errorText(e); }
  }

  async function exportStore() {
    exportMsg = "";
    try {
      const r = await api<{ exported: number; folder: string }>("/api/exports", { method: "POST", body: { folder: exportFolder.trim() } });
      exportMsg = `Exported ${r.exported} concepts as Markdown to ${r.folder}`;
    } catch (e) { exportMsg = errorText(e); }
  }
</script>

<div id="settings" class="side-panel" role="dialog" aria-label="Store settings">
  <div class="row" style="justify-content:space-between"><h2>Store settings</h2><button class="btn" onclick={() => (app.panel = null)}>Close</button></div>
  <h3>Store</h3>
  <dl class="kv">
    <dt>Name</dt><dd>{s.name}</dd>
    <dt>File</dt><dd class="path">{s.path}</dd>
    <dt>Starts at</dt><dd><a class="wl" data-id={s.root} href={hrefOf(s.root, "concept")}>{s.root}</a></dd>
  </dl>
  <label class="check"><input type="checkbox" checked={s.private} onchange={setPrivate} /> Private: contains proprietary information, and agents must not leak it</label>

  <h3>Sources of truth</h3>
  <p class="q-empty">Agents may only cite evidence from these.</p>
  {#if s.sources.length}
    <ul class="queue">
      {#each s.sources as x (x.name)}
        <li class="q-item"><span class="q-icon"><Icon name={x.system === "web" ? "globe" : "folder"} /></span>
          <div class="q-main"><b class="q-title">{x.name}</b><div class="q-sub" style="white-space:normal">{systems[x.system] || x.system} · {x.scope} · needs {x.minTrust}</div></div></li>
      {/each}
    </ul>
  {:else}
    <div class="banner warn">No sources registered yet. Agents cannot cite evidence until you add one.</div>
  {/if}
  <div class="form" style="font-size:14px;margin-top:8px">
    <div class="row">
      <input placeholder="name, e.g. web" style="width:120px" aria-label="Source name" bind:value={srcName} />
      <select class="btn" aria-label="Source system" bind:value={srcSystem}>
        {#each Object.entries(systems) as [v, l] (v)}<option value={v}>{l}</option>{/each}
      </select>
      <input placeholder="What it is authoritative about" style="flex:1" aria-label="Source scope" bind:value={srcScope} />
      <button class="btn" onclick={addSource}>Add</button>
    </div>
    <span class="error">{srcErr}</span>
  </div>

  <h3>Export</h3>
  <p class="q-empty">Writes every concept as a Markdown note, with its facts, sources and links, to a folder.</p>
  <div class="row"><input style="flex:1" aria-label="Export folder" bind:value={exportFolder} /><button class="btn" onclick={exportStore}>Export</button></div>
  <span class="q-empty">{exportMsg}</span>

  <h3>Stores</h3>
  <div class="row">
    <button class="btn" onclick={() => (app.panel = "stores")}><Icon name="archive" /> Manage stores: archive or delete</button>
    <button class="btn" onclick={() => switchStore()}><Icon name="folder" /> Open or create another</button>
  </div>
</div>
