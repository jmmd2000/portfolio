<script lang="ts">
  import type { SubmissionStatus } from "$lib/components/form/formResult";

  interface Props {
    status?: SubmissionStatus;
  }

  let { status }: Props = $props();
</script>

<!-- On the page before it has any text, so a screen reader announces the text when it comes -->
<p role="status" class:error={status?.kind === "error"}>{status?.text ?? ""}</p>

<style>
  p {
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
    line-height: 1.4;
  }

  .error {
    color: var(--red-text);
  }
</style>
