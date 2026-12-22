<script lang="ts">
  import { enhance } from "$app/forms";
  import { FormSubmission } from "$lib/components/form/formSubmission.svelte";
  import SubmissionMessage from "$lib/components/form/SubmissionMessage.svelte";
  import ConfirmDelete from "./ConfirmDelete.svelte";
  import MoveButtons from "./MoveButtons.svelte";

  interface Props {
    id: number;
    name: string;
    deleteAction?: string;
    moveAction?: string;
    first?: boolean;
    last?: boolean;
  }

  let { id, name, deleteAction, moveAction, first = false, last = false }: Props = $props();

  const submission = new FormSubmission();
</script>

<form method="POST" use:enhance={submission.submit}>
  <input type="hidden" name="id" value={id} />
  {#if moveAction}
    <MoveButtons formaction={moveAction} {first} {last} />
  {/if}
  {#if deleteAction}
    <ConfirmDelete {name} formaction={deleteAction} />
  {/if}
  <SubmissionMessage status={submission.status} />
</form>

<style>
  form {
    display: flex;
    flex-wrap: wrap;
    justify-content: end;
    align-items: start;
    gap: var(--space-1);
  }
</style>
