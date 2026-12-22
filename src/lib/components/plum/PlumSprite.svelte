<!--
  @component
  Plum drawn from a sprite sheet, every pixel a square of `--plum-scale` CSS pixels (6 unless the parent sets it).
  Keep the scale a whole number, so neighbouring frames never show at the edges. Without a `frame`, the frames
  play in turn from the first whenever the sheet changes, round and round unless `loop` is false. With reduced
  motion she stays on the first frame.
-->
<script lang="ts">
  import type { SpriteSheet } from "./penSprites";

  interface Props {
    sheet: SpriteSheet;
    /** What screen readers hear, such as "Plum, eating" */
    label: string;
    /** Shows this frame and plays nothing */
    frame?: number;
    /** False plays the frames once and stays on the last */
    loop?: boolean;
    /** Adds a rim one sprite pixel wide in the dark theme, so the black cat and her ball show on a dark page */
    rim?: boolean;
  }

  let { sheet, label, frame, loop = true, rim = false }: Props = $props();

  let playingFrame = $state(0);

  $effect(() => {
    const durations = sheet.durations;
    playingFrame = 0;
    if (frame !== undefined || durations.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let index = 0;
    let timer: ReturnType<typeof setTimeout>;
    function showNextFrame(): void {
      if (!loop && index === durations.length - 1) return;

      timer = setTimeout(() => {
        index = (index + 1) % durations.length;
        playingFrame = index;
        showNextFrame();
      }, durations[index] ?? 1000);
    }
    showNextFrame();

    return () => clearTimeout(timer);
  });

  const frameCount = $derived(sheet.durations.length);
  const shownFrame = $derived(frame ?? playingFrame);
  const position = $derived(frameCount > 1 ? (shownFrame / (frameCount - 1)) * 100 : 0);
</script>

<div
  class="sprite"
  class:rim
  role="img"
  aria-label={label}
  data-frame={shownFrame}
  style:width="calc(var(--plum-scale, 6) * {sheet.frameWidth}px)"
  style:height="calc(var(--plum-scale, 6) * {sheet.frameHeight}px)"
  style:background-image="url({sheet.src})"
  style:background-size="{frameCount * 100}% 100%"
  style:background-position="{position}% 0"
></div>

<style>
  .sprite {
    background-repeat: no-repeat;
    image-rendering: pixelated;
  }

  .rim {
    --rim-width: calc(var(--plum-scale, 6) * 1px);

    filter: drop-shadow(var(--rim-width) 0 0 var(--sprite-rim)) drop-shadow(calc(var(--rim-width) * -1) 0 0 var(--sprite-rim)) drop-shadow(0 var(--rim-width) 0 var(--sprite-rim))
      drop-shadow(0 calc(var(--rim-width) * -1) 0 var(--sprite-rim));
  }
</style>
