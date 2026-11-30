<script lang="ts">
  import { api } from "../lib/api";
  import { app, request } from "../lib/state.svelte";

  // Recall practice: each question, the learner's answer, the model answer and the facts it tests, then a score.
  const cur = app.current!;
  const c = cur.concept, questions = c.recallQuestions;
  let i = $state(0), right = $state(0), revealed = $state(false), answer = $state("");
  let input = $state<HTMLTextAreaElement>();

  const q = $derived(questions[i]);
  const tested = $derived(q ? q.factIndexes.map(n => cur.facts.find(f => f.index === n)).filter(f => !!f) : []);

  $effect(() => { if (!revealed && q) input?.focus(); });

  async function grade(correct: boolean) {
    if (correct) right++;
    await api("/api/learner/recall-answers", { method: "POST", body: {
      conceptId: c.id, answer: answer || "(no written answer)", questionIndex: q.index, correct } }).catch(() => {});
    i++;
    revealed = false;
    answer = "";
  }
  const close = () => (app.quiz = false);
</script>

<div id="quiz" role="dialog" aria-modal="true" aria-label="Quiz">
  <div class="box">
    {#if i >= questions.length}
      <h2>{right} of {questions.length}</h2>
      <p style="color:var(--muted)">Your answers are saved to your learning history.</p>
      <div class="row">
        <button class="btn primary" onclick={close}>Done</button>
        <button class="btn" onclick={() => { close(); request("recall"); }}>Ask for new questions</button>
      </div>
    {:else}
      <div style="color:var(--muted);font-size:13px">{c.title} · question {i + 1} of {questions.length}</div>
      <h2 style="margin:8px 0">{q.prompt}</h2>
      <textarea bind:this={input} bind:value={answer} placeholder="Your answer (optional)" aria-label="Your answer" disabled={revealed}></textarea>
      {#if revealed}
        <div class="answer"><b>Answer:</b> {q.answer}
          <div style="font-size:12px;color:var(--muted);margin-top:6px">From: {#each tested as f, j (f.index)}{#if j} · {/if}{@html f.html}{/each}</div>
        </div>
        <div class="row"><button class="btn primary" onclick={() => grade(true)}>I got it</button><button class="btn" onclick={() => grade(false)}>I missed it</button></div>
      {:else}
        <div class="row"><button class="btn primary" onclick={() => (revealed = true)}>Show answer</button><button class="btn" onclick={close}>Close</button></div>
      {/if}
    {/if}
  </div>
</div>
