<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import Button from "$lib/components/form/Button.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import { FormSubmission } from "$lib/components/form/formSubmission.svelte";
  import SubmissionMessage from "$lib/components/form/SubmissionMessage.svelte";
  import type { PageProps } from "./$types";

  let { form }: PageProps = $props();

  const submission = new FormSubmission(
    untrack(() => form),
    { resetOnSuccess: true }
  );
</script>

<AdminPage title="Change password" description="Change the admin password.">
  <form method="POST" use:enhance={submission.submit}>
    <Field label="Current password" type="password" name="currentPassword" autocomplete="current-password" required error={submission.errors.currentPassword?.[0]} />
    <Field label="New password" type="password" name="newPassword" autocomplete="new-password" minlength={8} maxlength={128} required error={submission.errors.newPassword?.[0]} />
    <Field label="New password again" type="password" name="confirmation" autocomplete="new-password" required error={submission.errors.confirmation?.[0]} />

    <div class="actions">
      <Button type="submit" variant="primary">Change password</Button>
      <SubmissionMessage status={submission.status} />
    </div>
  </form>
</AdminPage>

<style>
  form {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    max-width: 26rem;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-1) var(--space-2);
    margin-top: var(--space-1);
  }
</style>
