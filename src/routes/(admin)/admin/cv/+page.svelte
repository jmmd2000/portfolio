<script lang="ts">
  import { tick, untrack } from "svelte";
  import { goto } from "$app/navigation";
  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import AddLink from "$lib/components/admin/AddLink.svelte";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import { chooseItem, deletedRows, neighbourKey, type ItemRow } from "$lib/components/admin/itemChoice";
  import ItemForm from "$lib/components/admin/ItemForm.svelte";
  import ItemList from "$lib/components/admin/ItemList.svelte";
  import ItemPanes from "$lib/components/admin/ItemPanes.svelte";
  import { formDrafts } from "$lib/components/form/formDrafts.svelte";
  import type { PageProps } from "./$types";
  import { jobValues, newJob, newQualification, newSkillCategory, qualificationValues, skillCategoryValues } from "./formValues";
  import JobFields from "./JobFields.svelte";
  import QualificationFields from "./QualificationFields.svelte";
  import SkillCategoryFields from "./SkillCategoryFields.svelte";

  let { data, form }: PageProps = $props();

  const newKeys = ["job-new", "skill-new", "course-new"];

  /** The saved items of one kind, then any that were deleted somewhere else but still have unsaved text here */
  function withDeleted(kind: string, saved: ItemRow[]): ItemRow[] {
    return [...saved, ...deletedRows(kind, saved)];
  }

  const jobRows = $derived(
    withDeleted(
      "job",
      data.jobs.map(job => ({ key: `job-${job.id}`, id: job.id, title: job.title, below: job.company }))
    )
  );
  const skillRows = $derived(
    withDeleted(
      "skill",
      data.skillCategories.map(category => ({ key: `skill-${category.id}`, id: category.id, title: category.category }))
    )
  );
  const courseRows = $derived(
    withDeleted(
      "course",
      data.qualifications.map(course => ({ key: `course-${course.id}`, id: course.id, title: course.degree, below: course.institution }))
    )
  );
  const rows = $derived([...jobRows, ...skillRows, ...courseRows]);

  // The form that shows before one is picked. It stays the same when the first item moves
  let fallbackKey = $state(untrack(() => rows[0]?.key));

  const choice = $derived(
    chooseItem(
      page.url.searchParams.get("item") ?? form?.key ?? null,
      rows.map(row => row.key),
      newKeys,
      fallbackKey
    )
  );
  const result = $derived(form?.key === choice.key ? form : undefined);

  const job = $derived(data.jobs.find(item => `job-${item.id}` === choice.key));
  const skillCategory = $derived(data.skillCategories.find(item => `skill-${item.id}` === choice.key));
  const course = $derived(data.qualifications.find(item => `course-${item.id}` === choice.key));

  /** Goes back to the lists, with focus on the deleted item's neighbour */
  async function leaveDeleted(kindRows: ItemRow[], newKey: string): Promise<void> {
    const nextKey = neighbourKey(kindRows, choice.key) ?? newKey;
    fallbackKey = nextKey;
    await goto(resolve("/admin/cv"), { replaceState: true, noScroll: true, invalidateAll: true });
    await tick();
    document.getElementById(`row-${nextKey}`)?.focus();
  }
</script>

{#snippet list(name: string, rows: ItemRow[], add: { key: string; label: string }, moveAction?: string)}
  <section>
    <div class="head">
      <h2 class="item-name">{name}</h2>
      <AddLink id="row-{add.key}" href="?item={add.key}" label={add.label} unsaved={formDrafts.has(add.key)} />
    </div>
    <ItemList label={name} {rows} {choice} {moveAction} />
  </section>
{/snippet}

<AdminPage title="CV" description="Edit the CV.">
  <ItemPanes {choice} backLabel="CV">
    {#snippet lists()}
      {@render list("Jobs", jobRows, { key: "job-new", label: "Add job" })}
      {@render list("Skills", skillRows, { key: "skill-new", label: "Add group" }, "?/moveSkillCategory")}
      {@render list("Education", courseRows, { key: "course-new", label: "Add course" })}
    {/snippet}

    <!-- Each item gets a new form. Unsaved text waits in formDrafts while another item is open -->
    {#key choice.key}
      {#if choice.key.startsWith("job-")}
        <ItemForm
          title={job?.title ?? "New job"}
          draftKey={choice.key}
          id={job?.id}
          addAction="?/addJob"
          updateAction="?/updateJob"
          deleteAction="?/deleteJob"
          saved={job ? jobValues(job) : choice.key === "job-new" ? newJob : undefined}
          {result}
          ondeleted={() => leaveDeleted(jobRows, "job-new")}
        >
          {#snippet children(itemForm)}<JobFields form={itemForm} />{/snippet}
        </ItemForm>
      {:else if choice.key.startsWith("skill-")}
        <ItemForm
          title={skillCategory?.category ?? "New group"}
          draftKey={choice.key}
          id={skillCategory?.id}
          addAction="?/addSkillCategory"
          updateAction="?/updateSkillCategory"
          deleteAction="?/deleteSkillCategory"
          saved={skillCategory ? skillCategoryValues(skillCategory) : choice.key === "skill-new" ? newSkillCategory : undefined}
          {result}
          ondeleted={() => leaveDeleted(skillRows, "skill-new")}
        >
          {#snippet children(itemForm)}<SkillCategoryFields form={itemForm} />{/snippet}
        </ItemForm>
      {:else}
        <ItemForm
          title={course?.degree ?? "New course"}
          draftKey={choice.key}
          id={course?.id}
          addAction="?/addQualification"
          updateAction="?/updateQualification"
          deleteAction="?/deleteQualification"
          saved={course ? qualificationValues(course) : choice.key === "course-new" ? newQualification : undefined}
          {result}
          ondeleted={() => leaveDeleted(courseRows, "course-new")}
        >
          {#snippet children(itemForm)}<QualificationFields form={itemForm} />{/snippet}
        </ItemForm>
      {/if}
    {/key}
  </ItemPanes>
</AdminPage>

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2);
    padding-left: var(--space-2);
  }

  h2 {
    font-size: 1.375rem;
  }
</style>
