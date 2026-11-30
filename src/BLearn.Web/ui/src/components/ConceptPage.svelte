<script lang="ts">
  import { app } from "../lib/state.svelte";
  import Note from "./Note.svelte";
  import Side from "./Side.svelte";
  import Toc from "./Toc.svelte";

  let article = $state<HTMLElement>();
  /** Bumped after the note renders, so the table of contents re-reads its headings. */
  let rendered = $state(0);
</script>

<main id="conceptView">
  <Toc {article} {rendered} />
  <article id="note" bind:this={article}>
    {#if app.missing}
      <p>No concept <code>{app.missing}</code>.</p>
    {:else if app.current}
      <Note onrendered={() => rendered++} />
    {/if}
  </article>
  <aside id="side">{#if app.current}<Side />{/if}</aside>
</main>
