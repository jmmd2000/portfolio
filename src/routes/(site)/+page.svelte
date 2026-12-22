<script lang="ts">
  import { resolve } from "$app/paths";
  import PageHead from "$lib/components/head/PageHead.svelte";
  import PersonStructuredData from "$lib/components/head/PersonStructuredData.svelte";
  import ArticleRow from "$lib/components/home/ArticleRow.svelte";
  import CurrentlyRows from "$lib/components/home/CurrentlyRows.svelte";
  import PlumBand from "$lib/components/plum/PlumBand.svelte";
  import FeaturedProject from "$lib/components/projects/FeaturedProject.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const allProjectsText = $derived(data.projectCount === 1 ? "All projects" : `All ${data.projectCount} projects`);
</script>

<PageHead description="James Doyle, a software engineer from Dublin." />
<PersonStructuredData profile={data.profile} socials={data.socials} />

{#if data.featuredProjects.length > 0}
  <section class="home-section" aria-labelledby="projects-heading">
    <h2 class="section-title" id="projects-heading">Projects</h2>
    <ol class="projects">
      {#each data.featuredProjects as project, index (project.id)}
        {@const large = index === 0 || data.featuredProjects.length === 2}
        <li class:large><FeaturedProject {project} {large} imageLoading={index === 0 ? "eager" : "lazy"} /></li>
      {/each}
    </ol>
    <a class="more label" href={resolve("/projects")}>{allProjectsText}</a>
  </section>
{/if}

{#if data.articles.length > 0}
  <section class="home-section" aria-labelledby="articles-heading">
    <h2 class="section-title" id="articles-heading">Articles</h2>
    <ol class="articles">
      {#each data.articles as article (article.slug)}
        <li><ArticleRow {article} /></li>
      {/each}
    </ol>
    {#if data.articleCount > data.articles.length}
      <a class="more label" href={resolve("/articles")}>All {data.articleCount} articles</a>
    {/if}
  </section>
{/if}

<PlumBand plum={data.plum} />

{#if data.currentlyRows.length > 0}
  <section class="home-section" aria-labelledby="currently-heading">
    <h2 class="section-title" id="currently-heading">Currently</h2>
    <CurrentlyRows rows={data.currentlyRows} />
  </section>
{/if}

<style>
  .home-section {
    padding: var(--space-4) var(--page-padding);
    border-bottom: var(--rule-section);

    &:last-of-type {
      border-bottom: none;
    }
  }

  .section-title {
    color: var(--ink);
  }

  .projects,
  .articles {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  /* A large project takes the full width, and the others go two to a row. With two projects both are large, so no row is half empty */
  .projects {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);

    > .large {
      grid-column: 1 / -1;
    }
  }

  /* Takes off the space above the first row and below the last, so the section's own space is all that shows */
  .articles {
    margin-block: calc(var(--space-2) * -1);

    > li + li {
      border-top: var(--rule-row);
    }
  }

  .more {
    display: inline-block;
    margin: var(--space-3) 0 calc(var(--space-1) * -1);
    padding-block: var(--space-1);
  }

  @media (max-width: 47.5rem) {
    .projects {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media print {
    .articles {
      margin-block: 0;
    }
  }
</style>
