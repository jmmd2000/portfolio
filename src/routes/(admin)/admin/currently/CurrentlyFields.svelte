<script lang="ts">
  import Checkbox from "$lib/components/form/Checkbox.svelte";
  import type { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import PictureField from "$lib/components/images/PictureField.svelte";
  import SourceChoice from "./SourceChoice.svelte";

  interface Props {
    form: EditForm;
    /** The key of the row whose search the link goes to. Left out for a row that was deleted */
    searchKey?: string;
  }

  let { form, searchKey }: Props = $props();
</script>

<div class="wide">
  <PictureField noun="cover" name="imageURL" optional bind:value={form.values.imageURL} error={form.errors.imageURL?.[0]} />
</div>
<Field label="Label" name="label" placeholder="Listening" bind:value={form.values.label} error={form.errors.label?.[0]} />
<Field label="Title" name="title" bind:value={form.values.title} error={form.errors.title?.[0]} />
<Field label="Artist or author" name="subtitle" optional bind:value={form.values.subtitle} error={form.errors.subtitle?.[0]} />
<Field label="Link" name="url" optional bind:value={form.values.url} error={form.errors.url?.[0]} />
<div class="wide source">
  <SourceChoice legend="Searches" bind:value={form.values.source} />
  {#if searchKey}
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the address is a query on the page it's on -->
    <a href="?item={searchKey}" data-sveltekit-noscroll>Search</a>
  {/if}
</div>
<div class="wide">
  <Checkbox label="Shown on Home" name="shown" bind:value={form.values.shown} />
  <p>Home shows the first four</p>
</div>

<style>
  .source {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--space-1) var(--space-3);
  }

  a {
    display: inline-flex;
    align-items: center;
    min-height: 2.75rem;
    font-weight: 700;
    text-decoration-thickness: 2px;
  }

  p {
    color: var(--muted);
    font-size: 0.875rem;
  }

  @media (scripting: none) {
    a {
      display: none;
    }
  }
</style>
