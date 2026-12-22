<script lang="ts">
  import { resolve } from "$app/paths";
  import { trackEvent } from "$lib/analytics";
  import LinkArrow from "$lib/components/links/LinkArrow.svelte";
  import type { Project } from "$lib/server/content/projects";

  interface Props {
    project: Pick<Project, "id" | "title" | "description" | "imageURL" | "liveURL" | "liveLabel" | "sourceURL">;
    /** The picture's smaller sizes. Without it the full picture loads */
    imageSrcset?: string;
    /** Large puts the text beside the picture on a wide screen, instead of under it */
    large: boolean;
    imageLoading: "eager" | "lazy";
  }

  let { project, imageSrcset, large, imageLoading }: Props = $props();

  // How wide the picture shows: two thirds or half of the page's column, or the whole screen when the layout stacks
  const imageSizes = $derived(large ? "(min-width: 60rem) min(64vw, 52rem), 100vw" : "(min-width: 47.5rem) min(48vw, 39rem), 100vw");

  let imageFailed = $state(false);

  function trackProjectLink(kind: "live" | "source"): void {
    trackEvent({ name: "project-link", data: { project: project.title, kind } });
  }
</script>

<article class="project" class:large>
  <span class="shot">
    {#if imageFailed}
      <span class="fallback" aria-hidden="true">{project.title}</span>
    {:else}
      <img src={project.imageURL} srcset={imageSrcset} sizes={imageSizes} alt="Screenshot of {project.title}" width="1600" height="1000" loading={imageLoading} onerror={() => (imageFailed = true)} />
    {/if}
  </span>
  <div>
    <h3 class="item-name"><a href="{resolve('/projects')}#project-{project.id}">{project.title}</a></h3>
    <p class="description">{project.description}</p>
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
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-2);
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

  h3 a {
    text-decoration-color: transparent;
  }

  .description {
    max-width: 30rem;
    margin-top: var(--space-1);
    overflow-wrap: anywhere;
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
    margin: var(--space-1) 0 0;
    padding: 0;
    list-style: none;
    overflow-wrap: anywhere;

    a {
      display: inline-block;
      padding-block: var(--space-1);
    }
  }

  .large {
    h3 {
      font-size: clamp(1.75rem, 2.8vw, 2.5rem);
      line-height: 1.1;
    }

    .description {
      font-size: 1.1875rem;
      line-height: 1.45;
    }
  }

  @media (min-width: 60rem) {
    .large {
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
      gap: var(--space-4);
      align-items: end;
    }
  }

  /* The screenshot lifts when one of the project's links is in use */
  .project:has(a:focus-visible) .shot {
    transform: translate(-6px, -6px);
    box-shadow: 6px 6px 0 var(--red);
  }

  @media (hover: hover) {
    .project:has(a:hover) .shot {
      transform: translate(-6px, -6px);
      box-shadow: 6px 6px 0 var(--red);
    }

    h3 a:hover {
      text-decoration-color: var(--red);
    }
  }

  @media print {
    .shot {
      break-inside: avoid;
    }
  }
</style>
