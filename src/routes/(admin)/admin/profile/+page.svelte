<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import SaveBar from "$lib/components/admin/SaveBar.svelte";
  import QuestionSpace from "$lib/components/admin/QuestionSpace.svelte";
  import { EditForm } from "$lib/components/form/editForm.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import type { PageProps } from "./$types";

  let { data, form: result }: PageProps = $props();

  const form = new EditForm({
    draftKey: "profile",
    saved: () => ({ name: data.profile.name, role: data.profile.role, intro: data.profile.intro, location: data.profile.location }),
    firstResult: untrack(() => result),
  });
</script>

<AdminPage title="Profile" description="Edit the profile.">
  <form method="POST" use:enhance={form.submit} oninput={form.handleInput}>
    <Field label="Name" name="name" bind:value={form.values.name} error={form.errors.name?.[0]} />
    <Field label="Role" name="role" bind:value={form.values.role} error={form.errors.role?.[0]} />
    <Field label="Intro" name="intro" hint="One line at the top of the home page" bind:value={form.values.intro} error={form.errors.intro?.[0]} />
    <Field label="Location" name="location" bind:value={form.values.location} error={form.errors.location?.[0]} />

    <QuestionSpace><SaveBar {form} /></QuestionSpace>
  </form>
</AdminPage>

<style>
  form {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    max-width: 40rem;
  }
</style>
