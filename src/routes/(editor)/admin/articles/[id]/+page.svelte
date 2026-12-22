<script lang="ts">
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import ArrowUpRight from "@lucide/svelte/icons/arrow-up-right";
  import Plus from "@lucide/svelte/icons/plus";
  import type { SubmitFunction } from "@sveltejs/kit";
  import { tick, untrack } from "svelte";
  import { enhance } from "$app/forms";
  import { invalidateAll } from "$app/navigation";
  import { resolve } from "$app/paths";
  import Confirm from "$lib/components/admin/Confirm.svelte";
  import ArticleView from "$lib/components/articles/ArticleView.svelte";
  import { clearDraft, formatDraftTime, hasSameText, readDraft, writeDraft, type ArticleDraft, type DraftText } from "$lib/components/editor/articleDraft";
  import EditorPanel from "$lib/components/editor/EditorPanel.svelte";
  import { LivePreview } from "$lib/components/editor/livePreview.svelte";
  import MarkdownReference from "$lib/components/editor/MarkdownReference.svelte";
  import { applyMarkup, shortcutEntries, shortcutMarkup, type Markup } from "$lib/components/editor/markdownInsert";
  import MusicPanel from "$lib/components/editor/MusicPanel.svelte";
  import { blockIndexAt } from "$lib/components/editor/previewBlock";
  import { replaceText } from "$lib/components/editor/replaceText";
  import Button from "$lib/components/form/Button.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import { failureText } from "$lib/components/form/formResult";
  import ImagePicker from "$lib/components/images/ImagePicker.svelte";
  import PageHead from "$lib/components/head/PageHead.svelte";
  import ThemeToggle from "$lib/components/theme/ThemeToggle.svelte";
  import { savedTimeLabel } from "$lib/savedTime";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  interface ArticleFields extends DraftText {
    published: boolean;
  }

  const articleID = untrack(() => data.article.id);

  const savedFields: ArticleFields = $derived({
    title: data.article.title,
    slug: data.article.slug,
    summary: data.article.summary,
    body: data.article.body,
    published: data.article.published,
  });

  /** What's saved, or what was typed when a save without JavaScript failed */
  function firstFields(): ArticleFields {
    if (!form?.values) return { ...savedFields };
    return { ...savedFields, ...form.values, published: form.values.published === "on" };
  }

  const fields = $state(untrack(firstFields));

  const hasChanges = $derived(!hasSameText(fields, savedFields) || fields.published !== savedFields.published);

  // Set by a save: whether it turned a draft live, or found nothing to save. Typing clears both
  let justPublished = $state(false);
  let nothingToSave = $state(false);
  // Set when a save or a delete got no proper answer, such as on a lost connection or an expired session
  let problem = $state("");

  const status = $derived.by(() => {
    if (problem !== "") return problem;
    if (form?.errors) return "Not saved. Check the fields in red.";
    if (hasChanges) return "Unsaved changes";
    if (nothingToSave) return "Nothing to save.";
    if (justPublished) return "Published.";
    return form?.message ?? savedTimeLabel(data.article.updatedAt, new Date());
  });

  const wordCount = $derived(fields.body.split(/\s+/).filter(word => word !== "").length);

  const preview = new LivePreview(
    untrack(() => data.preview.html),
    untrack(() => data.preview.readingMinutes)
  );

  const cursorKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"];
  // Moving the cursor can scroll the body, and that scroll shouldn't move the preview away from the cursor's block
  const cursorScrollDelay = 500;

  const id = $props.id();
  const titleErrorID = `${id}-title-error`;
  const bodyErrorID = `${id}-body-error`;

  let formElement = $state<HTMLFormElement>();
  let bodyField = $state<HTMLTextAreaElement>();
  let previewPane = $state<HTMLDivElement>();
  // On a narrow screen only one of these shows at a time
  let shownPane = $state<"write" | "preview" | "details">("write");
  let offeredDraft = $state<ArticleDraft | null>(null);
  let cursorMovedAt = 0;

  /** Keeps the writing in the browser, unless it's the same as what's saved */
  function keepDraft(saved: DraftText): void {
    if (!hasSameText(fields, saved)) {
      writeDraft(articleID, { title: fields.title, slug: fields.slug, summary: fields.summary, body: fields.body, savedAt: new Date() });
      return;
    }

    // An offered draft may have been replaced by writing that's now undone or saved, so it's kept again
    if (offeredDraft) writeDraft(articleID, offeredDraft);
    else clearDraft(articleID);
  }

  function handleFormInput(): void {
    nothingToSave = false;
    keepDraft(savedFields);
  }

  /** Applies markup to the body at its selection, then puts the cursor back in the body with the new selection */
  async function insertMarkup(markup: Markup): Promise<void> {
    if (!bodyField) return;

    cursorMovedAt = Date.now();
    shownPane = "write";
    // The body can only be edited once Svelte shows its pane
    await tick();
    const result = applyMarkup({ text: bodyField.value, start: bodyField.selectionStart, end: bodyField.selectionEnd }, markup);
    replaceText(bodyField, result.text);
    bodyField.setSelectionRange(result.start, result.end);
  }

  /** Inserts from the Music or Insert panel, and puts the cursor after what it added, ready for typing */
  async function insertFromPanel(markup: Markup, closePanel: () => void): Promise<void> {
    if (!bodyField) return;

    const lengthAfterCursor = bodyField.value.length - bodyField.selectionEnd;
    closePanel();
    await insertMarkup(markup);
    const cursor = bodyField.value.length - lengthAfterCursor;
    bodyField.setSelectionRange(cursor, cursor);
  }

  // The offered draft stays in memory, so new writing can replace the kept copy while the offer still shows
  function restoreDraft(): void {
    if (!offeredDraft) return;

    fields.title = offeredDraft.title;
    fields.slug = offeredDraft.slug;
    fields.summary = offeredDraft.summary;
    fields.body = offeredDraft.body;
    offeredDraft = null;
    preview.schedule(fields.body);
    keepDraft(savedFields);
  }

  function discardDraft(): void {
    offeredDraft = null;
    keepDraft(savedFields);
  }

  function handleBodyKeydown(event: KeyboardEvent): void {
    cursorMovedAt = Date.now();
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return;

    const markup = shortcutMarkup(event.key);
    if (!markup) return;
    event.preventDefault();
    void insertMarkup(markup);
  }

  function handleBodyInput(event: Event & { currentTarget: HTMLTextAreaElement }): void {
    preview.schedule(event.currentTarget.value);
  }

  function handleBodyKeyup(event: KeyboardEvent): void {
    if (cursorKeys.includes(event.key)) followCursor();
  }

  /** Scrolls the preview so the block holding the cursor sits in the middle of it */
  function followCursor(): void {
    if (!bodyField || !previewPane) return;

    const blocks = previewPane.querySelector(".markdown")?.children;
    if (!blocks || blocks.length === 0) return;

    const index = Math.min(blockIndexAt(fields.body, bodyField.selectionStart), blocks.length - 1);
    blocks[index].scrollIntoView({ block: "center" });
  }

  /** Scrolls the preview to the same share of the way down as the body, when the body was scrolled by hand */
  function followScroll(): void {
    if (!bodyField || !previewPane) return;
    if (Date.now() - cursorMovedAt < cursorScrollDelay) return;

    const bodyRange = bodyField.scrollHeight - bodyField.clientHeight;
    const share = bodyRange > 0 ? bodyField.scrollTop / bodyRange : 0;
    previewPane.scrollTop = share * (previewPane.scrollHeight - previewPane.clientHeight);
  }

  function handleKeydown(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      formElement?.requestSubmit();
    }
  }

  // A new render comes after typing, so the preview scrolls to the block being written
  $effect(() => {
    void preview.html;
    if (document.activeElement === bodyField) untrack(followCursor);
  });

  /** Shows the result of a save. SvelteKit takes focus away after one, so this gives it back */
  async function showResult(update: () => Promise<void>): Promise<void> {
    const focused = document.activeElement;
    await update();
    if (focused instanceof HTMLElement && document.activeElement === document.body) focused.focus({ preventScroll: true });
  }

  /** Moves focus to the first field with an error, in the pane that holds it */
  async function showFirstError(): Promise<void> {
    const errors = form?.errors;
    shownPane = errors?.title || errors?.slug || errors?.summary ? "details" : "write";
    // A field can only take focus once Svelte shows its pane
    await tick();
    formElement?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  const saveArticle: SubmitFunction = ({ action, cancel }) => {
    const deleting = action.search === "?/delete";
    problem = "";
    if (!deleting && !hasChanges && !form?.errors) {
      nothingToSave = true;
      cancel();
      return;
    }

    const submitted = { ...fields };
    const wasPublished = data.article.published;
    return async ({ result, update }) => {
      if (result.type === "error") {
        problem = failureText(deleting ? "deleted" : "saved", result.status);
        return;
      }
      // Only a delete redirects
      if (result.type === "redirect") {
        clearDraft(articleID);
        await update();
        return;
      }

      if (result.type === "success") {
        keepDraft(submitted);
        await invalidateAll();
      }
      await showResult(() => update({ reset: false, invalidateAll: false }));

      // The form is gone if the editor was left during the save, and the page's data is another page's
      if (!formElement) return;
      if (result.type === "failure") {
        await showFirstError();
        return;
      }
      justPublished = !wasPublished && savedFields.published;
      // The server trims these. One that was typed in during the save keeps its newer text
      if (fields.title === submitted.title) fields.title = savedFields.title;
      if (fields.slug === submitted.slug) fields.slug = savedFields.slug;
      if (fields.summary === submitted.summary) fields.summary = savedFields.summary;
    };
  };

  $effect(() => {
    untrack(() => {
      const draft = readDraft(articleID, savedFields.slug);
      if (draft && !hasSameText(draft, savedFields)) offeredDraft = draft;
    });

    return () => preview.stop();
  });
</script>

<svelte:window onkeydown={handleKeydown} />

<PageHead title="Editing {data.article.title}" description="Write an article." noindex />

<form class="editor" data-shown={shownPane} method="POST" action="?/save" bind:this={formElement} use:enhance={saveArticle} oninput={handleFormInput}>
  <header class="bar">
    <a class="back label" href={resolve("/admin/articles")}><ArrowLeft size="1.125em" aria-hidden="true" /> <span class="back-label">Articles</span></a>

    <div class="title-field">
      <input
        class="title"
        name="title"
        aria-label="Title"
        placeholder="Title"
        bind:value={fields.title}
        aria-invalid={form?.errors?.title ? true : undefined}
        aria-describedby={form?.errors?.title ? titleErrorID : undefined}
      />
      {#if form?.errors?.title}
        <p class="field-error" id={titleErrorID}>{form.errors.title[0]}</p>
      {/if}
    </div>

    <!-- A checkbox underneath, so it works without JavaScript. Either word toggles it -->
    <label class="switch">
      <span class="side" aria-hidden="true">Draft</span>
      <input type="checkbox" role="switch" name="published" aria-label="Published" bind:checked={fields.published} />
      <span class="track" aria-hidden="true"></span>
      <span class="side" aria-hidden="true">Published</span>
    </label>
    <span class="theme"><ThemeToggle /></span>
    <p class="status" class:error={problem !== "" || form?.errors} role="status">{status}</p>
    <span class="save"><Button type="submit" variant="primary">Save</Button></span>
  </header>

  <div class="details">
    <Field label="Slug" name="slug" bind:value={fields.slug} error={form?.errors?.slug?.[0]} />
    <Field label="Summary" name="summary" bind:value={fields.summary} error={form?.errors?.summary?.[0]} />
    <!-- The saved slug, since the address only changes once a new slug is saved -->
    <a class="view" href={resolve("/(site)/articles/[slug]", { slug: data.article.slug })} target="_blank" rel="noopener">
      View<span class="visually-hidden"> (opens in a new tab)</span>
      <ArrowUpRight size="1.125em" aria-hidden="true" />
    </a>
  </div>

  <div class="tabs">
    <button type="button" aria-pressed={shownPane === "write"} onclick={() => (shownPane = "write")}>Write</button>
    <button type="button" aria-pressed={shownPane === "preview"} onclick={() => (shownPane = "preview")}>Preview</button>
    <button type="button" aria-pressed={shownPane === "details"} onclick={() => (shownPane = "details")}>Details</button>
  </div>

  <div class="panes">
    <div class="writing">
      {#if offeredDraft}
        <div class="restore">
          <p>Unsaved text from {formatDraftTime(offeredDraft.savedAt)}.</p>
          <div class="restore-actions">
            <Button small onclick={restoreDraft}>Restore</Button>
            <Button small onclick={discardDraft}>Discard</Button>
          </div>
        </div>
      {/if}
      <div class="toolbar">
        {#each shortcutEntries as entry (entry.name)}
          <Button small aria-keyshortcuts="Control+{entry.shortcut} Meta+{entry.shortcut}" onclick={() => insertMarkup(entry.markup)}>
            {entry.name} <kbd aria-hidden="true">{entry.shortcut}</kbd>
          </Button>
        {/each}
        <ImagePicker small onpick={url => insertMarkup({ kind: "block", block: `![Alt text](${url})`, select: "Alt text" })} />
        <MusicPanel oninsert={insertFromPanel} />
        <EditorPanel label="Insert">
          {#snippet icon()}<Plus size="1.125em" aria-hidden="true" />{/snippet}
          {#snippet children(close)}<MarkdownReference oninsert={markup => insertFromPanel(markup, close)} />{/snippet}
        </EditorPanel>
      </div>
      <textarea
        class="body"
        name="body"
        aria-label="Body"
        placeholder="Write in markdown"
        bind:value={fields.body}
        aria-invalid={form?.errors?.body ? true : undefined}
        aria-describedby={form?.errors?.body ? bodyErrorID : undefined}
        bind:this={bodyField}
        oninput={handleBodyInput}
        onkeydown={handleBodyKeydown}
        onkeyup={handleBodyKeyup}
        onclick={followCursor}
        onscroll={followScroll}></textarea>
      {#if form?.errors?.body}
        <p class="field-error" id={bodyErrorID}>{form.errors.body[0]}</p>
      {/if}
    </div>

    <div class="preview" role="region" aria-label="Preview" bind:this={previewPane}>
      {#if preview.failed}
        <p class="preview-failed" role="status">Preview unavailable. It tries again when you next type.</p>
      {/if}
      <div class="page">
        <ArticleView
          title={fields.title || "Untitled"}
          summary={fields.summary}
          date={data.preview.date}
          dateTime={data.preview.dateTime}
          readingMinutes={preview.readingMinutes}
          html={preview.html}
        />
        {#if fields.body.trim() === ""}
          <p class="empty">Nothing written yet.</p>
        {/if}
      </div>
    </div>
  </div>

  <footer class="footer">
    <p>
      {wordCount}
      {wordCount === 1 ? "word" : "words"}
      {#if wordCount > 0}· {preview.readingMinutes} minute read{/if}
    </p>
    <Confirm verb="Delete" name={data.article.title} formaction="?/delete" />
  </footer>
</form>

<style>
  .editor {
    display: grid;
    grid-template-areas: "bar" "details" "tabs" "panes" "footer";
    grid-template-rows: auto auto auto minmax(0, 1fr) auto;
    height: 100dvh;
  }

  .bar {
    display: grid;
    grid-area: bar;
    grid-template-areas: "back title switch theme status save";
    /* The status has a set width, so a longer one wraps and never takes room from the title */
    grid-template-columns: auto minmax(0, 1fr) auto auto 9rem auto;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    padding: var(--space-1) var(--page-gutter);
    border-bottom: var(--rule-section);
  }

  .back {
    display: inline-flex;
    grid-area: back;
    align-items: center;
    gap: 0.4rem;
    min-width: 2.75rem;
    min-height: 2.75rem;
    text-decoration-color: transparent;
    transition: text-decoration-color var(--duration-quick) var(--ease-out);
  }

  .title-field {
    grid-area: title;
    min-width: 0;
  }

  .title {
    width: 100%;
    padding: 0.25rem 0;
    border: 0;
    border-bottom: 3px solid transparent;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-display);
    font-size: var(--type-medium);
    font-weight: 900;
    line-height: 1.1;
    text-transform: uppercase;
    caret-color: var(--red);

    &::placeholder {
      color: var(--muted);
    }

    &[aria-invalid="true"] {
      border-bottom-color: var(--red);
    }
  }

  .theme {
    grid-area: theme;
  }

  .save {
    grid-area: save;
  }

  .status {
    grid-area: status;
    text-align: end;
    line-height: 1.3;
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;

    &.error {
      color: var(--red-text);
      font-weight: 700;
    }
  }

  .tabs {
    button {
      flex: 1;
      min-height: 2.75rem;
      padding: 0.25rem 0.75rem;
      border: 0;
      background: transparent;
      color: var(--ink);
      font: inherit;
      font-size: 0.9375rem;
      font-weight: 700;
      cursor: pointer;

      &[aria-pressed="true"] {
        background: var(--ink);
        color: var(--paper);
      }
    }
  }

  .switch {
    display: inline-flex;
    grid-area: switch;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.25rem;
    font-size: 0.9375rem;
    font-weight: 700;
    cursor: pointer;

    /* Hidden but still focusable, so the keyboard reaches it */
    input {
      position: absolute;
      width: 1px;
      height: 1px;
      opacity: 0;
    }
  }

  .side {
    color: var(--muted);
    transition: color var(--duration-quick) var(--ease-out);
  }

  .switch:not(:has(:checked)) .side:first-child,
  .switch:has(:checked) .side:last-child {
    color: var(--ink);
  }

  .track {
    position: relative;
    width: 2.75rem;
    height: 1.5rem;
    border: var(--rule-row);
    transition: background-color var(--duration-quick) var(--ease-out);

    &::after {
      content: "";
      position: absolute;
      top: 2px;
      left: 2px;
      width: 1rem;
      height: 1rem;
      background: var(--ink);
      transition: transform var(--duration-quick) var(--ease-out);
    }
  }

  .switch:has(:checked) .track {
    background: var(--red);

    &::after {
      transform: translateX(1.25rem);
    }
  }

  .switch:has(:focus-visible) .track {
    outline: 3px solid var(--red);
    outline-offset: 3px;
  }

  .details {
    display: grid;
    grid-area: details;
    grid-template-columns: minmax(0, 16rem) minmax(0, 1fr) auto;
    align-items: start;
    gap: var(--space-2) var(--space-3);
    padding: var(--space-2) var(--page-gutter);
    border-bottom: 1px solid var(--line);
  }

  .view {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    min-height: 2.75rem;
    /* The height of a field's label and the gap under it, so the link lines up with the inputs */
    margin-top: calc(var(--type-small) * 1.6 + 0.35rem);
    font-weight: 700;
  }

  .tabs {
    display: none;
    grid-area: tabs;
    padding: 0.25rem var(--page-gutter);
    border-bottom: 1px solid var(--line);
  }

  .panes {
    display: grid;
    grid-area: panes;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    min-height: 0;
  }

  .writing {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: var(--space-2) var(--page-gutter) 0;
    border-right: var(--rule-row);
  }

  .restore {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin-bottom: var(--space-2);
    padding: var(--space-1) var(--space-1) var(--space-1) var(--space-2);
    background: var(--sunken);
    font-size: var(--type-small);
    font-weight: 600;
  }

  .restore-actions {
    display: flex;
    gap: var(--space-1);
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1);
    padding-bottom: var(--space-2);
    border-bottom: 1px solid var(--line);
  }

  .body {
    flex: 1;
    padding: var(--space-2) 0 var(--space-4);
    border: 0;
    background: transparent;
    color: var(--ink);
    font-family: var(--font-code);
    font-size: 0.875rem;
    line-height: 1.75;
    caret-color: var(--red);
    resize: none;
    tab-size: 2;

    &::placeholder {
      color: var(--muted);
    }
  }

  .field-error {
    margin-top: 0.25rem;
    color: var(--red-text);
    font-size: 0.875rem;
    font-weight: 700;
  }

  .preview {
    overflow-y: auto;
    padding-inline: var(--page-gutter);
  }

  .preview-failed {
    position: sticky;
    top: 0;
    max-width: var(--reading-width);
    margin: var(--space-2) auto 0;
    padding: var(--space-1) var(--space-2);
    background: var(--sunken);
    font-size: var(--type-small);
    font-weight: 600;
  }

  .page {
    max-width: var(--reading-width);
    margin-inline: auto;
    padding-bottom: var(--space-5);
  }

  .empty {
    color: var(--muted);
  }

  .footer {
    position: relative;
    display: flex;
    grid-area: footer;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    padding: 0 var(--page-gutter);
    border-top: 1px solid var(--line);
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
  }

  .footer :global(.question) {
    color: var(--ink);
  }

  kbd {
    padding: 0 0.3em;
    border: 1px solid var(--line);
    font: inherit;
    font-weight: 600;
  }

  @media (hover: hover) {
    .back:hover {
      text-decoration-color: var(--red);
    }
  }

  /* The delete question opens in the footer's empty middle */
  @media (min-width: 64.01rem) {
    .footer :global(.question) {
      inset: 0 calc(var(--page-gutter) + 4rem) 0 14rem;
      grid-auto-flow: column;
      justify-content: end;
      align-content: center;
      align-items: center;
      gap: var(--space-2);
      height: auto;

      :global(p) {
        -webkit-line-clamp: 1;
        line-clamp: 1;
      }

      :global(button) {
        min-height: 2.25rem;
        padding-block: 0.25rem;
      }
    }
  }

  /* One pane at a time, with everything but the writing in the Details pane, so the writing gets most of the screen */
  @media (max-width: 64rem) and (scripting: enabled) {
    .editor {
      grid-template-areas:
        "back theme status save"
        "tabs tabs tabs tabs"
        "title title title title"
        "switch switch switch switch"
        "details details details details"
        "footer footer footer footer"
        "panes panes panes panes";
      grid-template-columns: auto auto minmax(0, 1fr) auto;
      grid-template-rows: auto auto auto auto auto auto minmax(0, 1fr);
      align-items: center;
    }

    .editor > * {
      align-self: stretch;
    }

    .editor[data-shown="details"] {
      height: auto;
      min-height: 100dvh;
    }

    /* Its parts join the editor's grid, so the title and the switch can sit under the tabs */
    .bar {
      display: contents;
    }

    .back {
      margin-left: var(--page-gutter);
    }

    .theme {
      margin-left: var(--space-1);
    }

    .save {
      margin: 0.25rem var(--page-gutter) 0.25rem var(--space-2);
    }

    .title-field,
    .switch {
      margin: var(--space-2) var(--page-gutter) 0;
    }

    .switch {
      justify-self: start;
    }

    .tabs {
      display: flex;
      border-top: var(--rule-section);
    }

    .panes {
      grid-template-columns: minmax(0, 1fr);
    }

    .writing {
      padding-top: 0.25rem;
      border-right: 0;
    }

    .toolbar {
      padding-bottom: 0.25rem;

      /* A phone has no keys for the shortcuts, and the letters take a row's worth of room */
      kbd {
        display: none;
      }
    }

    .details {
      grid-template-columns: minmax(0, 1fr);
      border-bottom: 0;
    }

    .view {
      margin-top: 0;
      justify-self: start;
    }

    .footer {
      align-items: start;
      padding-bottom: calc(var(--question-space) + var(--space-2));
      border-top: 0;
      line-height: 2.75rem;

      :global(.question) {
        inset-inline: var(--page-gutter);
      }
    }

    .editor:not([data-shown="details"]) :is(.title-field, .switch, .details, .footer),
    .editor:not([data-shown="write"]) .writing,
    .editor:not([data-shown="preview"]) .preview,
    .editor[data-shown="details"] .panes {
      display: none;
    }
  }

  /* Without scripts the tabs do nothing, so everything but the preview shows, one part under the other */
  @media (max-width: 64rem) and (scripting: none) {
    .editor {
      grid-template-areas: "bar" "details" "panes" "footer";
      grid-template-rows: none;
      height: auto;
    }

    .bar {
      display: flex;
      flex-wrap: wrap;
    }

    .title-field {
      flex-basis: 100%;
    }

    .details,
    .panes {
      grid-template-columns: minmax(0, 1fr);
    }

    .preview {
      display: none;
    }

    .body {
      min-height: 60vh;
    }
  }

  @media (max-width: 40rem) {
    .back-label {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  }
</style>
