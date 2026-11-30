<script lang="ts">
  import { ICONS, type IconName } from "../lib/icons";

  let { name }: { name: IconName } = $props();
</script>

<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html ICONS[name]}</svg>
