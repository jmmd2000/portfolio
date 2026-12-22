<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import ConfirmDelete from "$lib/components/admin/ConfirmDelete.svelte";
  import Button from "$lib/components/form/Button.svelte";
  import Checkbox from "$lib/components/form/Checkbox.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import ImageField from "$lib/components/images/ImageField.svelte";
  import FieldGrid from "$lib/components/form/FieldGrid.svelte";
  import { FormSubmission } from "$lib/components/form/formSubmission.svelte";
  import SubmissionMessage from "$lib/components/form/SubmissionMessage.svelte";
  import ProjectDetail, { type ProjectDetailFields } from "$lib/components/projects/ProjectDetail.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  const submission = new FormSubmission(untrack(() => form));

  // After a failed save without JavaScript, the form shows what was typed. Otherwise it shows what's saved
  const values: Record<string, string> = $derived(
    form?.values ?? {
      title: data.project.title,
      description: data.project.description,
      imageURL: data.project.imageURL,
      liveURL: data.project.liveURL ?? "",
      liveLabel: data.project.liveLabel ?? "",
      sourceURL: data.project.sourceURL ?? "",
      stack: data.project.stack.join("\n"),
      year: data.project.year === null ? "" : String(data.project.year),
      highlights: data.project.highlights.join("\n"),
      featured: data.project.featured ? "on" : "",
      showOnCV: data.project.showOnCV ? "on" : "",
      published: data.project.published ? "on" : "",
    }
  );

  // What's been typed since the page loaded. Until then, the preview shows the form's starting values
  let typedPreview = $state<ProjectDetailFields>();
  const preview = $derived(typedPreview ?? previewFrom(values));

  /** The preview's fields from the form's text, trimmed, with empty optional fields as null and the stack split by line, like a save stores them */
  function previewFrom(fields: Record<string, string | undefined>): ProjectDetailFields {
    const text = (name: string) => (fields[name] ?? "").trim();
    return {
      id: data.project.id,
      title: text("title"),
      description: text("description"),
      imageURL: text("imageURL"),
      liveURL: text("liveURL") || null,
      liveLabel: text("liveLabel") || null,
      sourceURL: text("sourceURL") || null,
      stack: text("stack")
        .split("\n")
        .map(line => line.trim())
        .filter(line => line !== ""),
      year: /^\d{4}$/.test(text("year")) ? Number(text("year")) : null,
      highlights: text("highlights")
        .split("\n")
        .map(line => line.trim())
        .filter(line => line !== ""),
    };
  }

  function updatePreview(event: Event & { currentTarget: HTMLFormElement }): void {
    const fields: Record<string, string> = {};
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string") fields[name] = value;
    }
    typedPreview = previewFrom(fields);
  }
</script>

<AdminPage title={data.project.title} description="Edit a project.">
  <form method="POST" action="?/save" use:enhance={submission.submit} oninput={updatePreview}>
    <fieldset>
      <legend>On the site</legend>
      <FieldGrid>
        <Field label="Name" name="title" value={values.title} error={submission.errors.title?.[0]} />
        <Field label="One-liner" name="description" value={values.description} error={submission.errors.description?.[0]} />
        <div class="wide">
          <ImageField label="Screenshot URL" name="imageURL" value={values.imageURL} error={submission.errors.imageURL?.[0]} />
        </div>
        <Field label="Live link" name="liveURL" hint="Optional" value={values.liveURL} error={submission.errors.liveURL?.[0]} />
        <Field label="Live link text" name="liveLabel" hint="Needed when there's a live link" value={values.liveLabel} error={submission.errors.liveLabel?.[0]} />
        <Field label="Source link" name="sourceURL" hint="Optional" value={values.sourceURL} error={submission.errors.sourceURL?.[0]} />
        <Field label="Stack" name="stack" multiline hint="One per line" value={values.stack} error={submission.errors.stack?.[0]} />
      </FieldGrid>
    </fieldset>

    <div class="preview">
      <h2>Preview</h2>
      <ProjectDetail project={preview} headingLevel="h3" imageLoading="eager" />
    </div>

    <fieldset>
      <legend>On the CV</legend>
      <FieldGrid>
        <Field label="Year" name="year" hint="Optional" inputmode="numeric" value={values.year} error={submission.errors.year?.[0]} />
        <div class="wide">
          <Field label="Highlights" name="highlights" multiline hint="One per line" value={values.highlights} error={submission.errors.highlights?.[0]} />
        </div>
      </FieldGrid>
    </fieldset>

    <fieldset>
      <legend>Where it shows</legend>
      <div class="checks">
        <Checkbox label="Published" name="published" checked={values.published === "on"} />
        <Checkbox label="Featured on the home page" name="featured" checked={values.featured === "on"} />
        <Checkbox label="Shown on the CV" name="showOnCV" checked={values.showOnCV === "on"} />
      </div>
    </fieldset>

    <div class="actions">
      <Button type="submit" variant="primary">Save</Button>
      <ConfirmDelete name={data.project.title} formaction="?/delete" />
      <SubmissionMessage status={submission.status} />
    </div>
  </form>
</AdminPage>

<style>
  form {
    display: grid;
    gap: var(--space-4);
    width: 100%;
  }

  fieldset,
  .actions {
    max-width: 48rem;
  }

  fieldset {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }

  legend {
    margin-bottom: var(--space-2);
    padding: 0;
    font-family: var(--font-display);
    font-size: var(--type-label);
    font-weight: 800;
    text-transform: uppercase;
  }

  .checks {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
  }

  .preview {
    display: grid;
    gap: var(--space-1);
    padding-block: var(--space-3);
    border-block: var(--rule-row);

    h2 {
      color: var(--muted);
      font-family: var(--font-body);
      font-size: var(--type-small);
      font-weight: 700;
      text-transform: none;
    }
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: start;
    gap: var(--space-1) var(--space-2);
  }
</style>
