<script lang="ts">
  import { enhance } from "$app/forms";
  import { formDrafts } from "$lib/components/form/formDrafts.svelte";
  import { FormSubmission } from "$lib/components/form/formSubmission.svelte";
  import FormStatus from "./FormStatus.svelte";
  import type { ItemChoice, ItemRow } from "./itemChoice";
  import MoveButtons from "./MoveButtons.svelte";

  interface Props {
    label: string;
    rows: ItemRow[];
    choice: ItemChoice;
    /** The action that moves an item, in a list that's put in order by hand */
    moveAction?: string;
  }

  let { label, rows, choice, moveAction }: Props = $props();

  const submission = new FormSubmission();
  const savedCount = $derived(rows.filter(row => row.id !== undefined).length);
</script>

<ol aria-label={label}>
  {#each rows as row, index (row.key)}
    <li class:chosen={row.key === choice.key} class:picked={choice.picked}>
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the address is a query on the page it's on -->
      <a id="row-{row.key}" href="?item={row.key}" aria-current={row.key === choice.key ? "true" : undefined} data-sveltekit-noscroll>
        {#if row.imageURL !== undefined}
          <span class="thumbnail">
            {#if row.imageURL}<img src={row.imageURL} alt="" loading="lazy" />{/if}
          </span>
        {/if}
        <span class="text">
          {#if row.above}<span class="detail">{row.above}</span>{/if}
          <strong>{row.title}</strong>
          {#if row.below}<span class="detail">{row.below}</span>{/if}
        </span>
        {#if formDrafts.has(row.key)}<span class="unsaved">Unsaved</span>{/if}
      </a>
      {#if moveAction && row.id !== undefined}
        <form method="POST" action={moveAction} use:enhance={submission.submit}>
          <input type="hidden" name="id" value={row.id} />
          <MoveButtons name={row.title} first={index === 0} last={index === savedCount - 1} />
        </form>
      {/if}
    </li>
  {/each}
</ol>
{#if moveAction}<FormStatus status={submission.status} />{/if}

<style>
  ol {
    min-width: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
  }

  a {
    display: flex;
    flex: 1;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    min-height: 3rem;
    padding: var(--space-1) var(--space-2);
    color: inherit;
    text-decoration-color: transparent;
    transition: text-decoration-color var(--duration-quick) var(--ease-out);
  }

  form {
    padding-right: var(--space-1);
  }

  .thumbnail {
    display: grid;
    flex: none;
    place-items: center;
    width: 2.5rem;
    height: 3.5rem;

    img {
      max-height: 100%;
      filter: var(--filter-picture);
    }
  }

  .text {
    display: grid;
    flex: 1;
    min-width: 0;
    line-height: 1.35;
    overflow-wrap: anywhere;

    strong {
      font-weight: 700;
    }
  }

  .detail {
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 500;
  }

  .unsaved {
    flex: none;
    color: var(--red-text);
    font-size: var(--type-small);
    font-weight: 700;
  }

  @media (hover: hover) {
    a:hover {
      text-decoration-color: var(--red);
    }
  }

  /* On a narrow screen the list is on its own, so no row is the open one */
  @media (min-width: 64.01rem) {
    .chosen {
      background: var(--ink);
      color: var(--paper);

      .detail,
      .unsaved {
        color: inherit;
      }
    }
  }
</style>
