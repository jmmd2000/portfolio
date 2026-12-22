<script lang="ts">
  import Button from "$lib/components/form/Button.svelte";

  interface Props {
    address: string;
    /** The image's name, for the button's label */
    name: string;
  }

  let { address, name }: Props = $props();

  let result = $state<"copied" | "failed">();
  let resetTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    return () => clearTimeout(resetTimer);
  });

  async function copy(): Promise<void> {
    clearTimeout(resetTimer);
    // Cleared first, so the same result twice in a row is announced twice
    result = undefined;
    try {
      await navigator.clipboard.writeText(address);
      result = "copied";
    } catch {
      result = "failed";
    }
    resetTimer = setTimeout(() => (result = undefined), 4000);
  }
</script>

<Button small aria-label="Copy address of {name}" onclick={copy}>
  {#if result === "copied"}Copied{:else if result === "failed"}Not copied{:else}Copy address{/if}
</Button>
<span class="visually-hidden" role="status">{result === "copied" ? `${name} copied` : result === "failed" ? `${name} not copied` : ""}</span>
