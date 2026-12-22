<script lang="ts">
  import PageHead from "$lib/components/head/PageHead.svelte";
  import PageHeader from "$lib/components/layout/PageHeader.svelte";
  import ProjectDetail from "$lib/components/projects/ProjectDetail.svelte";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

<PageHead title="Projects" description="Things James Doyle has built, from a music review site to a falling sand simulation." />

<PageHeader title="Projects" />

<div class="projects">
  {#if data.projects.length > 0}
    <ol>
      {#each data.projects as project, index (project.id)}
        <li><ProjectDetail {project} imageSrcset={project.imageSrcset} headingLevel="h2" imageLoading={index === 0 ? "eager" : "lazy"} /></li>
      {/each}
    </ol>
  {:else}
    <p class="empty">Nothing here yet.</p>
  {/if}
</div>

<style>
  .projects {
    padding: var(--space-1) var(--page-padding);
  }

  .empty {
    padding-block: var(--space-4);
  }

  ol {
    margin: 0;
    padding: 0;
    list-style: none;

    > li + li {
      border-top: var(--rule-row);
    }
  }
</style>
