<script lang="ts">
  import ArrowDown from "@lucide/svelte/icons/arrow-down";
  import ArrowUp from "@lucide/svelte/icons/arrow-up";

  interface Props {
    /** What moves. Named in the buttons' labels, like "Move GitHub up" */
    name: string;
    first: boolean;
    last: boolean;
    /** The id of the form to submit, when the buttons sit outside it */
    form?: string;
  }

  let { name, first, last, form }: Props = $props();
</script>

<span class="arrows">
  <button type="submit" name="direction" value="up" {form} disabled={first} aria-label="Move {name} up"><ArrowUp size="1.25rem" aria-hidden="true" /></button>
  <button type="submit" name="direction" value="down" {form} disabled={last} aria-label="Move {name} down"><ArrowDown size="1.25rem" aria-hidden="true" /></button>
</span>

<style>
  .arrows {
    display: flex;
    flex: none;
  }

  button {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    padding: 0;
    border: 0;
    background: none;
    color: inherit;
    cursor: pointer;

    &:disabled {
      opacity: 0.25;
      cursor: default;
    }
  }

  @media (hover: hover) {
    button:hover:not(:disabled) {
      color: var(--red);
    }
  }
</style>
