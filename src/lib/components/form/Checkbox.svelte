<script lang="ts">
  import type { HTMLInputAttributes } from "svelte/elements";

  type Props = Omit<HTMLInputAttributes, "value" | "checked"> & {
    label: string;
    /** "on" when it's ticked and "" when it isn't, as a form sends it */
    value?: string;
  };

  let { label, value = $bindable(""), ...inputAttributes }: Props = $props();
</script>

<label>
  <!-- The first function gives the box its tick from the text, and the second turns a click back into text -->
  <input type="checkbox" bind:checked={() => value === "on", checked => (value = checked ? "on" : "")} {...inputAttributes} />
  {label}
</label>

<style>
  label {
    display: inline-flex;
    align-items: center;
    gap: var(--space-1);
    min-height: 2.75rem;
    font-weight: 600;
    cursor: pointer;
  }

  input {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
    accent-color: var(--ink);
    cursor: pointer;
  }
</style>
