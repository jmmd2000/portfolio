<script module lang="ts">
  import type { Project } from "$lib/server/content/projects";

  /** Only the fields the project shows, so the admin preview can pass what's typed before it's saved */
  export type ProjectDetailFields = Pick<Project, "id" | "title" | "description" | "imageURL" | "liveURL" | "liveLabel" | "sourceURL" | "stack" | "year" | "highlights">;
</script>

<script lang="ts">
  import { trackEvent } from "$lib/analytics";
  import LinkArrow from "$lib/components/links/LinkArrow.svelte";

  interface Props {
    project: ProjectDetailFields;
    /** The picture's smaller sizes. Without it the full picture loads */
    imageSrcset?: string;
    headingLevel: "h2" | "h3";
    imageLoading?: "eager" | "lazy";
  }

  let { project, imageSrcset, headingLevel, imageLoading = "lazy" }: Props = $props();

  /** The year and what it's built with, such as "2025 · Rust, TypeScript". Empty when it has neither */
  const details = $derived([project.year, project.stack.join(", ")].filter(Boolean).join(" · "));

  function trackProjectLink(kind: "live" | "source"): void {
    trackEvent({ name: "project-link", data: { project: project.title, kind } });
  }

  // The address that failed, so a new address in the admin preview gets its own try
  let failedImageURL = $state<string>();
</script>

<article class="project" id="project-{project.id}">
  <svelte:element this={headingLevel} class="name item-name">{project.title}</svelte:element>
  <span class="shot">
    {#if failedImageURL === project.imageURL}
      <span class="fallback" aria-hidden="true">{project.title}</span>
    {:else}
      <img
        src={project.imageURL}
        srcset={imageSrcset}
        sizes="(min-width: 60rem) min(64vw, 52rem), 100vw"
        alt="Screenshot of {project.title}"
        width="1600"
        height="1000"
        loading={imageLoading}
        onerror={() => (failedImageURL = project.imageURL)}
      />
    {/if}
  </span>
  <div class="text">
    <p class="description">{project.description}</p>
    {#if project.highlights.length > 0}
      <ul class="highlights">
        {#each project.highlights as highlight, index (index)}
          <li>{highlight}</li>
        {/each}
      </ul>
    {/if}
    {#if details}
      <p class="details">{details}</p>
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
    grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
    gap: var(--space-3) var(--space-4);
    align-items: start;
    padding-block: var(--space-4);
    scroll-margin-top: var(--space-3);
  }

  .name {
    grid-column: 1 / -1;
    font-size: clamp(2rem, 4vw, 3.5rem);
    line-height: 1.05;
    letter-spacing: -0.02em;
  }

  /* A border and not an outline, so the picture's edge lines up with the text */
  .shot {
    display: grid;
    overflow: hidden;
    aspect-ratio: 16 / 10;
    border: var(--rule-row);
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
    line-height: 1;
    text-align: center;
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }

  .text {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
    max-width: 40rem;
    overflow-wrap: anywhere;
  }

  .description {
    font-size: 1.375rem;
    font-weight: 600;
    line-height: 1.35;
  }

  .highlights {
    display: grid;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .details {
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    margin: 0;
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

  @media (max-width: 60rem) {
    .project {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
      padding-block: var(--space-3) var(--space-4);
    }
  }
</style>
