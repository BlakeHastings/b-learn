<script lang="ts">
  import { onMount } from "svelte";
  import { app, boot, connectEvents, loadAgents, route } from "./lib/state.svelte";
  import { closeAll, closeTips, restorePinned } from "./lib/tips.svelte";
  import Picker from "./components/Picker.svelte";
  import Header from "./components/Header.svelte";
  import ConceptPage from "./components/ConceptPage.svelte";
  import Graph from "./components/Graph.svelte";
  import Tips from "./components/Tips.svelte";
  import Menu from "./components/Menu.svelte";
  import Toast from "./components/Toast.svelte";
  import AgentsPanel from "./components/AgentsPanel.svelte";
  import SettingsPanel from "./components/SettingsPanel.svelte";
  import StoresPanel from "./components/StoresPanel.svelte";
  import Chat from "./components/Chat.svelte";
  import SelectionBar from "./components/SelectionBar.svelte";
  import Quiz from "./components/Quiz.svelte";

  let error = $state<string | null>(null);

  onMount(() => {
    boot().then(loadAgents).then(connectEvents).catch(e => (error = String(e?.message ?? e)));
    const onHash = () => { closeTips(0); app.menu = null; route(); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  });

  // Pinned windows belong to a store: reopen them when a store opens, drop them when it closes.
  let pinnedFor = "";
  $effect(() => {
    const path = app.session?.store?.path ?? "";
    if (path === pinnedFor) return;
    pinnedFor = path;
    if (path) restorePinned(); else closeAll();
  });

  function onKey(e: KeyboardEvent) {
    if (e.key !== "Escape") return;
    closeTips(0);
    app.menu = null;
    app.panel = null;
  }
</script>

<svelte:window onkeydown={onKey} />

{#if error}
  <div id="picker"><h1>b-learn</h1><p class="error">Could not reach b-learn: {error}</p></div>
{:else if !app.booted}
  <div id="picker"><p class="lead">Loading...</p></div>
{:else if !app.session?.store}
  <Picker />
{:else}
  <div id="app">
    <Header />
    {#if app.view === "graph"}
      <Graph />
    {:else}
      <ConceptPage />
    {/if}
  </div>
  {#if app.panel === "agents"}<AgentsPanel />{/if}
  {#if app.panel === "settings"}<SettingsPanel />{/if}
  {#if app.panel === "stores"}<StoresPanel />{/if}
  <Chat />
  <SelectionBar />
  {#if app.quiz}<Quiz />{/if}
  <Tips />
{/if}
<Menu />
<Toast />
