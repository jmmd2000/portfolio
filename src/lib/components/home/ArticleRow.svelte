<script lang="ts">
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import { resolve } from "$app/paths";
  import type { ArticleListItem } from "$lib/server/content/articleList";

  interface Props {
    article: Pick<ArticleListItem, "slug" | "title" | "dayAndMonth" | "dateTime" | "readingMinutes">;
  }

  let { article }: Props = $props();
</script>

<a class="row" href={resolve("/(site)/articles/[slug]", { slug: article.slug })}>
  <time datetime={article.dateTime}>{article.dayAndMonth}</time>
  <h3 class="item-name">{article.title}</h3>
  <span class="minutes">{article.readingMinutes} minute read</span>
  <span class="arrow"><ArrowRight size="1.75rem" strokeWidth={2.5} aria-hidden="true" /></span>
</a>

<style>
  .row {
    display: grid;
    /* The first column fits the widest date, "28 Sept", so every title starts at the same place */
    grid-template-columns: 9rem minmax(0, 1fr) auto auto;
    column-gap: 1.5rem;
    align-items: center;
    padding-block: var(--space-2);
    text-decoration: none;
  }

  time {
    color: var(--red);
    font-family: var(--font-display);
    font-size: clamp(2rem, 3.6vw, 3rem);
    font-weight: 900;
    line-height: 1;
    text-transform: uppercase;
    white-space: nowrap;
  }

  h3 {
    transition: color var(--duration-quick) var(--ease-out);
  }

  .minutes {
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
  }

  .arrow {
    display: grid;
    /* The icon has empty space around it, so this puts the arrow's tip on the page edge */
    margin: 0 -0.25rem 0 0.5rem;
    transition:
      transform 250ms var(--ease-out),
      color var(--duration-quick) var(--ease-out);
  }

  .row:focus-visible {
    h3,
    .arrow {
      color: var(--red);
    }
  }

  @media (hover: hover) {
    .row:hover {
      h3,
      .arrow {
        color: var(--red);
      }

      .arrow {
        transform: translateX(0.25rem);
      }
    }
  }

  @media (max-width: 47.5rem) {
    .row {
      grid-template-columns: minmax(0, 1fr) auto;
      column-gap: var(--space-2);
    }

    h3 {
      grid-row: 2;
    }

    .minutes {
      grid-row: 3;
    }

    .arrow {
      grid-row: 2;
      grid-column: 2;
    }
  }
</style>
