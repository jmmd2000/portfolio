<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import type { HTMLAnchorAttributes } from "svelte/elements";

  interface Props extends HTMLAnchorAttributes {
    label: string;
    /** Marks text that was typed for a new item and isn't saved */
    unsaved?: boolean;
  }

  let { label, unsaved = false, ...linkAttributes }: Props = $props();
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the address is a query on the page it's on -->
<a data-sveltekit-noscroll {...linkAttributes}>
  <Plus size="1.25rem" aria-hidden="true" />
  <span
    >{label}{#if unsaved}<span class="unsaved">, unsaved</span>{/if}</span
  >
</a>

<style>
  a {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    min-height: 2.75rem;
    font-weight: 700;
    text-decoration-color: transparent;
    transition: text-decoration-color var(--duration-quick) var(--ease-out);
  }

  .unsaved {
    color: var(--red-text);
  }

  @media (hover: hover) {
    a:hover {
      text-decoration-color: var(--red);
    }
  }
</style>
