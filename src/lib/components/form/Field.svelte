<script lang="ts">
  import type { HTMLInputAttributes, HTMLTextareaAttributes } from "svelte/elements";

  // The same attributes go on the input or the textarea, so they have to suit both
  type Props = HTMLInputAttributes &
    HTMLTextareaAttributes & {
      label: string;
      error?: string;
      /** Goes on after the label, like ", one per line" */
      labelNote?: string;
      optional?: boolean;
      /** Keeps the label for screen readers only, for a column of fields under one heading */
      hideLabel?: boolean;
      /** A short note under the field. An error replaces it */
      hint?: string;
      multiline?: boolean;
    };

  let { label, labelNote = "", optional = false, hideLabel = false, error, hint, multiline = false, value = $bindable(), oninput, ...inputAttributes }: Props = $props();

  const id = $props.id();
  const errorID = `${id}-error`;
  const hintID = `${id}-hint`;
  const optionalID = `${id}-optional`;
  const describedBy = $derived([optional && optionalID, error ? errorID : hint && hintID].filter(Boolean).join(" ") || undefined);

  let field = $state<HTMLDivElement>();
  let bounce: Animation | undefined;

  /** Bounces the field 1px as you type. Keystrokes during a bounce are skipped, so fast typing keeps a steady rhythm instead of vibrating */
  function bounceField(): void {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (bounce?.playState === "running") return;

    bounce = field?.animate([{ transform: "translateY(0)" }, { transform: "translateY(1px)" }, { transform: "translateY(0)" }], { duration: 200, easing: "ease-out" });
  }
</script>

<div class="field" data-field-name={label.toLowerCase()} data-invalid={error ? true : undefined} bind:this={field}>
  <div class="heading" class:visually-hidden={hideLabel}>
    <label for={id}>{label}{labelNote}</label>
    {#if optional}<span class="optional" id={optionalID}>optional</span>{/if}
  </div>
  {#if multiline}
    <textarea
      {id}
      rows="6"
      bind:value
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      {...inputAttributes}
      oninput={event => {
        bounceField();
        oninput?.(event);
      }}></textarea>
  {:else}
    <input
      {id}
      bind:value
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy}
      {...inputAttributes}
      oninput={event => {
        bounceField();
        oninput?.(event);
      }}
    />
  {/if}
  {#if error}
    <p class="error" id={errorID}>{error}</p>
  {:else if hint}
    <p class="hint" id={hintID}>{hint}</p>
  {/if}
</div>

<style>
  .field {
    display: grid;
    align-content: start;
    gap: 0.35rem;
  }

  .heading {
    display: flex;
    justify-content: space-between;
    gap: var(--space-1);
    font-size: var(--type-small);
  }

  label {
    font-weight: 600;
  }

  .optional {
    color: var(--muted);
    font-weight: 500;
  }

  input,
  textarea {
    width: 100%;
    min-height: 2.75rem;
    padding: 0.5rem 0.75rem;
    border: 1px solid var(--muted);
    border-radius: 0;
    background: var(--paper);
    color: var(--ink);
    font: inherit;
    font-size: 1rem;
    line-height: 1.5;
    caret-color: var(--red);

    &:focus-visible {
      outline-offset: 0;
    }
  }

  textarea {
    min-height: 7rem;
    resize: vertical;
  }

  /* The padding gives back the border's extra pixel, so the text stays where it was */
  .field[data-invalid] :is(input, textarea) {
    padding: calc(0.5rem - 1px) calc(0.75rem - 1px);
    border: 2px solid var(--red-text);
  }

  .hint {
    color: var(--muted);
    font-size: 0.875rem;
  }

  .error {
    color: var(--red-text);
    font-size: var(--type-small);
    font-weight: 700;
  }
</style>
