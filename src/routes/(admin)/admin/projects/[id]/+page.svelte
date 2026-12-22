<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import Confirm from "$lib/components/admin/Confirm.svelte";
  import QuestionSpace from "$lib/components/admin/QuestionSpace.svelte";
  import SaveBar from "$lib/components/admin/SaveBar.svelte";
  import Checkbox from "$lib/components/form/Checkbox.svelte";
  import { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import FieldGrid from "$lib/components/form/FieldGrid.svelte";
  import PictureField from "$lib/components/images/PictureField.svelte";
  import ProjectDetail, { type ProjectDetailFields } from "$lib/components/projects/ProjectDetail.svelte";
  import { splitCommaList } from "$lib/schemas/commaList";
  import type { PageProps } from "./$types";

  let { data, form: result }: PageProps = $props();

  const form = new EditForm({
    draftKey: untrack(() => `project-${data.project.id}`),
    saved: () => ({
      title: data.project.title,
      description: data.project.description,
      imageURL: data.project.imageURL,
      liveURL: data.project.liveURL ?? "",
      liveLabel: data.project.liveLabel ?? "",
      sourceURL: data.project.sourceURL ?? "",
      stack: data.project.stack.join(", "),
      year: data.project.year === null ? "" : String(data.project.year),
      highlights: data.project.highlights.join("\n"),
      featured: data.project.featured ? "on" : "",
      showOnCV: data.project.showOnCV ? "on" : "",
      published: data.project.published ? "on" : "",
    }),
    firstResult: untrack(() => result),
  });

  /** The project as it's typed, read the way a save would store it */
  const preview: ProjectDetailFields = $derived({
    id: data.project.id,
    title: form.values.title.trim(),
    description: form.values.description.trim(),
    imageURL: form.values.imageURL.trim(),
    liveURL: form.values.liveURL.trim() || null,
    liveLabel: form.values.liveLabel.trim() || null,
    sourceURL: form.values.sourceURL.trim() || null,
    stack: splitCommaList(form.values.stack),
    year: /^\d{4}$/.test(form.values.year.trim()) ? Number(form.values.year) : null,
    highlights: form.values.highlights
      .split("\n")
      .map(line => line.trim())
      .filter(line => line !== ""),
  });
</script>

<AdminPage title={data.project.title} description="Edit a project.">
  <form method="POST" action="?/save" use:enhance={form.submit} oninput={form.handleInput}>
    <div class="fields">
      <div class="checks">
        <Checkbox label="Published" name="published" bind:value={form.values.published} />
        <Checkbox label="On Home" name="featured" bind:value={form.values.featured} />
        <Checkbox label="On the CV" name="showOnCV" bind:value={form.values.showOnCV} />
      </div>
      <FieldGrid>
        <Field label="Name" name="title" bind:value={form.values.title} error={form.errors.title?.[0]} />
        <Field label="Year" name="year" optional inputmode="numeric" bind:value={form.values.year} error={form.errors.year?.[0]} />
        <div class="wide">
          <Field label="One-liner" name="description" bind:value={form.values.description} error={form.errors.description?.[0]} />
        </div>
        <Field label="Live link" name="liveURL" optional bind:value={form.values.liveURL} error={form.errors.liveURL?.[0]} />
        <Field label="Link text" name="liveLabel" bind:value={form.values.liveLabel} error={form.errors.liveLabel?.[0]} />
        <div class="wide">
          <Field label="Source link" name="sourceURL" optional bind:value={form.values.sourceURL} error={form.errors.sourceURL?.[0]} />
        </div>
        <div class="wide">
          <Field label="Built with" name="stack" placeholder="React, TypeScript" bind:value={form.values.stack} error={form.errors.stack?.[0]} />
        </div>
        <div class="wide">
          <Field label="Highlights" labelNote=", one per line" name="highlights" multiline bind:value={form.values.highlights} error={form.errors.highlights?.[0]} />
        </div>
      </FieldGrid>
    </div>

    <section class="preview" aria-label="Preview">
      <ProjectDetail project={preview} headingLevel="h2" imageLoading="eager" />
      <div class="change-picture">
        <PictureField noun="picture" name="imageURL" hidePicture bind:value={form.values.imageURL} error={form.errors.imageURL?.[0]} />
      </div>
    </section>

    <div class="save">
      <QuestionSpace>
        <SaveBar {form}>
          <Confirm verb="Delete" name={data.project.title} formaction="?/delete" />
        </SaveBar>
      </QuestionSpace>
    </div>
  </form>
</AdminPage>

<style>
  form {
    display: grid;
    grid-template-areas: "fields preview" "save preview";
    grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
    grid-template-rows: auto 1fr;
    align-items: start;
    gap: var(--space-3) var(--space-4);
    width: 100%;
  }

  .fields {
    display: grid;
    grid-area: fields;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }

  .save {
    grid-area: save;
  }

  .checks {
    display: flex;
    flex-wrap: wrap;
    gap: 0 var(--space-3);
  }

  .preview {
    position: relative;
    grid-area: preview;
    min-width: 0;

    /* The project in one column, with its picture first so the button below knows where it is */
    :global(.project) {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-2);
      padding-block: 0;
    }

    :global(.shot) {
      order: -1;
    }

    :global(.name) {
      font-size: 1.75rem;
    }

    :global(.description) {
      font-size: 1.1875rem;
    }
  }

  /* As big as the picture, which the project always shows at this shape */
  .change-picture {
    position: absolute;
    inset: 0 0 auto;
    display: grid;
    place-items: end;
    aspect-ratio: 16 / 10;
    padding: var(--space-2);
    pointer-events: none;

    :global(.picture-field) {
      margin: 0;
    }

    :global(button),
    :global(dialog),
    :global(input) {
      pointer-events: auto;
    }

    :global(.picture > .tools > button) {
      background: var(--paper);
    }

    :global(p) {
      padding: 0.25rem 0.5rem;
      background: var(--paper);
    }
  }

  @media (max-width: 64rem) {
    form {
      grid-template-areas: "fields" "preview" "save";
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: none;
    }
  }
</style>
