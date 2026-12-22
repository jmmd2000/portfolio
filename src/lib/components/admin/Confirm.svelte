<!--
  @component
  A button that asks before it does something, such as "Delete GitHub?". The question opens in the empty space at the
  foot of the nearest QuestionSpace, so nothing moves or gets covered. It's a details element, so it works without
  JavaScript.
-->
<script lang="ts">
  import Button from "$lib/components/form/Button.svelte";

  interface Props {
    /** What the button does, like "Delete" */
    verb: string;
    /** What it does it to. Named in the question and in the buttons' labels, like "Delete SandSim" */
    name: string;
    /** The action the confirm button submits its form to */
    formaction?: string;
    /** The id of the form to submit, when the button sits outside it */
    form?: string;
    /** Called in place of submitting a form */
    onconfirm?: () => void;
    /** A line under the question, like what still uses the thing */
    note?: string;
  }

  let { verb, name, formaction, form, onconfirm, note }: Props = $props();

  let details = $state<HTMLDetailsElement>();
  let summary = $state<HTMLElement>();
  let question = $state<HTMLElement>();

  // Reads and sets the element's own open state, which changes at once, unlike the toggle event that follows it
  function keep(): void {
    if (details) details.open = false;
    summary?.focus();
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || !details?.open) return;

    // Marks Escape as handled, so a panel this sits in stays open
    event.preventDefault();
    keep();
  }

  function showQuestion(): void {
    if (details?.open) question?.scrollIntoView({ block: "nearest" });
  }
</script>

<!-- The shared name closes any other open question, because they all open in the same place -->
<details name="question" class={verb.toLowerCase()} bind:this={details} ontoggle={showQuestion}>
  <summary aria-label="{verb} {name}" bind:this={summary} onkeydown={handleKeydown}>{verb}</summary>
  <div class="question" bind:this={question}>
    <p>{verb} {name}?</p>
    {#if note}<p class="note">{note}</p>{/if}
    <div class="answers">
      <Button type={onconfirm ? "button" : "submit"} {formaction} {form} variant="destructive" aria-label="Yes, {verb.toLowerCase()} {name}" onclick={onconfirm} onkeydown={handleKeydown}
        >{verb}</Button
      >
      <Button onclick={keep} onkeydown={handleKeydown}>Keep</Button>
    </div>
  </div>
</details>

<style>
  summary {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 700;
    list-style: none;
    text-decoration: underline;
    text-decoration-color: transparent;
    text-decoration-thickness: 2px;
    text-underline-offset: 5px;
    cursor: pointer;
    transition: text-decoration-color var(--duration-quick) var(--ease-out);

    &::-webkit-details-marker {
      display: none;
    }
  }

  .delete summary {
    color: var(--red-text);
  }

  details[open] summary {
    text-decoration-color: currentcolor;
  }

  .question {
    position: absolute;
    inset: auto 0 0;
    display: grid;
    align-content: start;
    gap: var(--space-1);
    height: var(--question-space);
    overflow-wrap: anywhere;

    p {
      display: -webkit-box;
      overflow: hidden;
      font-weight: 700;
      line-height: 1.4;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
    }

    .note {
      color: var(--red-text);
      font-size: var(--type-small);
      -webkit-line-clamp: 1;
      line-clamp: 1;
    }
  }

  /* With a note, there's only room for one line of the name */
  .question:has(.note) p {
    -webkit-line-clamp: 1;
    line-clamp: 1;
  }

  .answers {
    display: flex;
    gap: var(--space-1);
  }

  @media (hover: hover) {
    summary:hover {
      text-decoration-color: currentcolor;
    }
  }
</style>
