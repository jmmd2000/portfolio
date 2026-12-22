<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import Button from "$lib/components/form/Button.svelte";
  import type { EditForm } from "$lib/components/form/editForm.svelte";
  import Confirm from "./Confirm.svelte";
  import FormStatus from "./FormStatus.svelte";

  interface Props {
    form: EditForm;
    label?: string;
    /** Buttons at the far end, such as Delete. Their questions need a QuestionSpace around the bar */
    children?: Snippet;
  }

  let { form, label = "Save", children }: Props = $props();

  let bar = $state<HTMLDivElement>();

  /** The Discard button goes once there's nothing to discard, so focus moves to Save */
  async function discard(): Promise<void> {
    form.discard();
    await tick();
    bar?.querySelector("button")?.focus();
  }
</script>

<div class="bar" bind:this={bar}>
  <Button type="submit" variant="primary">{label}</Button>
  <div class="state">
    <FormStatus status={form.status} />
    {#if form.hasChanges}
      <Confirm verb="Discard" name="unsaved changes" onconfirm={discard} />
    {/if}
  </div>
  {@render children?.()}
</div>

<style>
  .bar {
    display: flex;
    align-items: start;
    gap: var(--space-2);
    padding-top: var(--space-2);
  }

  .state {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-2);
    min-width: 0;
    min-height: 2.75rem;
  }
</style>
