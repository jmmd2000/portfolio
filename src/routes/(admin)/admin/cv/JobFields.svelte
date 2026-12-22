<script lang="ts">
  import type { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import PictureField from "$lib/components/images/PictureField.svelte";

  interface Props {
    form: EditForm;
  }

  let { form }: Props = $props();
</script>

<div class="wide">
  <PictureField noun="logo" name="logoURL" bind:value={form.values.logoURL} error={form.errors.logoURL?.[0]} />
</div>
<Field label="Title" name="title" bind:value={form.values.title} error={form.errors.title?.[0]} />
<Field label="Company" name="company" bind:value={form.values.company} error={form.errors.company?.[0]} />
<Field label="Website" name="companyURL" optional bind:value={form.values.companyURL} error={form.errors.companyURL?.[0]} />
<Field label="Location" name="location" optional bind:value={form.values.location} error={form.errors.location?.[0]} />
<Field label="Started" name="startDate" placeholder="July 2023" bind:value={form.values.startDate} error={form.errors.startDate?.[0]} />
<Field label="Finished" name="endDate" optional bind:value={form.values.endDate} error={form.errors.endDate?.[0]} />
<div class="wide">
  <Field label="Bullets" labelNote=", one per line" name="bullets" multiline rows={8} bind:value={form.values.bullets} error={form.errors.bullets?.[0]} />
</div>
<div class="wide">
  <Field label="Tags" name="tags" placeholder="Kubernetes, PostgreSQL" bind:value={form.values.tags} error={form.errors.tags?.[0]} />
</div>
