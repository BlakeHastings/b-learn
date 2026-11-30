<script lang="ts">
  import { app, ask } from "../lib/state.svelte";

  const cur = $derived(app.current!);
  const check = $derived(cur.concept.check);
  const marks = {
    supports: ["✓", "Checker: the quotes support this fact"],
    partial: ["◐", "Checker: only partly supported"],
    unsupported: ["✗", "Checker: not supported by its quotes"],
  } as const;
</script>

<div class="checked-by">
  {#if check}Independently checked by {check.session} on {new Date(check.at).toLocaleDateString()}{:else}Not independently checked yet.{/if}
</div>
<ul class="facts">
  {#each cur.facts as f (f.index)}
    <li>
      <div class="ftext" class:unverified-fact={!f.verified}>
        {@html f.html}{#each f.evidence as e, i (i)}<sup class="cite" class:stale={e.stale} data-fact={f.index} data-ev={i}>[{e.id}]</sup>{/each}{#if f.check}<span class="verdict {f.check.verdict}" title={marks[f.check.verdict][1] + (f.check.note ? ": " + f.check.note : "")}>{marks[f.check.verdict][0]}</span>{/if}
        {#if !f.verified}<div class="label" style="font-size:12px">evidence is stale or below this source's required trust</div>{/if}
      </div>
      <button class="btn small" title="Ask an agent to explain this fact in the chat"
        onclick={() => ask({ factIndex: f.index, text: "Can you explain this fact in plain terms?" })}>Teach me</button>
    </li>
  {/each}
</ul>
