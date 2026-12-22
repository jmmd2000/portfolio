<script module lang="ts">
  import type { Project } from "$lib/server/content/projects";

  /** Only the fields the project shows, so the admin preview can pass what's typed before it's saved */
  export type ProjectDetailFields = Pick<Project, "id" | "title" | "description" | "imageURL" | "liveURL" | "liveLabel" | "sourceURL" | "stack" | "year" | "highlights">;

  const stackList = new Intl.ListFormat("en-GB", { type: "conjunction" });
</script>

<script lang="ts">
  import { trackEvent } from "$lib/analytics";
  import LinkArrow from "$lib/components/links/LinkArrow.svelte";

  interface Props {
    project: ProjectDetailFields;
    headingLevel: "h2" | "h3";
    imageLoading?: "eager" | "lazy";
  }

  let { project, headingLevel, imageLoading = "lazy" }: Props = $props();

  function trackProjectLink(kind: "live" | "source"): void {
    trackEvent({ name: "project-link", data: { project: project.title, kind } });
  }

  // The address that failed, so a new address in the admin preview gets its own try
  let failedImageURL = $state<string>();
</script>

<article class="project" id="project-{project.id}">
  <span class="shot">
    {#if failedImageURL === project.imageURL}
      <span class="fallback" aria-hidden="true">{project.title}</span>
    {:else}
      <img src={project.imageURL} alt="Screenshot of {project.title}" width="1600" height="1000" loading={imageLoading} onerror={() => (failedImageURL = project.imageURL)} />
    {/if}
  </span>
  <div>
    {#if project.year !== null}
      <p class="small">{project.year}</p>
    {/if}
    <svelte:element this={headingLevel} class="name">{project.title}</svelte:element>
    <p class="description">{project.description}</p>
    {#if project.highlights.length > 0}
      <ul class="highlights">
        {#each project.highlights as highlight, index (index)}
          <li>{highlight}</li>
        {/each}
      </ul>
    {/if}
    {#if project.stack.length > 0}
      <p class="small stack">Built with {stackList.format(project.stack)}</p>
    {/if}
    {#if project.liveURL || project.sourceURL}
      <ul class="links label">
        {#if project.liveURL}
          <li>
            <a href={project.liveURL} rel="external" onclick={() => trackProjectLink("live")}
              >{project.liveLabel}<span class="visually-hidden"> for {project.title}</span><LinkArrow kind="external" /></a
            >
          </li>
        {/if}
        {#if project.sourceURL}
          <li>
            <a href={project.sourceURL} rel="external" onclick={() => trackProjectLink("source")}>Source<span class="visually-hidden"> for {project.title}</span><LinkArrow kind="external" /></a>
          </li>
        {/if}
      </ul>
    {/if}
  </div>
</article>

<style>
  .project {
    display: grid;
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    gap: var(--space-4);
    align-items: start;
    padding-block: var(--space-4);
    scroll-margin-top: var(--space-3);
  }

  .shot {
    display: grid;
    overflow: hidden;
    aspect-ratio: 16 / 10;
    outline: var(--rule-row);
    transition:
      transform 250ms var(--ease-out),
      box-shadow 250ms var(--ease-out);

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top left;
      filter: var(--filter-picture);
    }
  }

  .fallback {
    display: grid;
    place-items: center;
    padding: var(--space-2);
    background: var(--ink);
    color: var(--paper);
    font-family: var(--font-display);
    font-size: var(--type-large);
    font-weight: 900;
    text-align: center;
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }

  .small {
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
  }

  .name {
    margin-top: var(--space-1);
    font-size: var(--type-large);
    font-weight: 900;
    overflow-wrap: anywhere;
  }

  .description {
    max-width: 40ch;
    margin-top: var(--space-2);
  }

  .highlights {
    max-width: 60ch;
    margin: var(--space-2) 0 0;
    padding: 0;
    list-style: none;

    li {
      position: relative;
      padding-left: 1.25em;

      &::before {
        content: "";
        position: absolute;
        top: 0.6em;
        left: 0;
        width: 0.45em;
        height: 0.45em;
        background: var(--red);
      }
    }

    li + li {
      margin-top: var(--space-1);
    }
  }

  .stack {
    margin-top: var(--space-2);
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin: var(--space-3) 0 0;
    padding: 0;
    list-style: none;

    a {
      display: inline-block;
      padding-block: var(--space-1);
    }
  }

  /* The screenshot lifts when one of the project's links is in use */
  .project:has(.links a:focus-visible) .shot {
    transform: translate(-6px, -6px);
    box-shadow: 6px 6px 0 var(--red);
  }

  @media (hover: hover) {
    .project:has(.links a:hover) .shot {
      transform: translate(-6px, -6px);
      box-shadow: 6px 6px 0 var(--red);
    }
  }

  @media (max-width: 47.5rem) {
    .project {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-3);
    }
  }
</style>
