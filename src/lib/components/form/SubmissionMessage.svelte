<script lang="ts">
  import FormMessage from "./FormMessage.svelte";
  import type { SubmissionStatus } from "./formSubmission.svelte";

  interface Props {
    status?: SubmissionStatus;
  }

  let { status }: Props = $props();
</script>

{#if status}
  <FormMessage status={status.kind}>{status.text}</FormMessage>
{/if}
