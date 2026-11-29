<script lang="ts">
  import { api, type Session } from "./lib/api";

  let session = $state<Session | null>(null);
  let error = $state<string | null>(null);

  api.session().then((s) => (session = s), (e) => (error = String(e.message ?? e)));
</script>

<header>
  <strong>b-learn</strong>
  {#if session}<span class="muted">v{session.version}</span>{/if}
  <a href="/">Classic UI</a>
</header>

<main>
  {#if error}
    <p class="error">{error}</p>
  {:else if !session}
    <p class="muted">Loading...</p>
  {:else if session.store}
    <h1>{session.store.name}</h1>
    <p class="muted">{session.store.path}</p>
  {:else}
    <p>No store is open. Open one in the classic UI for now.</p>
  {/if}
</main>
