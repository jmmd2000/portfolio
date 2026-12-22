<script lang="ts">
  import type { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";

  interface Props {
    form: EditForm;
  }

  let { form }: Props = $props();
</script>

<div class="wide">
  <Field label="Course" name="degree" bind:value={form.values.degree} error={form.errors.degree?.[0]} />
</div>
<Field label="Institution" name="institution" bind:value={form.values.institution} error={form.errors.institution?.[0]} />
<Field label="Location" name="location" optional bind:value={form.values.location} error={form.errors.location?.[0]} />
<div class="wide">
  <Field label="Grade" name="grade" bind:value={form.values.grade} error={form.errors.grade?.[0]} />
</div>
<Field label="Started" name="startYear" placeholder="2019" inputmode="numeric" bind:value={form.values.startYear} error={form.errors.startYear?.[0]} />
<Field label="Finished" name="endYear" placeholder="2023" inputmode="numeric" bind:value={form.values.endYear} error={form.errors.endYear?.[0]} />
