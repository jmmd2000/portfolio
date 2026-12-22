<!--
  @component
  An admin page's lists beside its one form. On a narrow screen it shows the lists until an item is picked, then the
  form on its own with a link back. The address holds the picked item, as `?item=job-3`.
-->
<script lang="ts">
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import { onMount, type Snippet } from "svelte";
  import { afterNavigate, beforeNavigate } from "$app/navigation";
  import { formDrafts } from "$lib/components/form/formDrafts.svelte";
  import type { ItemChoice } from "./itemChoice";

  interface Props {
    choice: ItemChoice;
    /** Where the link back goes, like "CV" */
    backLabel: string;
    lists: Snippet;
    children: Snippet;
  }

  let { choice, backLabel, lists, children }: Props = $props();

  let listPane = $state<HTMLDivElement>();
  let formPane = $state<HTMLElement>();
  /** How far down the page was when the form took the lists' place */
  let listScroll: number | undefined;

  onMount(() => formDrafts.load());

  beforeNavigate(({ from }) => {
    if (!from?.url.searchParams.has("item")) listScroll = window.scrollY;
  });

  /**
   * Moves focus to the form that opened, and the page to its top when the form has the screen to itself. Focus goes to
   * a field marked `data-focus-first`, except on a narrow screen, where it would open the keyboard over the form.
   */
  function showForm(): void {
    const listHidden = listPane?.checkVisibility() === false;
    const heading = formPane?.querySelector<HTMLElement>("h2");
    const firstField = listHidden ? null : formPane?.querySelector<HTMLElement>("[data-focus-first]");
    (firstField ?? heading)?.focus({ preventScroll: listHidden });
    if (listHidden) formPane?.scrollIntoView();
  }

  /** Puts the page and focus back where they were in the lists */
  function showList(leftKey: string | null | undefined): void {
    const row = document.getElementById(`row-${leftKey}`);
    if (listScroll === undefined) row?.scrollIntoView({ block: "center" });
    else window.scrollTo(0, listScroll);
    row?.focus({ preventScroll: true });
  }

  afterNavigate(({ from, to, type }) => {
    if (type !== "link" && type !== "popstate") return;
    if (from?.route.id !== to?.route.id) return;

    if (to?.url.searchParams.has("item")) showForm();
    else showList(from?.url.searchParams.get("item"));
  });
</script>

<div class="panes" class:picked={choice.picked}>
  <div class="lists" bind:this={listPane}>{@render lists()}</div>
  <section class="form" aria-label="Edit" bind:this={formPane}>
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the address is the page it's on, with no query -->
    <a class="back" href="?" data-sveltekit-noscroll><ArrowLeft size="1.25rem" aria-hidden="true" /> {backLabel}</a>
    {@render children()}
  </section>
</div>

<style>
  .panes {
    display: grid;
    grid-template-columns: 22rem minmax(0, 1fr);
    align-items: start;
    gap: var(--space-4);
    width: 100%;
  }

  .lists {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }

  .form {
    min-width: 0;
    max-width: 48rem;
  }

  .back {
    display: none;
    align-items: center;
    gap: 0.25rem;
    min-height: 2.75rem;
    margin-bottom: var(--space-1);
    font-weight: 700;
    text-decoration-color: transparent;
  }

  @media (max-width: 64rem) {
    .panes {
      grid-template-columns: minmax(0, 1fr);
    }

    .panes:not(.picked) .form,
    .picked .lists {
      display: none;
    }

    .back {
      display: inline-flex;
    }
  }
</style>
