<!--
  @component
  Plum at the foot of a public page, sitting on the footer's top line with her ball beside her. Pressing the ball lets
  her out to chase it around the window. Her place then stays empty, with a button there to call her back. The space
  she needs is always kept, so nothing moves when she appears, and it overlaps the page's last `--space-4`, which every
  page she's on leaves empty. She first shows once the visitor nears the foot of the page and the server has said how
  she is. If it can't, or without scripts, she's asleep with no ball. With reduced motion her ball is only a picture.
-->
<script lang="ts">
  import { onMount } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import type { PlumState } from "$lib/schemas/plumState";
  import { ballSheet, chaseSprites } from "./chaseSprites";
  import { penSprites } from "./penSprites";
  import PlumOuting from "./PlumOuting.svelte";
  import PlumSprite from "./PlumSprite.svelte";
  import { requestPlum } from "./requestPlum";

  const checkIntervalMilliseconds = 60_000;
  const longestWaitMilliseconds = 5000;

  let plum = $state<PlumState | null>(null);
  /** True once the server has answered, or failed to */
  let asked = $state(false);
  let out = $state(false);
  let busy = $state(false);
  let message = $state("");
  let foot = $state<HTMLElement>();
  let place = $state<HTMLElement>();
  let outing = $state<ReturnType<typeof PlumOuting>>();
  let nearView = false;
  let lastCheck = -Infinity;

  const asleep = $derived(!plum || plum.sleep !== null);

  /** Asks how she is if she's in view and the last answer is a minute old. If that fails she stays as she was */
  async function checkIfDue(): Promise<void> {
    if (!nearView || document.hidden || out || busy) return;
    if (performance.now() - lastCheck < checkIntervalMilliseconds) return;

    lastCheck = performance.now();
    try {
      plum = await requestPlum("/api/plum", { signal: AbortSignal.timeout(longestWaitMilliseconds) });
    } catch {
      // The next check tries again
    } finally {
      asked = true;
    }
  }

  function toggleOut(): void {
    message = "";
    void outing?.toggle();
  }

  onMount(() => {
    const views = new IntersectionObserver(
      entries => {
        nearView = entries.at(-1)?.isIntersecting ?? false;
        void checkIfDue();
      },
      { rootMargin: "200px" }
    );
    if (foot) views.observe(foot);

    const checks = setInterval(() => void checkIfDue(), checkIntervalMilliseconds);
    const checkWhenShown = () => void checkIfDue();
    document.addEventListener("visibilitychange", checkWhenShown);

    return () => {
      views.disconnect();
      clearInterval(checks);
      document.removeEventListener("visibilitychange", checkWhenShown);
    };
  });
</script>

<section class="foot" class:waiting={!asked} aria-label="Plum" bind:this={foot}>
  <!-- She plays where the message is, so while she's out it's only for screen readers -->
  <p class="message" class:visually-hidden={out} role="status">{message}</p>
  <div class="place" bind:this={place}>
    {#if !out}
      <PlumSprite sheet={asleep ? penSprites.asleep : chaseSprites.sit} label={asleep ? "Plum, asleep" : "Plum, sitting"} rim />
    {/if}
  </div>
  <div class="ball-place">
    {#if plum && (out || !prefersReducedMotion.current)}
      <!-- One button for both, so it keeps keyboard focus when she leaves and when she's back -->
      <button type="button" class={out ? "call-back label" : "ball"} aria-label={out ? undefined : "Throw Plum's ball"} aria-disabled={busy} onclick={toggleOut}>
        {#if out}
          Call her back
        {:else}
          <PlumSprite sheet={ballSheet} frame={2} label="Plum's ball" rim />
        {/if}
      </button>
    {:else if plum}
      <div class="ball"><PlumSprite sheet={ballSheet} frame={2} label="Plum's ball" rim /></div>
    {/if}
  </div>
  <PlumOuting {plum} {place} standsOn={foot} bind:out bind:busy onstate={state => (plum = state)} onmessage={text => (message = text)} bind:this={outing} />
</section>

<style>
  .foot {
    --plum-scale: 4;

    display: flex;
    justify-content: flex-end;
    align-items: flex-end;
    gap: var(--space-2);
    /* As tall as she is, with a little space above her ears. The rem keeps room for the button when the text is large */
    min-height: max(var(--plum-scale) * 28px, 3.5rem);
    margin-top: calc(var(--space-4) * -1);
    padding-inline: var(--page-padding);
  }

  /* Without scripts she never hears from the server, so she shows straight away */
  @media (scripting: enabled) {
    .waiting {
      visibility: hidden;
    }
  }

  .message {
    flex: 1;
    align-self: center;
    font-size: var(--type-small);
    font-weight: 700;
    line-height: 1.3;
  }

  .place {
    display: grid;
    flex: none;
    align-content: end;
    justify-items: end;
    width: calc(var(--plum-scale) * 40px);
    height: calc(var(--plum-scale) * 28px);
    /* The empty top rows of her sprite reach over the page's last link */
    pointer-events: none;
    /* Keeps her rim off the footer's line. Her sprites have two empty rows under her feet, which go below it */
    clip-path: inset(-1rem -1rem 0);

    > :global(.sprite) {
      margin-bottom: calc(var(--plum-scale) * -2px);
    }
  }

  /* Keeps the ball's width while she's out, so her place stays where she left it */
  .ball-place {
    position: relative;
    flex: none;
    align-self: stretch;
    width: 2.75rem;
  }

  .ball,
  .call-back {
    position: absolute;
    right: 0;
    border: 0;
    border-radius: 0;
    cursor: pointer;
  }

  .ball {
    bottom: 0;
    display: grid;
    place-items: end center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    background: none;

    > :global(.sprite) {
      clip-path: inset(-1rem -1rem 0);
      transition: translate var(--duration-quick) var(--ease-out);
    }
  }

  div.ball {
    cursor: auto;
  }

  /* At the top of her place, clear of the ball when it lies on the line, and in front of her when she runs past */
  .call-back {
    top: 0;
    z-index: 11;
    min-height: 2.75rem;
    padding: var(--space-1) var(--space-2);
    background: var(--ink);
    color: var(--paper);
    white-space: nowrap;
    transition:
      background-color var(--duration-quick) var(--ease-out),
      color var(--duration-quick) var(--ease-out);
  }

  @media (hover: hover) {
    button.ball:hover > :global(.sprite) {
      translate: 0 -4px;
    }

    .call-back:hover {
      background: var(--paper);
      box-shadow: inset 0 0 0 2px var(--ink);
      color: var(--ink);
    }
  }

  .call-back:active {
    translate: 0 2px;
  }

  @media (max-width: 47.5rem) {
    .foot {
      --plum-scale: 3;
    }
  }

  @media print {
    .foot {
      display: none;
    }
  }
</style>
