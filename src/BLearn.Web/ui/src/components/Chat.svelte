<script lang="ts">
  import { tick } from "svelte";
  import { app, ask, closeConversation, loadChatList, openConversation, toggleChat } from "../lib/state.svelte";
  import ConnectPrompt from "./ConnectPrompt.svelte";

  // Conversations with agents, in a floating window that minimizes to its title bar.
  const chat = app.chat;
  const conv = $derived(chat.convId ? chat.conv : null);
  const following = $derived(!!conv);
  const answering = $derived(conv ? app.agents.agents.find(a => a.work?.queue === "ask" && a.state === "working") : undefined);
  const chipText = $derived(chat.draft?.quote ? `About: “${chat.draft.quote}”` : chat.draft?.factIndex != null ? `About fact ${chat.draft.factIndex + 1}` : "");
  const placeholder = $derived(following ? "Follow up…" : `Ask about ${app.current?.concept.title ?? "this"}…`);
  const locked = $derived(!!conv?.awaitingReply);

  let body = $state<HTMLDivElement>();
  let input = $state<HTMLTextAreaElement>();
  let atBottom = true;

  // Keep the reader's place: follow the bottom on a new conversation or message, or when they were already at the bottom.
  let lastKey = "";
  $effect(() => {
    const key = conv ? `conv:${conv.id}:${conv.messages.length}:${conv.awaitingReply}` : `list:${chat.scope}`;
    const changed = key !== lastKey;
    lastKey = key;
    if (!conv || chat.min) return;
    tick().then(() => { if (body && (changed || atBottom)) body.scrollTop = body.scrollHeight; });
  });

  // Focus the compose box when asked (opening the chat, starting or opening a conversation).
  $effect(() => {
    if (!chat.focus || chat.min) return;
    tick().then(() => input?.focus());
  });

  function send() {
    const text = chat.text.trim();
    if (!text) return;
    chat.text = "";
    ask({ ...(following ? { conversationId: chat.convId } : chat.draft ?? {}), text });
  }

  async function setScope(s: "concept" | "all") { chat.scope = s; await loadChatList(); }
</script>

{#if app.session?.store}
  <div id="chat" class:min={chat.min} role="complementary" aria-label="Questions">
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="chat-head" onclick={e => { if (!(e.target as Element).closest("#chatBack, #chatToggle")) toggleChat(); }}>
      {#if conv}
        <button class="btn small" id="chatBack" title="All conversations" onclick={closeConversation}>←</button>
        <b>{conv.conceptTitle || "Conversation"}</b>
      {:else}
        <b>Questions{chat.list.some(c => c.awaitingReply) ? " · waiting for an agent" : ""}</b>
      {/if}
      {#if chat.unread}<span class="dot" title="New answer"></span>{/if}
      <button class="btn small" id="chatToggle" title={chat.min ? "Open" : "Minimize"} onclick={() => toggleChat()}>{chat.min ? "▴" : "▾"}</button>
    </div>

    {#if !chat.min}
      <div class="chat-body" bind:this={body} onscroll={() => { if (body) atBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 24; }}>
        {#if conv}
          {#if conv.quote}<div class="anchor">About: “{conv.quote}”</div>
          {:else if conv.factText}<div class="anchor">About fact {(conv.factIndex ?? 0) + 1}: {conv.factText}</div>{/if}
          {#each conv.messages as m (m.ordinal)}<div class="msg {m.role}">{@html m.html}</div>{/each}
          {#if conv.awaitingReply}
            {#if app.agents.connected}
              <div class="waiting"><span class="spinner"></span>{answering ? `Your agent is answering${answering.activity ? `: ${answering.activity}` : ""}` : "Waiting for your agent to pick this up."}</div>
            {:else}
              <ConnectPrompt context="this question" />
            {/if}
          {/if}
        {:else}
          <div class="row" style="margin-bottom:8px;font-size:13px">
            <button class="btn small" class:primary={chat.scope === "concept"} onclick={() => setScope("concept")}>This concept</button>
            <button class="btn small" class:primary={chat.scope === "all"} onclick={() => setScope("all")}>All</button>
          </div>
          {#each chat.list as c (c.id)}
            {@const last = c.messages[c.messages.length - 1]}
            <button class="conv" onclick={() => openConversation(c.id)}>{c.messages[0]?.text ?? ""}
              <small>{c.conceptTitle} · {c.awaitingReply ? "waiting for an answer" : `${c.messages.length} messages`} · {last ? new Date(last.at).toLocaleString() : ""}</small></button>
          {:else}
            <p style="color:var(--muted)">No questions yet. Ask below, or highlight any text on the page and choose “Ask about this”.</p>
          {/each}
        {/if}
      </div>

      <div class="chat-compose">
        {#if !app.agents.connected && !(following && locked)}<ConnectPrompt context="questions" />{/if}
        {#if !following && chipText}
          <div class="chip"><span>{chipText}</span><button class="btn small" aria-label="Remove" onclick={() => { chat.draft = null; chat.focus++; }}>×</button></div>
        {/if}
        <textarea bind:this={input} bind:value={chat.text} {placeholder} aria-label={placeholder} disabled={following && locked}
          onkeydown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}></textarea>
        <div class="row" style="justify-content:flex-end"><button class="btn primary" disabled={following && locked} onclick={send}>Send</button></div>
      </div>
    {/if}
  </div>
{/if}
