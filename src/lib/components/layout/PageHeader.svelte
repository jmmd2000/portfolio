<script lang="ts">
  import { fitText } from "$lib/attachments/fitText";

  interface Props {
    title: string;
  }

  let { title }: Props = $props();
</script>

<header class="red-block">
  <h1 class="fitted-line" {@attach fitText(9)}><span class="part">{title}</span></h1>
</header>

<style>
  header {
    padding: var(--space-4) var(--page-padding);
    border-bottom: var(--rule-section);
  }

  h1 {
    /* Close to the fitted size, so the heading barely moves when fitText runs */
    font-size: min(9rem, 24vw);
  }
</style>
