<script lang="ts">
  import { app } from "../lib/state.svelte";
  import { shortPath } from "../lib/words";
  import Icon from "./Icon.svelte";

  const st = $derived(app.session!.store!);
  const counts = $derived(([["complete", "complete"], ["researched", "no teaching yet"], ["unverified", "unverified"], ["stub", "not researched"]] as const)
    .filter(([k]) => st.conceptsByStatus[k]).map(([k, label]) => ({ n: st.conceptsByStatus[k], label })));
</script>

<!-- The store as a card: its name, file, privacy and what it holds. Heads the store dropdown. -->
<div class="store-card">
  <div class="sc-head">
    <span class="sc-icon"><Icon name="store" /></span>
    <div class="sc-name"><b>{st.name}</b>{#if st.private}{" "}<span class="pill private">private</span>{/if}<small title={st.path}>{shortPath(st.path)}</small></div>
  </div>
  <div class="sc-stats">
    {#each counts as c (c.label)}<span><b>{c.n}</b> {c.label}</span>{/each}
    <span><b>{st.evidence}</b> evidence{st.staleEvidence ? ` (${st.staleEvidence} stale)` : ""}</span>
  </div>
</div>
