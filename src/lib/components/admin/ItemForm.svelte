<script lang="ts">
  import { untrack, type Snippet } from "svelte";
  import { enhance } from "$app/forms";
  import { EditForm } from "$lib/components/form/editForm.svelte";
  import FieldGrid from "$lib/components/form/FieldGrid.svelte";
  import type { FormValues } from "$lib/components/form/formDrafts.svelte";
  import type { FormResult } from "$lib/components/form/formResult";
  import Confirm from "./Confirm.svelte";
  import QuestionSpace from "./QuestionSpace.svelte";
  import SaveBar from "./SaveBar.svelte";

  interface Props {
    /** The item's name, or what the form adds, like "New job" */
    title: string;
    /** The name the delete question uses, when it isn't the title */
    itemName?: string;
    /** What unsaved text is kept under */
    draftKey: string;
    /** The item's id. Without one the form adds a new item */
    id?: number;
    addAction: string;
    updateAction?: string;
    deleteAction?: string;
    /** The saved text, or the empty fields of a form that adds. Undefined once the item was deleted somewhere else */
    saved: FormValues | undefined;
    /** This form's result when it was sent without JavaScript. Only the first render uses it */
    result?: (FormResult & { values?: FormValues }) | null;
    /** Called after the item is deleted. It loads the page's data again */
    ondeleted?: () => void | Promise<void>;
    children: Snippet<[form: EditForm]>;
  }

  let { title, itemName, draftKey, id, addAction, updateAction, deleteAction, saved, result, ondeleted, children }: Props = $props();

  const form = untrack(() => new EditForm({ draftKey, saved: () => saved, firstResult: result, onList: true, ondeleted: () => ondeleted?.() }));
</script>

<form method="POST" action={id === undefined ? addAction : updateAction} aria-label={title} use:enhance={form.submit} oninput={form.handleInput}>
  <h2 class="item-name" tabindex="-1">{title}</h2>
  {#if id !== undefined}<input type="hidden" name="id" value={id} />{/if}
  <FieldGrid>{@render children(form)}</FieldGrid>
  <QuestionSpace>
    <SaveBar {form} label={id === undefined ? "Add" : "Save"}>
      {#if id !== undefined && deleteAction}<Confirm verb="Delete" name={itemName ?? title} formaction={deleteAction} />{/if}
    </SaveBar>
  </QuestionSpace>
</form>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    width: 100%;
    max-width: 48rem;
  }

  h2 {
    font-size: 1.375rem;
  }
</style>
