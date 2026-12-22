<!--
  @component
  Keeps empty space under its content for the question a Confirm inside it asks.
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    children: Snippet;
  }

  let { children }: Props = $props();
</script>

<div>{@render children()}</div>

<style>
  div {
    position: relative;
    min-width: 0;
    padding-bottom: calc(var(--question-space) + var(--space-1));
  }
</style>
