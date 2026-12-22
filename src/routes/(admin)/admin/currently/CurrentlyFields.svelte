<script lang="ts">
  import Checkbox from "$lib/components/form/Checkbox.svelte";
  import type { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import PictureField from "$lib/components/images/PictureField.svelte";
  import CoverSearch from "./CoverSearch.svelte";
  import SourceChoice from "./SourceChoice.svelte";

  interface Props {
    form: EditForm;
  }

  let { form }: Props = $props();
</script>

<div class="wide">
  <PictureField noun="cover" name="imageURL" optional bind:value={form.values.imageURL} error={form.errors.imageURL?.[0]}>
    {#snippet tools(fill)}
      <CoverSearch onpick={fill} />
    {/snippet}
  </PictureField>
</div>
<Field label="Label" name="label" placeholder="Listening" bind:value={form.values.label} error={form.errors.label?.[0]} />
<Field label="Title" name="title" bind:value={form.values.title} error={form.errors.title?.[0]} />
<Field label="Artist or author" name="subtitle" optional bind:value={form.values.subtitle} error={form.errors.subtitle?.[0]} />
<Field label="Link" name="url" optional bind:value={form.values.url} error={form.errors.url?.[0]} />
<div class="wide"><SourceChoice legend="Searches" bind:value={form.values.source} /></div>
<div class="wide">
  <Checkbox label="Shown on Home" name="shown" bind:value={form.values.shown} />
  <p>Home shows the first four</p>
</div>

<style>
  p {
    color: var(--muted);
    font-size: 0.875rem;
  }
</style>
