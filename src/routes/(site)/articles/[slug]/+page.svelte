<script lang="ts">
  import ArrowRight from "@lucide/svelte/icons/arrow-right";
  import { resolve } from "$app/paths";
  import ArticleView from "$lib/components/articles/ArticleView.svelte";
  import PageHead from "$lib/components/head/PageHead.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead title={data.article.title} description={data.article.summary} noindex={data.article.draft} />

<ArticleView
  title={data.article.title}
  summary={data.article.summary}
  date={data.article.date}
  dateTime={data.article.dateTime}
  readingMinutes={data.article.readingMinutes}
  html={data.html}
  draft={data.article.draft}
  editID={data.article.editID}
/>

<nav class="more" aria-label="More articles">
  {#if data.nextArticle}
    <a class="next" href={resolve("/(site)/articles/[slug]", { slug: data.nextArticle.slug })}>
      <span class="item-name">Next: {data.nextArticle.title}</span>
      <span class="arrow"><ArrowRight size="2rem" strokeWidth={2.5} aria-hidden="true" /></span>
    </a>
  {/if}
  <a class="all label" href={resolve("/articles")}>All articles</a>
</nav>

<style>
  .more {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    justify-items: start;
    padding: var(--space-4) var(--page-padding);
    border-top: var(--rule-section);
  }

  .next {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: var(--space-3);
    align-items: center;
    width: 100%;
    text-decoration: none;
    transition: color var(--duration-quick) var(--ease-out);

    .item-name {
      font-size: clamp(1.5rem, 2.8vw, 2.5rem);
      line-height: 1.15;
      letter-spacing: -0.02em;
    }

    &:focus-visible {
      color: var(--red);
    }
  }

  .arrow {
    display: grid;
    /* The icon has empty space around it, so this puts the arrow's tip on the page edge */
    margin-right: -0.3125rem;
    transition: transform 250ms var(--ease-out);
  }

  .all {
    padding-block: var(--space-1);
  }

  @media (hover: hover) {
    .next:hover {
      color: var(--red);

      .arrow {
        transform: translateX(0.25rem);
      }
    }
  }
</style>
