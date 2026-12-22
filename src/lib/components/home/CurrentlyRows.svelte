<script lang="ts">
  import type { ShownCurrentlyRow } from "./nowPlayingRow";

  interface Props {
    rows: ShownCurrentlyRow[];
  }

  let { rows }: Props = $props();

  // Keyed by address, so a broken Spotify cover doesn't also hide the row's saved cover
  let failedImageURLs = $state<string[]>([]);
</script>

<ol class="currently">
  {#each rows as row (row.id)}
    <li>
      <svelte:element this={row.url ? "a" : "div"} class="row" href={row.url ?? undefined} rel={row.url ? "external" : undefined}>
        <span class="cover">
          {#if row.imageURL && !failedImageURLs.includes(row.imageURL)}
            {@const imageURL = row.imageURL}
            <img src={imageURL} alt="" loading="lazy" onerror={() => (failedImageURLs = [...failedImageURLs, imageURL])} />
          {:else}
            <span class="fallback" aria-hidden="true">{row.title}</span>
          {/if}
        </span>
        <span class="kind label">
          {#if row.live}
            <svg class="bars" viewBox="0 0 16 14" aria-hidden="true">
              <rect x="0" y="4" width="3" height="10" />
              <rect x="4.33" y="0" width="3" height="14" />
              <rect x="8.66" y="6" width="3" height="8" />
              <rect x="13" y="2" width="3" height="12" />
            </svg>
          {/if}
          {row.label}
        </span>
        <strong class="item-name">{row.title}</strong>
        {#if row.subtitle}<span class="subtitle">{row.subtitle}</span>{/if}
      </svelte:element>
    </li>
  {/each}
</ol>

<style>
  .currently {
    /* Four of the widest covers and the gaps between them fill the page's width */
    --cover-size: calc((var(--page-width) - 3 * var(--space-4)) / 4);

    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: grid;
    /* Never wider than its place in the list, so a long title wraps instead of widening it */
    grid-template-columns: minmax(0, auto);
    justify-items: start;
    max-width: var(--cover-size);
    text-decoration: none;
  }

  /*
   * Covers keep their own shape (a square album, a tall game, a wide banner) in a space of one height. They stand on
   * the bottom of it, so the text under every cover starts on the same line.
   */
  .cover {
    display: flex;
    align-items: end;
    height: var(--cover-size);
    margin-bottom: var(--space-2);
  }

  img {
    max-height: 100%;
    border: var(--rule-row);
  }

  .fallback {
    display: grid;
    place-items: center;
    width: var(--cover-size);
    max-width: 100%;
    height: 100%;
    padding: var(--space-2);
    overflow: hidden;
    background: var(--ink);
    color: var(--paper);
    font-family: var(--font-display);
    font-size: var(--type-medium);
    font-weight: 900;
    line-height: 1;
    text-align: center;
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }

  .kind {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.25rem;
    color: var(--red-text);
    overflow-wrap: anywhere;
  }

  .bars {
    flex: none;
    width: 1rem;
    height: 0.875rem;
    fill: currentColor;

    rect {
      transform-box: fill-box;
      transform-origin: bottom;
    }
  }

  /* The bars only show while a track is playing, so a slow wave runs along them the whole time */
  @media (prefers-reduced-motion: no-preference) {
    .bars rect {
      animation: wave 2.4s ease-in-out infinite;

      &:nth-child(2) {
        animation-delay: 0.3s;
      }

      &:nth-child(3) {
        animation-delay: 0.6s;
      }

      &:nth-child(4) {
        animation-delay: 0.9s;
      }
    }
  }

  @keyframes wave {
    0%,
    100% {
      transform: scaleY(1);
    }

    50% {
      transform: scaleY(0.35);
    }
  }

  strong {
    transition: color var(--duration-quick) var(--ease-out);
  }

  .subtitle {
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  a.row:focus-visible strong {
    color: var(--red);
  }

  @media (hover: hover) {
    a.row:hover strong {
      color: var(--red);
    }
  }

  /* Equal columns, two of them on a phone. The space for a cover is as tall as its column is wide */
  @media (max-width: 47.5rem) {
    .currently {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
      gap: var(--space-3) var(--space-2);
    }

    .cover {
      width: 100%;
      height: auto;
      aspect-ratio: 1;
    }
  }
</style>
