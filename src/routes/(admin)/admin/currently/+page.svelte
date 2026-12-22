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
  import { formDrafts, type FormValues } from "$lib/components/form/formDrafts.svelte";
  import type { CurrentlyRow } from "$lib/server/content/currently";
  import type { PageProps } from "./$types";
  import CurrentlyFields from "./CurrentlyFields.svelte";
  import { RowPicks } from "./rowPicks.svelte";
  import RowSearch from "./RowSearch.svelte";
  import { rowSource } from "./rowSource";

  let { data, form }: PageProps = $props();

  const newRow: FormValues = { label: "", title: "", subtitle: "", url: "", imageURL: "", source: "", shown: "on" };

  /** A saved row as the text its form shows */
  function rowValues(row: CurrentlyRow): FormValues {
    return {
      label: row.label,
      title: row.title,
      subtitle: row.subtitle ?? "",
      url: row.url ?? "",
      imageURL: row.imageURL ?? "",
      source: rowSource(row) ?? "",
      shown: row.shown ? "on" : "",
    };
  }

  const savedRows: ItemRow[] = $derived(data.rows.map(row => ({ key: `row-${row.id}`, id: row.id, title: row.title, above: row.shown ? row.label : `${row.label}, hidden`, imageURL: row.imageURL })));
  const rows = $derived([...savedRows, ...deletedRows("row", savedRows)]);

  // The form that shows before one is picked. It stays the same when the first row moves
  let fallbackKey = $state(untrack(() => rows[0]?.key));

  const choice = $derived(
    chooseItem(
      page.url.searchParams.get("item") ?? form?.key ?? null,
      rows.map(row => row.key),
      ["row-new"],
      fallbackKey
    )
  );
  const chosen = $derived(data.rows.find(row => `row-${row.id}` === choice.key));

  // A row that was deleted somewhere else only has its unsaved text left. `form` holds an answer when there's no script
  const isDeleted = $derived(chosen === undefined && choice.key !== "row-new");
  const typing = $derived(page.url.searchParams.has("typed") || form?.key === choice.key || isDeleted);
  const picks = new RowPicks();

  /** Opens a row that was just added, with focus on its heading */
  async function openAdded(key: string): Promise<void> {
    await goto(resolve(`/admin/currently?item=${key}`), { noScroll: true });
    await tick();
    document.querySelector<HTMLElement>("main h2")?.focus();
    picks.announceAdded(key, chosen?.label ?? "Row");
  }

  /** Goes back to the list, with focus on the deleted row's neighbour */
  async function leaveDeleted(): Promise<void> {
    formDrafts.clear(choice.key);
    const nextKey = neighbourKey(rows, choice.key) ?? "row-new";
    fallbackKey = nextKey;
    await goto(resolve("/admin/currently"), { replaceState: true, noScroll: true, invalidateAll: true });
    await tick();
    document.getElementById(`row-${nextKey}`)?.focus();
  }
</script>

<AdminPage title="Currently" description="Edit what's listed under Currently on the home page.">
  {#snippet actions()}
    <AddLink id="row-row-new" href="?item=row-new" label="Add row" unsaved={formDrafts.has("row-new")} />
  {/snippet}

  <ItemPanes {choice} backLabel="Currently">
    {#snippet lists()}
      <ItemList label="Rows" {rows} {choice} moveAction="?/move" />
    {/snippet}

    <!-- Each row gets a new form. Unsaved text waits in formDrafts while another row is open -->
    {#key choice.key}
      {#if !typing}
        <RowSearch rowKey={choice.key} row={chosen} {picks} onadded={openAdded} ondeleted={leaveDeleted} />
      {:else}
        <ItemForm
          title={chosen?.label ?? "New row"}
          itemName={chosen?.title}
          draftKey={choice.key}
          id={chosen?.id}
          addAction="?/add"
          updateAction="?/update"
          deleteAction="?/delete"
          saved={chosen ? rowValues(chosen) : choice.key === "row-new" ? newRow : undefined}
          result={form?.key === choice.key ? form : undefined}
          ondeleted={leaveDeleted}
        >
          {#snippet children(itemForm)}<CurrentlyFields form={itemForm} searchKey={isDeleted ? undefined : choice.key} />{/snippet}
        </ItemForm>
      {/if}
    {/key}
  </ItemPanes>
</AdminPage>
