<!--
  @component
  What can be done to a row under its search: show it on Home, type it in by hand, or delete it.
-->
<script lang="ts">
  import { tick } from "svelte";
  import { enhance } from "$app/forms";
  import Confirm from "$lib/components/admin/Confirm.svelte";
  import FormStatus from "$lib/components/admin/FormStatus.svelte";
  import QuestionSpace from "$lib/components/admin/QuestionSpace.svelte";
  import Checkbox from "$lib/components/form/Checkbox.svelte";
  import { EditForm } from "$lib/components/form/editForm.svelte";
  import { formDrafts } from "$lib/components/form/formDrafts.svelte";
  import type { CurrentlyRow } from "$lib/server/content/currently";

  interface Props {
    rowKey: string;
    /** Without a row there's nothing to show or delete yet */
    row?: CurrentlyRow;
    ondeleted: () => void | Promise<void>;
  }

  let { rowKey, row, ondeleted }: Props = $props();

  let element = $state<HTMLFormElement>();

  const form = new EditForm({
    saved: () => ({ shown: row?.shown ? "on" : "" }),
    onList: true,
    // The box may have been clicked again while the first click was saving
    onsaved: () => {
      if (form.hasChanges) element?.requestSubmit();
    },
    ondeleted: () => ondeleted(),
  });

  /** Saves the box once Svelte has its new value */
  async function saveShown(): Promise<void> {
    await tick();
    element?.requestSubmit();
  }
</script>

{#snippet typeItIn()}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the address is a query on the page it's on -->
  <a href="?item={rowKey}&typed" data-sveltekit-noscroll
    >Type it in{#if formDrafts.has(rowKey)}<span class="unsaved">, unsaved</span>{/if}</a
  >
{/snippet}

{#if row}
  <form method="POST" action="?/show" aria-label="{row.label} row" use:enhance={form.submit} bind:this={element}>
    <input type="hidden" name="id" value={row.id} />
    <QuestionSpace>
      <div class="actions">
        <span class="needs-script"><Checkbox label="Shown on Home" name="shown" bind:value={form.values.shown} onchange={saveShown} /></span>
        {@render typeItIn()}
        <div class="state"><FormStatus status={form.status} /></div>
        <Confirm verb="Delete" name={row.title} formaction="?/delete" />
      </div>
    </QuestionSpace>
  </form>
{:else}
  <div class="actions">{@render typeItIn()}</div>
{/if}

<style>
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: var(--space-3);
  }

  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 700;
    text-decoration-thickness: 2px;
  }

  .unsaved {
    color: var(--red-text);
  }

  .state {
    flex: 1;
  }

  /* On a phone the three actions take the whole row, so what was saved goes under them */
  @container (max-width: 32rem) {
    .actions {
      justify-content: space-between;
      column-gap: var(--space-2);
    }

    .state {
      order: 1;
      flex-basis: 100%;
    }
  }

  @media (scripting: none) {
    .needs-script {
      display: none;
    }
  }
</style>
