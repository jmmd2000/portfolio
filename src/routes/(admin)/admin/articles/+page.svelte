<script lang="ts">
  import { resolve } from "$app/paths";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import ItemForm from "$lib/components/admin/ItemForm.svelte";
  import type { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import { articleSlugFrom } from "$lib/schemas/article";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  /** The title before the newest change to it. Set when the title gets focus, since kept text can be put back in it */
  let titleBefore = "";

  /** The slug follows the title while it's empty or still made from the title, so a slug typed by hand stays */
  function followTitle(itemForm: EditForm): void {
    const { title, slug } = itemForm.values;
    if (slug === "" || slug === articleSlugFrom(titleBefore)) itemForm.values.slug = articleSlugFrom(title);
    titleBefore = title;
  }

  /** The server makes a slug when it's left empty, so this shows the one it would make */
  function fillEmptySlug(itemForm: EditForm): void {
    if (itemForm.values.slug.trim() === "") itemForm.values.slug = articleSlugFrom(itemForm.values.title);
  }
</script>

<AdminPage title="Articles" description="Edit the articles.">
  {#if data.articles.length > 0}
    <ol class="articles">
      {#each data.articles as article (article.id)}
        <li>
          <a class="name" href={resolve("/(editor)/admin/articles/[id]", { id: String(article.id) })}>{article.title}</a>
          <p class="status" class:draft={!article.published}>{article.status}</p>
        </li>
      {/each}
    </ol>
  {:else}
    <p class="empty">No articles yet.</p>
  {/if}

  <ItemForm title="New article" draftKey="article-new" addAction="?/add" saved={{ title: "", slug: "", summary: "" }} result={form}>
    {#snippet children(itemForm)}
      <Field
        label="Title"
        name="title"
        bind:value={itemForm.values.title}
        onfocus={() => (titleBefore = itemForm.values.title)}
        oninput={() => followTitle(itemForm)}
        error={itemForm.errors.title?.[0]}
      />
      <Field label="Slug" name="slug" bind:value={itemForm.values.slug} onchange={() => fillEmptySlug(itemForm)} error={itemForm.errors.slug?.[0]} />
      <div class="wide">
        <Field label="Summary" name="summary" bind:value={itemForm.values.summary} error={itemForm.errors.summary?.[0]} />
      </div>
    {/snippet}
  </ItemForm>
</AdminPage>

<style>
  .articles {
    display: grid;
    width: 100%;
    max-width: 48rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    padding-block: var(--space-2);
    border-bottom: 1px solid var(--line);
  }

  .name {
    display: inline-block;
    padding-block: 0.25rem;
    font-size: 1.125rem;
    font-weight: 700;
    text-decoration-color: transparent;
    transition: text-decoration-color var(--duration-quick) var(--ease-out);

    &:focus-visible {
      text-decoration-color: var(--red);
    }
  }

  .status {
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
  }

  .draft {
    color: var(--red-text);
    font-weight: 700;
  }

  @media (hover: hover) {
    .name:hover {
      text-decoration-color: var(--red);
    }
  }

  .empty {
    color: var(--muted);
  }
</style>
