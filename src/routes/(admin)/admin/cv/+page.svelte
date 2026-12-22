<script lang="ts">
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import Fold from "$lib/components/admin/Fold.svelte";
  import ItemButtons from "$lib/components/admin/ItemButtons.svelte";
  import ItemForm from "$lib/components/admin/ItemForm.svelte";
  import Button from "$lib/components/form/Button.svelte";
  import type { Job, Qualification, SkillCategory } from "$lib/server/content/cv";
  import type { PageProps } from "./$types";
  import JobFields from "./JobFields.svelte";
  import QualificationFields from "./QualificationFields.svelte";
  import SkillCategoryFields from "./SkillCategoryFields.svelte";

  let { data, form }: PageProps = $props();

  const jobResult = $derived(form?.list === "jobs" ? form : undefined);
  const addJobResult = $derived(jobResult?.id === "new" ? jobResult : undefined);
  const skillResult = $derived(form?.list === "skills" ? form : undefined);
  const addSkillResult = $derived(skillResult?.id === "new" ? skillResult : undefined);
  const qualificationResult = $derived(form?.list === "qualifications" ? form : undefined);
  const addQualificationResult = $derived(qualificationResult?.id === "new" ? qualificationResult : undefined);

  /** A saved job as the text its form shows */
  function jobValues(job: Job): Record<string, string> {
    return {
      title: job.title,
      company: job.company,
      companyURL: job.companyURL ?? "",
      location: job.location ?? "",
      logoURL: job.logoURL,
      startDate: job.startDate.slice(0, 7),
      endDate: job.endDate?.slice(0, 7) ?? "",
      bullets: job.bullets.join("\n"),
      tags: job.tags.join("\n"),
    };
  }

  /** A saved skill category as the text its form shows */
  function skillValues(category: SkillCategory): Record<string, string> {
    return { category: category.category, items: category.items.join("\n") };
  }

  /** A saved qualification as the text its form shows */
  function qualificationValues(qualification: Qualification): Record<string, string> {
    return {
      degree: qualification.degree,
      institution: qualification.institution,
      location: qualification.location ?? "",
      grade: qualification.grade,
      startYear: String(qualification.startYear),
      endYear: String(qualification.endYear),
    };
  }
</script>

<AdminPage title="CV" description="Edit the CV.">
  <nav class="jump" aria-label="Sections">
    <a href="#jobs">Jobs</a>
    <a href="#skills">Skills</a>
    <a href="#education">Education</a>
  </nav>

  <!-- In each list, a result sent back without JavaScript goes to the form that was submitted -->
  <section id="jobs">
    <h2>Jobs</h2>
    <p class="order">Newest first, by date.</p>

    <ol class="items">
      {#each data.jobs as job (job.id)}
        {@const result = jobResult?.id === job.id ? jobResult : undefined}
        <li>
          <Fold name="{job.title} at {job.company}" open={result !== undefined}>
            <ItemForm action="?/updateJob" legend="{job.title} at {job.company}" id={job.id} {result} hideLegend>
              {#snippet children(errors)}
                <JobFields values={result?.values ?? jobValues(job)} {errors} />
              {/snippet}

              {#snippet actions()}
                <Button type="submit" variant="primary">Save</Button>
              {/snippet}
            </ItemForm>

            {#snippet buttons()}
              <ItemButtons id={job.id} name="{job.title} at {job.company}" deleteAction="?/deleteJob" />
            {/snippet}
          </Fold>
        </li>
      {/each}
    </ol>

    <Fold name="Add a job" add open={addJobResult !== undefined}>
      <ItemForm action="?/addJob" legend="Add a job" resetOnSuccess result={addJobResult} hideLegend>
        {#snippet children(errors)}
          <JobFields values={addJobResult?.values ?? {}} {errors} />
        {/snippet}

        {#snippet actions()}
          <Button type="submit" variant="primary">Add</Button>
        {/snippet}
      </ItemForm>
    </Fold>
  </section>

  <section id="skills">
    <h2>Skills</h2>
    <p class="order">In the order shown on the CV.</p>

    <ol class="items">
      {#each data.skillCategories as category, index (category.id)}
        {@const result = skillResult?.id === category.id ? skillResult : undefined}
        <li>
          <Fold name={category.category} open={result !== undefined}>
            <ItemForm action="?/updateSkillCategory" legend={category.category} id={category.id} {result} hideLegend>
              {#snippet children(errors)}
                <SkillCategoryFields values={result?.values ?? skillValues(category)} {errors} />
              {/snippet}

              {#snippet actions()}
                <Button type="submit" variant="primary">Save</Button>
              {/snippet}
            </ItemForm>

            {#snippet buttons()}
              <ItemButtons
                id={category.id}
                name={category.category}
                deleteAction="?/deleteSkillCategory"
                moveAction="?/moveSkillCategory"
                first={index === 0}
                last={index === data.skillCategories.length - 1}
              />
            {/snippet}
          </Fold>
        </li>
      {/each}
    </ol>

    <Fold name="Add a skill category" add open={addSkillResult !== undefined}>
      <ItemForm action="?/addSkillCategory" legend="Add a skill category" resetOnSuccess result={addSkillResult} hideLegend>
        {#snippet children(errors)}
          <SkillCategoryFields values={addSkillResult?.values ?? {}} {errors} />
        {/snippet}

        {#snippet actions()}
          <Button type="submit" variant="primary">Add</Button>
        {/snippet}
      </ItemForm>
    </Fold>
  </section>

  <section id="education">
    <h2>Education</h2>
    <p class="order">Newest first, by date.</p>

    <ol class="items">
      {#each data.qualifications as qualification (qualification.id)}
        {@const result = qualificationResult?.id === qualification.id ? qualificationResult : undefined}
        <li>
          <Fold name={qualification.degree} open={result !== undefined}>
            <ItemForm action="?/updateQualification" legend={qualification.degree} id={qualification.id} {result} hideLegend>
              {#snippet children(errors)}
                <QualificationFields values={result?.values ?? qualificationValues(qualification)} {errors} />
              {/snippet}

              {#snippet actions()}
                <Button type="submit" variant="primary">Save</Button>
              {/snippet}
            </ItemForm>

            {#snippet buttons()}
              <ItemButtons id={qualification.id} name={qualification.degree} deleteAction="?/deleteQualification" />
            {/snippet}
          </Fold>
        </li>
      {/each}
    </ol>

    <Fold name="Add a qualification" add open={addQualificationResult !== undefined}>
      <ItemForm action="?/addQualification" legend="Add a qualification" resetOnSuccess result={addQualificationResult} hideLegend>
        {#snippet children(errors)}
          <QualificationFields values={addQualificationResult?.values ?? {}} {errors} />
        {/snippet}

        {#snippet actions()}
          <Button type="submit" variant="primary">Add</Button>
        {/snippet}
      </ItemForm>
    </Fold>
  </section>
</AdminPage>

<style>
  .jump {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    font-weight: 700;
  }

  section {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    scroll-margin-top: var(--space-3);
  }

  section + section {
    margin-top: var(--space-3);
  }

  h2 {
    font-size: var(--type-medium);
    font-weight: 900;
  }

  .order {
    color: var(--muted);
    font-size: var(--type-small);
  }

  .items {
    margin: 0;
    padding: 0;
    list-style: none;
  }
</style>
