<script lang="ts">
  import { resolve } from "$app/paths";
  import ThemeToggle from "$lib/components/theme/ThemeToggle.svelte";
  import { isCurrentPage, shownNavigationLinks } from "./navigation";

  interface Props {
    /** The page's path, or null when no nav link should show as the current page */
    currentPath: string | null;
    hasArticles: boolean;
  }

  let { currentPath, hasArticles }: Props = $props();

  function ariaCurrent(linkPath: string): "page" | undefined {
    if (currentPath === null) return undefined;
    return isCurrentPage(linkPath, currentPath) ? "page" : undefined;
  }

  // The name in the bar links home, so Home isn't repeated in the links
  const pageLinks = $derived(shownNavigationLinks(hasArticles).filter(link => link.path !== "/"));
</script>

<nav class="label" aria-label="Main">
  {#each pageLinks as link (link.path)}
    <a href={resolve(link.path)} aria-current={ariaCurrent(link.path)}>{link.label}</a>
  {/each}
  <span class="theme"><ThemeToggle /></span>
</nav>

<style>
  nav {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-3);
  }

  a {
    text-decoration-color: transparent;
    transition: text-decoration-color var(--duration-quick) var(--ease-out);

    &[aria-current="page"] {
      text-decoration-color: var(--red);
      text-decoration-thickness: 6px;
    }
  }

  /* Pulls the button's empty edge past the page edge, so its icon lines up with the content below */
  .theme {
    display: inline-flex;
    margin-right: -0.5625rem;
  }

  @media (hover: hover) {
    a:hover {
      text-decoration-color: var(--red);
    }
  }

  @media (hover: none) {
    a {
      /* The margin takes back the width, so the links are easier to tap and stay where they are */
      margin-inline: -0.25rem;
      padding: var(--space-1) 0.25rem;
    }

    .theme {
      margin-right: -0.8125rem;
    }
  }

  @media (max-width: 30rem) {
    nav {
      gap: var(--space-1) var(--space-2);
    }
  }
</style>
