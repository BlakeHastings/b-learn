<script lang="ts">
  import { onMount } from "svelte";
  import { api, enc, errorText, type RecentStore } from "../lib/api";
  import { app, deleteStore, openStore, refreshSession, setArchived, switchStore, toast } from "../lib/state.svelte";
  import { shortPath } from "../lib/words";
  import Icon from "./Icon.svelte";

  onMount(refreshSession);

  const all = $derived(app.session?.recent ?? []);
  const active = $derived(all.filter(r => !r.archived));
  const archived = $derived(all.filter(r => r.archived));
  const isHere = (r: RecentStore) => (app.session?.store?.path ?? "").toLowerCase() === r.path.toLowerCase();

  let confirming = $state<string | null>(null);
  let typed = $state("");
  let confirmError = $state("");

  async function remove(r: RecentStore) {
    try { await deleteStore(r.path, typed); confirming = null; typed = ""; }
    catch (e) { confirmError = errorText(e); }
  }

  async function forget(r: RecentStore) {
    await api(`/api/stores?path=${enc(r.path)}&confirm=`, { method: "DELETE" }).catch(() => {});
    await refreshSession();
  }

  async function open(r: RecentStore) {
    app.panel = null;
    const err = await openStore(r.path);
    if (err) toast(err);
  }
</script>

{#snippet row(r: RecentStore)}
  <li class="store-row" class:here={isHere(r)}>
    <div class="sr-main"><b>{r.name}</b>{#if isHere(r)}{" "}<span class="pill">open</span>{/if}{#if !r.exists}{" "}<span class="pill private">missing</span>{/if}
      <small title={r.path}>{shortPath(r.path)}</small></div>
    <div class="sr-actions">
      {#if !isHere(r) && r.exists}<button class="btn small" onclick={() => open(r)}>Open</button>{/if}
      <button class="btn small" onclick={() => setArchived(r.path, !r.archived)}>{r.archived ? "Restore" : "Archive"}</button>
      {#if r.exists}
        <button class="btn small danger" onclick={() => { confirming = r.path; typed = ""; confirmError = ""; }}>Delete</button>
      {:else}
        <button class="btn small" onclick={() => forget(r)}>Forget</button>
      {/if}
    </div>
    {#if confirming === r.path}
      <div class="sr-confirm">
        <p>This permanently deletes the file and everything in it. Type <b>{r.name}</b> to confirm.</p>
        <div class="row">
          <!-- svelte-ignore a11y_autofocus -->
          <input placeholder={r.name} style="flex:1" aria-label="Type the store name to confirm" autofocus bind:value={typed} />
          <button class="btn small danger" disabled={typed.trim() !== r.name} onclick={() => remove(r)}>Delete forever</button>
          <button class="btn small" onclick={() => (confirming = null)}>Cancel</button>
        </div>
        <span class="error">{confirmError}</span>
      </div>
    {/if}
  </li>
{/snippet}

<div id="storesPanel" class="side-panel" role="dialog" aria-label="Stores">
  <div class="row" style="justify-content:space-between"><h2>Stores</h2><button class="btn" onclick={() => (app.panel = null)}>Close</button></div>
  <p class="q-empty">Archiving hides a store from your lists but keeps its file. Deleting removes the file for good.</p>
  <h3>Your stores</h3>
  {#if active.length}<ul class="store-list">{#each active as r (r.path)}{@render row(r)}{/each}</ul>{:else}<p class="q-empty">None.</p>{/if}
  {#if archived.length}
    <h3>Archived ({archived.length})</h3>
    <ul class="store-list">{#each archived as r (r.path)}{@render row(r)}{/each}</ul>
  {/if}
  <div class="row" style="margin-top:12px"><button class="btn" onclick={() => switchStore()}><Icon name="folder" /> Open or create a store</button></div>
</div>
