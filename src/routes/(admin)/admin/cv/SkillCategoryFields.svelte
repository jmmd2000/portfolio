<script lang="ts">
  import type { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";

  interface Props {
    form: EditForm;
  }

  let { form }: Props = $props();
</script>

<div class="wide">
  <Field label="Name" name="category" bind:value={form.values.category} error={form.errors.category?.[0]} />
</div>
<div class="wide">
  <Field label="Skills" labelNote=", one per line" name="items" multiline rows={8} bind:value={form.values.items} error={form.errors.items?.[0]} />
</div>
