<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import Button from "$lib/components/form/Button.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import { FormSubmission } from "$lib/components/form/formSubmission.svelte";
  import SubmissionMessage from "$lib/components/form/SubmissionMessage.svelte";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  const submission = new FormSubmission(untrack(() => form));

  // After a failed save without JavaScript, the form shows what was typed. Otherwise it shows what's saved
  const values = $derived(form?.values ?? data.profile);
</script>

<AdminPage title="Profile" description="Edit the profile.">
  <form method="POST" use:enhance={submission.submit}>
    <Field label="Name" name="name" value={values.name} error={submission.errors.name?.[0]} />
    <Field label="Role" name="role" value={values.role} error={submission.errors.role?.[0]} />
    <Field label="Intro" name="intro" hint="One line at the top of the home page" value={values.intro} error={submission.errors.intro?.[0]} />
    <Field label="Location" name="location" value={values.location} error={submission.errors.location?.[0]} />

    <div class="actions">
      <Button type="submit" variant="primary">Save</Button>
      <SubmissionMessage status={submission.status} />
    </div>
  </form>
</AdminPage>

<style>
  form {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    max-width: 40rem;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin-top: var(--space-1);
  }
</style>
