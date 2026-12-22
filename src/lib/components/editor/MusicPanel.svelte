<!--
  @component
  The editor's Music button and its panel, which searches Spotify. Picking a song or album inserts its tag.
-->
<script lang="ts">
  import Music from "@lucide/svelte/icons/music";
  import Search from "@lucide/svelte/icons/search";
  import { onDestroy } from "svelte";
  import type { MusicResult } from "$lib/schemas/musicSearch";
  import EditorPanel from "./EditorPanel.svelte";
  import type { Markup } from "./markdownInsert";
  import { MusicSearch } from "./musicSearch.svelte";

  interface Props {
    /** Called with the tag of a picked song or album, and a function that closes the panel */
    oninsert: (markup: Markup, closePanel: () => void) => void;
  }

  let { oninsert }: Props = $props();

  let searchBox = $state<HTMLInputElement>();
  const search = new MusicSearch();

  const groups = $derived([
    { name: "Songs", results: search.results.filter(result => result.kind === "track") },
    { name: "Albums", results: search.results.filter(result => result.kind === "album") },
  ]);

  onDestroy(() => search.clear());

  function handleToggle(open: boolean): void {
    if (open) searchBox?.focus();
    else search.clear();
  }

  function searchOnEnter(event: KeyboardEvent): void {
    if (event.key !== "Enter") return;

    // The box is inside the article's form, where Enter would save the article
    event.preventDefault();
    void search.search();
  }

  function retry(): void {
    // The button goes away while it searches, and would take focus with it
    searchBox?.focus();
    void search.search();
  }

  function tagMarkup({ kind, id }: MusicResult): Markup {
    return { kind: "block", block: `<div data-spotify-${kind}="${id}"></div>`, select: "" };
  }

  /** "Geese · Getting Killed" for a song and "Geese · 2025" for an album. The no-break space keeps the dot off the start of a line */
  function detail(result: MusicResult): string {
    return `${result.artists.join(", ")}\u00a0· ${result.albumName ?? result.releaseYear}`;
  }
</script>

<EditorPanel label="Music" ontoggle={handleToggle}>
  {#snippet icon()}<Music size="1.125em" aria-hidden="true" />{/snippet}
  {#snippet children(close)}
    <div class="search">
      <Search size="1.5rem" aria-hidden="true" />
      <input
        type="search"
        aria-label="Search Spotify"
        placeholder="Search Spotify"
        maxlength="200"
        autocomplete="off"
        bind:value={search.query}
        bind:this={searchBox}
        oninput={search.handleInput}
        onkeydown={searchOnEnter}
      />
    </div>

    <p role="status" class:visually-hidden={search.status.kind === "idle" || search.results.length > 0} class:error={search.status.kind === "failed"}>{search.status.text}</p>
    {#if search.status.kind === "failed"}<button type="button" class="retry" onclick={retry}>Try again</button>{/if}

    {#each groups as group (group.name)}
      {#if group.results.length > 0}
        <section aria-label={group.name}>
          <h3>{group.name}</h3>
          <ul>
            {#each group.results as result (result.id)}
              <li>
                <button type="button" class="result" onclick={() => oninsert(tagMarkup(result), close)}>
                  <span class="cover">
                    {#if result.coverURL}<img src={result.coverURL} alt="" referrerpolicy="no-referrer" />{/if}
                  </span>
                  <span class="text">
                    <strong>{result.name}</strong>
                    <span class="detail">{detail(result)}</span>
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        </section>
      {/if}
    {/each}
  {/snippet}
</EditorPanel>

<style>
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

      /* Blue in some browsers */
      &::-webkit-search-cancel-button {
        display: none;
      }

      &::placeholder {
        color: var(--muted);
        opacity: 1;
      }
    }
  }

  p {
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .error {
    color: var(--red-text);
  }

  button {
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    cursor: pointer;
  }

  .retry {
    justify-self: start;
    min-height: 2.75rem;
    font-weight: 700;
    text-decoration: underline;
    text-decoration-color: var(--red);
    text-decoration-thickness: 2px;
    text-underline-offset: 5px;
  }

  section + section {
    margin-top: var(--space-1);
  }

  h3 {
    margin-bottom: var(--space-1);
    color: var(--red-text);
    font-size: var(--type-label);
    font-weight: 900;
  }

  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .result {
    display: grid;
    grid-template-columns: 3rem minmax(0, 1fr);
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    padding-block: 0.25rem;
    line-height: 1.35;
    text-align: start;

    &:focus-visible {
      outline: none;

      .cover {
        outline: 3px solid var(--red);
        outline-offset: 3px;
      }
    }
  }

  .cover {
    aspect-ratio: 1;
    background: var(--sunken);
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: var(--filter-picture);
  }

  strong,
  .detail {
    display: -webkit-box;
    overflow: hidden;
    overflow-wrap: anywhere;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }

  strong {
    font-weight: 700;
  }

  .detail {
    color: var(--muted);
    font-size: var(--type-small);
  }

  @media (hover: hover) {
    .result:hover .cover {
      outline: 3px solid var(--red);
      outline-offset: 3px;
    }
  }
</style>
