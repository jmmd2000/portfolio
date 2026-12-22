<script lang="ts">
  import { coverSources } from "$lib/schemas/coverSearch";
  import { sourceNames } from "./rowSource";

  interface Props {
    legend: string;
    /** One of the cover sources, or empty when none is chosen */
    value: string;
    onchange?: () => void;
  }

  let { legend, value = $bindable(), onchange }: Props = $props();
</script>

<fieldset>
  <legend>{legend}</legend>
  <div class="choices">
    {#each coverSources as source (source)}
      <label>
        <input class="visually-hidden" type="radio" name="source" value={source} bind:group={value} {onchange} />
        {sourceNames[source]}
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    margin-bottom: 0.35rem;
    padding: 0;
    font-size: var(--type-small);
    font-weight: 600;
  }

  .choices {
    display: flex;
    flex-wrap: wrap;
    /* The borders of neighbours overlap, so the line between them is as thick as the rest */
    padding: 0 0 2px 2px;
  }

  label {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 2.75rem;
    margin: 0 0 -2px -2px;
    padding: 0.5rem 1rem;
    border: var(--rule-row);
    font-weight: 700;
    cursor: pointer;

    &:has(:checked) {
      background: var(--ink);
      color: var(--paper);
    }

    &:has(:focus-visible) {
      z-index: 1;
      outline: 3px solid var(--red);
    }
  }

  @media (max-width: 40rem) {
    label {
      padding-inline: 0.75rem;
    }
  }
</style>
