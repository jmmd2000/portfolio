<!--
  @component
  Lets Plum out of her place to chase her ball around the window, and calls her back. It wakes her first if she's
  asleep, and counts each throw. She stays in with reduced motion. While `out` is true the parent leaves her place
  empty, so there is only ever one of her.
-->
<script lang="ts">
  import { trackEvent } from "$lib/analytics";
  import type { PlumState } from "$lib/schemas/plumState";
  import PlumChase from "./PlumChase.svelte";
  import { outMessages, sleepMessages, unreachableMessage } from "./plumMessages";
  import { requestPlum } from "./requestPlum";

  interface Props {
    plum: PlumState | null;
    /** Where she jumps out and back in */
    place: HTMLElement | undefined;
    /** She plays on this element's bottom edge while it's in the window, instead of the bottom of the window */
    standsOn?: HTMLElement;
    out: boolean;
    /** True while she's being woken */
    busy: boolean;
    /** Called with how she is after she's woken and after each throw */
    onstate: (state: PlumState) => void;
    /** Called with what the visitor should read, such as why she stayed in */
    onmessage: (text: string) => void;
  }

  let { plum, place, standsOn, out = $bindable(), busy = $bindable(), onstate, onmessage }: Props = $props();

  /** The middle of her place across the window when she was let out, where she jumps out */
  let outFromX = $state(0);
  let chase = $state<ReturnType<typeof PlumChase>>();

  /** The middle of her place across the window */
  function placeX(): number {
    if (!place) return window.innerWidth / 2;
    const placeBox = place.getBoundingClientRect();
    return placeBox.left + placeBox.width / 2;
  }

  /** Lets her out to chase her ball, waking her first if she's asleep, or calls her back once she's out */
  export async function toggle(): Promise<void> {
    if (busy) return;
    if (out) {
      chase?.callBack(placeX());
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onmessage(outMessages.reducedMotion);
      return;
    }
    if (plum?.sleep && !(await wakeHer())) return;

    outFromX = placeX();
    out = true;
    trackEvent({ name: "plum-action", data: { action: "out" } });
  }

  /** Wakes her on the server. Returns false and says so if that fails, so she stays in */
  async function wakeHer(): Promise<boolean> {
    busy = true;
    try {
      onstate(await requestPlum("/api/plum/wake", { method: "POST" }));
      onmessage(sleepMessages.woken);
      return true;
    } catch {
      onmessage(unreachableMessage);
      return false;
    } finally {
      busy = false;
    }
  }

  /** Counts a throw on the server. A refused or failed throw is skipped */
  async function saveThrow(): Promise<void> {
    try {
      onstate(await requestPlum("/api/plum/throws", { method: "POST" }));
    } catch {
      // The next check brings the total up to date
    }
  }
</script>

{#if out}
  <PlumChase penX={outFromX} {standsOn} onhome={() => (out = false)} onthrow={saveThrow} bind:this={chase} />
{/if}
