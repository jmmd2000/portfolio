<script lang="ts">
  import { untrack } from "svelte";
  import { enhance } from "$app/forms";
  import AdminPage from "$lib/components/admin/AdminPage.svelte";
  import SaveBar from "$lib/components/admin/SaveBar.svelte";
  import QuestionSpace from "$lib/components/admin/QuestionSpace.svelte";
  import Checkbox from "$lib/components/form/Checkbox.svelte";
  import { EditForm } from "$lib/components/form/editForm.svelte";
  import { moodLine, statWord } from "$lib/plum/plumMood";
  import type { PageProps } from "./$types";

  let { data, form: result }: PageProps = $props();

  const form = new EditForm({
    draftKey: "live",
    saved: () => ({ visitorCountShown: data.settings.visitorCountShown ? "on" : "", spotifyShown: data.settings.spotifyShown ? "on" : "" }),
    firstResult: untrack(() => result),
  });

  const plumRows = $derived(
    data.plum
      ? [
          { name: "Food", value: data.plum.stats.food },
          { name: "Happiness", value: data.plum.stats.happiness },
          { name: "Energy", value: data.plum.stats.energy },
        ]
      : []
  );
</script>

<AdminPage title="Live parts" description="Settings for the parts of the site that change on their own.">
  <form method="POST" use:enhance={form.submit} oninput={form.handleInput}>
    <fieldset>
      <legend class="label">Visitor count</legend>
      <Checkbox label="Show the visitor count in the footer" name="visitorCountShown" bind:value={form.values.visitorCountShown} />
      <p class="hint">Visitors are still counted while it's hidden.</p>
    </fieldset>

    <fieldset>
      <legend class="label">Spotify</legend>
      <Checkbox label="Show what's playing on Spotify" name="spotifyShown" bind:value={form.values.spotifyShown} />
      <p class="hint">Takes the place of the Currently row labelled Listening while a track plays.</p>
    </fieldset>

    <QuestionSpace><SaveBar {form} /></QuestionSpace>
  </form>

  <section class="plum" aria-labelledby="plum-heading">
    <h2 class="label" id="plum-heading">Plum</h2>
    {#if data.plum}
      <p>{moodLine(data.plum)}.</p>
      <dl>
        {#each plumRows as row (row.name)}
          <div>
            <dt>{row.name}</dt>
            <dd>{row.value} out of 100, {statWord(row.value).toLowerCase()}</dd>
          </div>
        {/each}
      </dl>
    {:else}
      <p class="hint">Her stats couldn't be read.</p>
    {/if}
  </section>
</AdminPage>

<style>
  form {
    display: grid;
    gap: var(--space-2);
    width: 100%;
    max-width: 40rem;
  }

  fieldset {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
    margin: 0;
    padding: 0;
    border: none;
  }

  legend {
    margin-bottom: var(--space-1);
    padding: 0;
  }

  .hint {
    margin: 0;
    color: var(--muted);
  }

  .plum {
    display: grid;
    gap: var(--space-1);
    width: 100%;
    max-width: 40rem;

    h2 {
      margin-bottom: var(--space-1);
      font-size: var(--type-label);
    }
  }

  dl {
    display: grid;
    gap: 0.25rem;
    margin: 0;

    > div {
      display: grid;
      grid-template-columns: 7rem minmax(0, 1fr);
    }
  }

  dt {
    font-weight: 700;
  }

  dd {
    margin: 0;
  }
</style>
