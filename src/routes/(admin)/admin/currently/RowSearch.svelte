<!--
  @component
  A Currently row's search. Picking a result saves it in the row, or adds a row when there isn't one yet. A row whose
  service isn't known asks for it first. The page keeps `picks`, so a pick can be undone after another row was opened.
-->
<script lang="ts">
  import Search from "@lucide/svelte/icons/search";
  import { onDestroy, tick, untrack } from "svelte";
  import type { CoverResults, CoverSource } from "$lib/schemas/coverSearch";
  import type { CurrentlyRow } from "$lib/server/content/currently";
  import RowActions from "./RowActions.svelte";
  import ResultPictures from "./ResultPictures.svelte";
  import type { RowPicks } from "./rowPicks.svelte";
  import { rowSource, sourceTexts } from "./rowSource";
  import { ServiceSearch } from "./serviceSearch.svelte";
  import SourceChoice from "./SourceChoice.svelte";

  interface Props {
    /** "row-3", or "row-new" to add one */
    rowKey: string;
    row?: CurrentlyRow;
    picks: RowPicks;
    /** Called with the key of a row that was added */
    onadded: (key: string) => void | Promise<void>;
    ondeleted: () => void | Promise<void>;
  }

  let { rowKey, row, picks, onadded, ondeleted }: Props = $props();

  const headingID = $props.id();

  let pane = $state<HTMLElement>();
  let heading = $state<HTMLHeadingElement>();
  let noticeSpace = $state<HTMLDivElement>();
  let chosenSource = $state<CoverSource | "">("");

  const savedSource = $derived(row ? rowSource(row) : null);
  const source = $derived(savedSource ?? (chosenSource || null));
  const search = new ServiceSearch(() => source);
  const notice = $derived(picks.notice(rowKey, row));
  const savingCover = $derived(picks.savingCover(rowKey));

  $effect(() => {
    if (source === "game") untrack(() => void search.loadPlayed());
  });

  onDestroy(() => search.stop());

  /** Shows what happened, and moves focus to the heading under it unless focus has gone somewhere else */
  async function showNotice(moveFocus: boolean): Promise<void> {
    await tick();
    const focusIsFree = document.activeElement === document.body || pane?.contains(document.activeElement);
    if (moveFocus && focusIsFree) heading?.focus({ preventScroll: true });
    noticeSpace?.scrollIntoView({ block: "nearest" });
  }

  async function pick(result: CoverResults[number]): Promise<void> {
    if (source === null || savingCover !== undefined) return;

    const query = search.query;
    if (!row) {
      const key = await picks.add(source, result);
      if (!pane) return;
      if (key) await onadded(key);
      else await showNotice(false);
      return;
    }

    const saved = await picks.pick(row, source, result);
    // The row may have been left, or something else typed, while it saved
    if (!pane) return;
    const typedSince = search.query !== query;
    if (saved && !typedSince) search.clear();
    await showNotice(saved && !typedSince);
  }

  async function undo(): Promise<void> {
    if (!row) return;
    await picks.undo(row);
    if (pane) await showNotice(true);
  }

  function searchOnEnter(event: KeyboardEvent): void {
    if (event.key === "Enter") void search.search();
  }
</script>

<section aria-labelledby={headingID} bind:this={pane}>
  <div class="notice" class:filled={notice} bind:this={noticeSpace}>
    <!-- On the page before it has any text, so a screen reader announces the text when it comes -->
    <p role="status" class:visually-hidden={!notice} class:error={notice?.kind === "error"}>{notice?.text ?? (savingCover === undefined ? "" : "Saving")}</p>
    {#if notice && picks.canUndo(row)}<button type="button" onclick={undo}>Undo</button>{/if}
  </div>

  <div class="content">
    <h2 id={headingID} class="item-name" tabindex="-1" bind:this={heading}>{row?.label ?? "New row"}</h2>

    {#if savedSource === null}
      <div class="needs-script"><SourceChoice legend="Search" bind:value={chosenSource} onchange={search.handleInput} /></div>
    {/if}

    {#if source}
      <div class="search needs-script">
        <Search size="1.5rem" aria-hidden="true" />
        <input
          type="search"
          aria-label={sourceTexts[source].placeholder}
          aria-describedby={headingID}
          placeholder={sourceTexts[source].placeholder}
          maxlength="200"
          autocomplete="off"
          data-focus-first
          bind:value={search.query}
          oninput={search.handleInput}
          onkeydown={searchOnEnter}
        />
      </div>

      <div class="results">
        {#if search.showsPlayed && (search.results.length > 0 || search.status.kind === "loading")}<h3>Last played</h3>{/if}
        <p role="status" class:visually-hidden={search.results.length > 0 || search.status.kind === "loading"} class:error={search.status.kind === "failed"}>{search.status.text}</p>
        {#if search.status.kind === "failed"}<button type="button" onclick={() => search.retry()}>Try again</button>{/if}
        <ResultPictures
          label={search.showsPlayed ? "Last played" : "Results"}
          {source}
          results={search.results}
          loadingText={search.status.kind === "loading" ? search.status.text : undefined}
          {row}
          {savingCover}
          onpick={pick}
        />
      </div>
    {/if}

    <RowActions {rowKey} {row} {ondeleted} />
  </div>
</section>

<style>
  section {
    container-type: inline-size;
    width: 100%;
  }

  .notice {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 0.35rem;
    scroll-margin-block: var(--space-2);
    font-weight: 700;

    p {
      min-width: 0;
      overflow-wrap: anywhere;
    }
  }

  .filled {
    min-height: 2.75rem;
    margin-bottom: var(--space-3);
  }

  .content {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }

  h2 {
    font-size: 1.375rem;
  }

  h3 {
    margin-bottom: var(--space-2);
    font-family: var(--font-body);
    font-size: 1rem;
    font-weight: 700;
    line-height: 1.2;
    text-transform: none;
  }

  .search {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    height: 3.5rem;
    padding-inline: var(--space-2);
    border: var(--rule-row);

    :global(svg) {
      flex: none;
    }

    &:focus-within {
      outline: 3px solid var(--red);
    }

    input {
      flex: 1;
      min-width: 0;
      height: 100%;
      padding: 0;
      border: 0;
      background: none;
      color: var(--ink);
      font: inherit;
      font-size: 1.25rem;
      caret-color: var(--red);
      outline: 0;

      /* Blue in some browsers. Escape clears the box too */
      &::-webkit-search-cancel-button {
        display: none;
      }

      &::placeholder {
        color: var(--muted);
        opacity: 1;
      }
    }
  }

  .results {
    p {
      font-weight: 600;
    }

    /* Nothing to show or say, so no gap is left for it */
    &:not(:has(ul, button)):has(p:empty) {
      display: contents;
    }
  }

  .error {
    color: var(--red-text);
  }

  button {
    min-width: 2.75rem;
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-weight: 700;
    text-decoration: underline;
    text-decoration-color: var(--red);
    text-decoration-thickness: 2px;
    text-underline-offset: 5px;
    cursor: pointer;
  }

  @media (scripting: none) {
    .needs-script {
      display: none;
    }
  }
</style>
