<script lang="ts">
  import { fitText } from "$lib/attachments/fitText";
  import type { Profile } from "$lib/server/content/profile";

  interface Props {
    profile: Profile;
  }

  let { profile }: Props = $props();

  const words = $derived(profile.name.split(" ").filter(word => word !== ""));
</script>

<header class="home-header red-block">
  <!-- Each letter is its own element so it can lift on hover -->
  <h1 class="fitted-line" aria-label={profile.name} style:--letters={words.join("").length} {@attach fitText(20)}>
    {#each words as word, wordIndex (wordIndex)}
      <span class="part" aria-hidden="true" style:--letters={word.length}
        >{#each [...word] as letter, letterIndex (letterIndex)}<span class="letter">{letter}</span>{/each}</span
      >
    {/each}
  </h1>
  <p class="intro">{profile.intro}</p>
</header>

<style>
  .home-header {
    --fitted-line-limit: 20rem;

    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
    padding: var(--space-4) var(--page-padding);
    border-bottom: var(--rule-section);
  }

  h1 {
    /* The letters are separate elements, which never kern, so fitText has to measure them without kerning too */
    font-kerning: none;
    /* Close to the fitted size, so the name barely moves when fitText runs */
    font-size: min(var(--fitted-line-limit), calc((min(100vw, var(--page-width) + 2 * var(--page-gutter)) - 2 * var(--page-gutter)) / (var(--letters) * 0.49 + 0.22)));
  }

  .letter {
    display: inline-block;
    transition: transform 250ms var(--ease-out);
  }

  @media (hover: hover) {
    .letter:hover {
      transform: translateY(-0.06em);
    }
  }

  .intro {
    /* In rem, not ch: ch changes with the font, so the text would wrap again when the web font arrives */
    max-width: 64rem;
    font-size: clamp(1.375rem, 2.4vw, 2.125rem);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
</style>
