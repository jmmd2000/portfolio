<script lang="ts">
  import type { CoverResults, CoverSource } from "$lib/schemas/coverSearch";
  import { holdsResult } from "./rowContent";

  interface Props {
    label: string;
    source: CoverSource;
    results: CoverResults;
    /** Set while results load. With none to show yet, empty pictures hold their place */
    loadingText?: string;
    row?: { title: string; url: string | null; shown: boolean };
    /** The address of the cover that's being saved */
    savingCover?: string;
    onpick: (result: CoverResults[number]) => void;
  }

  let { label, source, results, loadingText, row, savingCover, onpick }: Props = $props();

  const emptyPictures = [0, 1, 2, 3, 4];
</script>

{#if results.length > 0}
  <ul aria-label={label} class:square={source === "album"} class:old={loadingText !== undefined}>
    {#each results as result (result.pageURL ?? result.coverURL)}
      <li>
        <button type="button" class:faded={savingCover !== undefined && savingCover !== result.coverURL} aria-disabled={savingCover !== undefined} onclick={() => onpick(result)}>
          <span class="picture">
            <img src={result.thumbnailURL} alt="" loading="lazy" referrerpolicy="no-referrer" />
            {#if savingCover === result.coverURL}<span class="strip">Saving</span>{/if}
          </span>
          <strong>{result.title}</strong>
          {#if row && holdsResult(row, result)}
            <span class="detail">{row.shown ? "Showing now" : "In this row"}</span>
          {:else if result.subtitle}
            <span class="detail">{result.subtitle}</span>
          {/if}
        </button>
      </li>
    {/each}
  </ul>
{:else if loadingText}
  <ul aria-hidden="true" class:square={source === "album"}>
    {#each emptyPictures as position (position)}
      <li>
        <span class="picture">
          {#if position === 0}<span class="strip">{loadingText}</span>{/if}
        </span>
      </li>
    {/each}
  </ul>
{/if}

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
    transition: opacity var(--duration-quick) var(--ease-out);
  }

  .old {
    opacity: 0.5;
  }

  button {
    display: grid;
    align-content: start;
    width: 100%;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    color: inherit;
    font: inherit;
    line-height: 1.35;
    text-align: start;
    cursor: pointer;
    transition: opacity var(--duration-quick) var(--ease-out);

    &[aria-disabled="true"] {
      cursor: default;
    }
  }

  .faded {
    opacity: 0.35;
  }

  .picture {
    position: relative;
    display: block;
    aspect-ratio: 2 / 3;
    margin-bottom: var(--space-1);
    background: var(--sunken);
  }

  /* An album's cover is square */
  .square .picture {
    aspect-ratio: 1;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: var(--filter-picture);
  }

  .strip {
    position: absolute;
    inset: auto 0 0;
    padding: 0.25rem 0.5rem;
    background: var(--ink);
    color: var(--paper);
    font-size: var(--type-small);
    font-weight: 700;
  }

  strong {
    font-weight: 700;
    overflow-wrap: anywhere;
  }

  .detail {
    color: var(--muted);
    font-size: var(--type-small);
    overflow-wrap: anywhere;
  }

  button:focus-visible {
    outline: none;

    .picture {
      outline: 3px solid var(--red);
      outline-offset: 3px;
    }
  }

  @media (hover: hover) {
    button:not([aria-disabled="true"]):hover .picture {
      outline: 3px solid var(--red);
      outline-offset: 3px;
    }
  }

  /* The pane is narrow on a phone, and beside the list on a small laptop */
  @container (max-width: 32rem) {
    ul {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
