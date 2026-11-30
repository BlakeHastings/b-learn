<script lang="ts">
  import { attachLine, toast } from "../lib/state.svelte";

  function copy() {
    navigator.clipboard.writeText(attachLine()).then(() => toast("Copied. Paste it into your agent."), () => toast("Select the text and copy it."));
  }
</script>

<pre class="attach">{attachLine()}</pre>
<button class="btn primary" onclick={copy}>Copy</button>
