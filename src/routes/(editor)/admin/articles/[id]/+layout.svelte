<script lang="ts">
  import { page } from "$app/state";
  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

<!-- The editor holds its text in state, so each article gets a new editor -->
{#key page.params.id}
  {@render children()}
{/key}
