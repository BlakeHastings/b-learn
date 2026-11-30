<script lang="ts">
  // The note's headings, with the one being read highlighted as the page scrolls.
  let { article, rendered }: { article: HTMLElement | undefined; rendered: number } = $props();

  interface Head { id: string; text: string; level: "" | "sub" | "sub2" }
  let heads = $state<Head[]>([]);
  let on = $state("");

  $effect(() => {
    void rendered;
    if (!article) return;
    const els = [...article.querySelectorAll<HTMLElement>("h2, h3, h4, details.section > summary")].filter(h => !h.closest(".work-list"));
    els.forEach((h, i) => { h.id ||= `sec-${i}`; });
    const list: Head[] = els.map(h => ({
      id: h.id,
      text: (h.tagName === "SUMMARY" ? h.firstChild?.textContent : h.textContent)?.trim() ?? "",
      level: h.tagName === "H3" ? "sub" : h.tagName === "H4" ? "sub2" : "",
    }));
    heads = list;
    update(list);
  });

  function update(list: Head[]) {
    let cur = list[0]?.id ?? "";
    for (const h of list) { const t = document.getElementById(h.id); if (t && t.getBoundingClientRect().top < 140) cur = h.id; }
    on = cur;
  }
  let frame = 0;
  const onScroll = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => update(heads)); };

  function go(id: string) {
    const target = document.getElementById(id);
    if (target?.tagName === "SUMMARY") (target.parentElement as HTMLDetailsElement).open = true;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
</script>

<svelte:window onscroll={onScroll} />

<nav id="toc" aria-label="On this page">
  {#if heads.length}
    <h3>On this page</h3>
    {#each heads as h (h.id)}
      <button class={h.level} class:on={h.id === on} onclick={() => go(h.id)}>{h.text}</button>
    {/each}
  {/if}
</nav>
