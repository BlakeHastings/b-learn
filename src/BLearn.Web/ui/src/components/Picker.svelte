<script lang="ts">
  import { app, createStore, openStore, setArchived } from "../lib/state.svelte";
  import { errorText } from "../lib/api";
  import { slug } from "../lib/words";

  const recent = $derived((app.session?.recent ?? []).filter(r => !r.archived));
  const archived = $derived((app.session?.recent ?? []).filter(r => r.archived));

  let openPath = $state("");
  let openErr = $state("");
  let root = $state(""), name = $state(""), path = $state(""), gloss = $state("");
  let web = $state(true), isPrivate = $state(false);
  let nameEdited = false, pathEdited = false;
  let createErr = $state("");
  let busy = $state(false);

  function suggest() {
    const r = root.trim();
    if (!nameEdited) name = r ? `Learning ${r}` : "";
    if (!pathEdited && app.session?.defaultFolder) path = r ? `${app.session.defaultFolder}\\${slug(r)}.blearn` : "";
  }

  async function open(p: string) {
    openErr = (await openStore(p)) ?? "";
  }

  async function create() {
    createErr = "";
    busy = true;
    try {
      await createStore({ path: path.trim(), name: name.trim(), rootTitle: root.trim(), rootGloss: gloss.trim() || null, private: isPrivate, webSource: web });
    } catch (e) { createErr = errorText(e); }
    finally { busy = false; }
  }
</script>

<div id="picker">
  <h1>b-learn</h1>
  <p class="lead">Learn any topic as a graph of evidence-backed concepts. Each store is a separate file, so work and personal topics never mix.</p>

  <div class="card recent">
    <h2>Recent stores</h2>
    <ul>
      {#each recent as r (r.path)}
        <li>
          <div><b>{r.name}</b><div class="path">{r.path}{r.exists ? "" : " (missing)"}</div></div>
          <button class="btn" disabled={!r.exists} onclick={() => open(r.path)}>Open</button>
        </li>
      {:else}
        <li><span class="path">No stores yet. Create one below.</span></li>
      {/each}
      {#if archived.length}
        <li>
          <details style="width:100%">
            <summary class="path">Archived ({archived.length})</summary>
            {#each archived as r (r.path)}
              <div class="row" style="justify-content:space-between;padding:6px 0">
                <div><b>{r.name}</b><div class="path">{r.path}</div></div>
                <button class="btn" onclick={() => setArchived(r.path, false)}>Restore</button>
              </div>
            {/each}
          </details>
        </li>
      {/if}
    </ul>
  </div>

  <div class="card">
    <h2>Open a store</h2>
    <div class="row">
      <input placeholder="C:\path\to\topic.blearn" style="flex:1" aria-label="Store file" bind:value={openPath}
        onkeydown={e => e.key === "Enter" && open(openPath.trim())} />
      <button class="btn" onclick={() => open(openPath.trim())}>Open</button>
    </div>
    <div class="error">{openErr}</div>
  </div>

  <div class="card">
    <h2>Create a store</h2>
    <div class="form">
      <label>What do you want to learn? <input placeholder="Rust" bind:value={root} oninput={suggest} /></label>
      <label>Name <input placeholder="Learning Rust" bind:value={name} oninput={() => (nameEdited = true)} /></label>
      <label>Saved to <input bind:value={path} oninput={() => (pathEdited = true)} /></label>
      <label>One-line description (optional; research will write one) <input placeholder="A systems programming language focused on safety and speed." bind:value={gloss} /></label>
      <label class="check"><input type="checkbox" bind:checked={web} /> Agents may use the public web (official docs, standards, encyclopedias) as a source of truth</label>
      <label class="check"><input type="checkbox" bind:checked={isPrivate} /> Private (contains proprietary information; agents must not leak it)</label>
      <div class="row"><button class="btn primary" disabled={busy} onclick={create}>Create</button><span class="error">{createErr}</span></div>
    </div>
  </div>
</div>
