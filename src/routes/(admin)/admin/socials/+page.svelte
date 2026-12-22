<script lang="ts">
  import { tick, untrack } from "svelte";
  import { enhance } from "$app/forms";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import AddLink from "$lib/components/admin/AddLink.svelte";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import Confirm from "$lib/components/admin/Confirm.svelte";
  import FormStatus from "$lib/components/admin/FormStatus.svelte";
  import MoveButtons from "$lib/components/admin/MoveButtons.svelte";
  import QuestionSpace from "$lib/components/admin/QuestionSpace.svelte";
  import SaveBar from "$lib/components/admin/SaveBar.svelte";
  import { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import type { FormValues } from "$lib/components/form/formDrafts.svelte";
  import { FormSubmission } from "$lib/components/form/formSubmission.svelte";
  import type { PageProps } from "./$types";

  let { data, form: result }: PageProps = $props();

  /** Every link's text in one form. A field's name ends in its link's id, or in "new" for the empty row that adds one */
  function linkValues(): FormValues {
    const values: FormValues = { "name-new": "", "url-new": "" };
    for (const social of data.socials) {
      values[`name-${social.id}`] = social.name;
      values[`url-${social.id}`] = social.url;
    }
    return values;
  }

  const form = new EditForm({ draftKey: "socials", onList: true, saved: linkValues, firstResult: untrack(() => result), onsaved: closeNewRow });
  // A deleted link's unsaved text goes with it
  const rowActions = new FormSubmission(null, rowForm => {
    const id = new FormData(rowForm).get("id");
    form.discard([`name-${id}`, `url-${id}`]);
  });

  const adding = $derived(page.url.searchParams.has("add") || form.values["name-new"] !== "" || form.values["url-new"] !== "");

  /** Links that were deleted somewhere else while they had unsaved text here. Saving adds them again */
  const deletedIDs = $derived(
    Object.keys(form.values)
      .filter(field => field.startsWith("name-") && field !== "name-new")
      .map(field => field.slice("name-".length))
      .filter(id => !data.socials.some(social => String(social.id) === id))
  );

  async function closeNewRow(): Promise<void> {
    if (page.url.searchParams.has("add")) await goto(resolve("/admin/socials"), { replaceState: true, noScroll: true, keepFocus: true });
  }

  async function openNewRow(event: MouseEvent): Promise<void> {
    event.preventDefault();
    await goto(resolve("/admin/socials?add"), { noScroll: true, keepFocus: true });
    await tick();
    document.querySelector<HTMLElement>('[name="name-new"]')?.focus();
  }
</script>

<!-- `key` names the row's text in the form, and `sentAs` its fields when they're sent -->
{#snippet fields(key: string, sentAs: string)}
  <Field label="Name" hideLabel name="name-{sentAs}" bind:value={form.values[`name-${key}`]} error={form.errors[`name-${sentAs}`]?.[0]} />
  <Field
    label="Address"
    hideLabel
    name="url-{sentAs}"
    placeholder={key === "new" ? "https:// or mailto:" : undefined}
    bind:value={form.values[`url-${key}`]}
    error={form.errors[`url-${sentAs}`]?.[0]}
  />
{/snippet}

<AdminPage title="Socials" description="Edit the socials links.">
  {#snippet actions()}
    <AddLink href="?add" label="Add link" onclick={openNewRow} />
  {/snippet}

  <!-- The move and delete buttons name these forms, because they sit inside the form that saves the text -->
  {#each data.socials as social (social.id)}
    <form id="move-{social.id}" hidden method="POST" action="?/move" use:enhance={rowActions.submit}><input type="hidden" name="id" value={social.id} /></form>
    <form id="delete-{social.id}" hidden method="POST" action="?/delete" use:enhance={rowActions.submit}><input type="hidden" name="id" value={social.id} /></form>
  {/each}

  <form class="links" method="POST" action="?/save" aria-label="Links" use:enhance={form.submit} oninput={form.handleInput}>
    <div class="columns" aria-hidden="true"><span>Name</span><span>Address</span></div>
    <QuestionSpace>
      <ol>
        {#each data.socials as social, index (social.id)}
          <li aria-label={social.name}>
            {@render fields(String(social.id), String(social.id))}
            <div class="buttons">
              <MoveButtons name={social.name} form="move-{social.id}" first={index === 0} last={index === data.socials.length - 1} />
              <Confirm verb="Delete" name={social.name} form="delete-{social.id}" />
            </div>
          </li>
        {/each}
        {#each deletedIDs as id (id)}
          <li aria-label="Deleted link">
            {@render fields(id, `new-${id}`)}
            <p class="deleted">Deleted somewhere else</p>
          </li>
        {/each}
        {#if adding}
          <li aria-label="New link">{@render fields("new", "new")}</li>
        {/if}
      </ol>
      <SaveBar {form} />
      <FormStatus status={rowActions.status} />
    </QuestionSpace>
  </form>
</AdminPage>

<style>
  .links {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
    width: 100%;
    max-width: 60rem;
  }

  .columns,
  li {
    display: grid;
    grid-template-columns: 12rem minmax(0, 1fr) 11rem;
    align-items: start;
    gap: var(--space-2);
  }

  .columns {
    font-size: var(--type-small);
    font-weight: 600;
  }

  ol {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-1);
    margin: 0 0 var(--space-1);
    padding: 0;
    list-style: none;
  }

  .buttons {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .deleted {
    align-self: center;
    color: var(--red-text);
    font-size: var(--type-small);
    font-weight: 600;
  }

  @media (max-width: 47.5rem) {
    .columns {
      display: none;
    }

    ol {
      gap: var(--space-3);
    }

    li {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-1);
    }
  }
</style>
