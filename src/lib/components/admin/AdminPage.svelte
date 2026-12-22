<script lang="ts">
  import type { Snippet } from "svelte";
  import PageHead from "$lib/components/head/PageHead.svelte";

  interface Props {
    title: string;
    description: string;
    /** Beside the title, like a link that adds an item */
    actions?: Snippet;
    children: Snippet;
  }

  let { title, description, actions, children }: Props = $props();
</script>

<PageHead {title} {description} noindex />

<div class="head">
  <h1>{title}</h1>
  {@render actions?.()}
</div>
<div class="content">
  {@render children()}
</div>

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: end;
    gap: var(--space-2);
    margin-bottom: var(--space-3);
  }

  h1 {
    font-size: var(--type-large);
    font-weight: 900;
    line-height: 1;
    overflow-wrap: anywhere;
  }

  .content {
    display: grid;
    gap: var(--space-4);
    justify-items: start;

    > :global(:where(*)) {
      max-width: 100%;
    }
  }
</style>
