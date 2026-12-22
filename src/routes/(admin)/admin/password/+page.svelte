<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import SaveBar from "$lib/components/admin/SaveBar.svelte";
  import QuestionSpace from "$lib/components/admin/QuestionSpace.svelte";
  import { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import type { PageProps } from "./$types";

  let { form: result }: PageProps = $props();

  // Passwords have no draft key, so they're never kept in the browser
  const form = new EditForm({
    saved: () => ({ currentPassword: "", newPassword: "", confirmation: "" }),
    firstResult: untrack(() => result),
  });
</script>

<AdminPage title="Change password" description="Change the admin password.">
  <form method="POST" use:enhance={form.submit} oninput={form.handleInput}>
    <Field label="Current password" type="password" name="currentPassword" bind:value={form.values.currentPassword} autocomplete="current-password" required error={form.errors.currentPassword?.[0]} />
    <Field
      label="New password"
      type="password"
      name="newPassword"
      bind:value={form.values.newPassword}
      autocomplete="new-password"
      minlength={8}
      maxlength={128}
      required
      error={form.errors.newPassword?.[0]}
    />
    <Field label="New password again" type="password" name="confirmation" bind:value={form.values.confirmation} autocomplete="new-password" required error={form.errors.confirmation?.[0]} />

    <QuestionSpace><SaveBar {form} label="Change password" /></QuestionSpace>
  </form>
</AdminPage>

<style>
  form {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    max-width: 26rem;
  }
</style>
