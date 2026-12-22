<!--
  @component
  A form field that holds a picture's address. It shows the picture and a button that changes it. The address itself is
  only shown when the browser runs no scripts, so it can be typed there.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Button from "$lib/components/form/Button.svelte";
  import Field from "$lib/components/form/Field.svelte";
  import ImagePicker from "./ImagePicker.svelte";

  interface Props {
    /** What the picture is, in lower case, like "logo" */
    noun: string;
    name: string;
    value?: string;
    error?: string;
    /** An optional picture can be removed */
    optional?: boolean;
    /** Leaves out the picture, for a form that shows it somewhere else */
    hidePicture?: boolean;
    /** More ways to find a picture. It gets the function that fills the field */
    tools?: Snippet<[fill: (url: string) => void]>;
  }

  let { noun, name, value = $bindable(""), error, optional = false, hidePicture = false, tools }: Props = $props();

  const id = $props.id();
  const errorID = `${id}-error`;

  let wrapper = $state<HTMLDivElement>();
  // The address that failed to load, so a new address gets its own try
  let failedURL = $state<string>();

  /** Puts the address in the field and tells the form, as typing would */
  function fill(url: string): void {
    const input = wrapper?.querySelector("input");
    if (!input) return;

    input.value = url;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
</script>

<div class="picture-field" data-field-name={noun} data-invalid={error ? true : undefined} bind:this={wrapper}>
  <div class="address"><Field label="{noun[0].toUpperCase()}{noun.slice(1)} address" {name} {optional} bind:value {error} /></div>
  <div class="picture">
    {#if !hidePicture}
      <span class="frame" class:empty={!value || failedURL === value}>
        {#if value && failedURL !== value}<img src={value} alt="" onerror={() => (failedURL = value)} />{/if}
      </span>
    {/if}
    <div class="tools">
      <ImagePicker label="{value ? 'Change' : 'Choose'} {noun}" describedBy={error ? errorID : undefined} onpick={fill} />
      {@render tools?.(fill)}
      {#if optional && value}<Button aria-label="Remove {noun}" onclick={() => fill("")}>Remove</Button>{/if}
    </div>
  </div>
  {#if error}<p id={errorID}>{error}</p>{/if}
</div>

<style>
  .picture-field {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
    margin-bottom: var(--space-2);
  }

  .address {
    display: none;
  }

  .picture {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .frame {
    display: grid;
    flex: none;
    place-items: center;
    width: 4rem;
    height: 4rem;

    img {
      max-height: 100%;
      filter: var(--filter-picture);
    }
  }

  .empty {
    background: var(--sunken);
  }

  .tools {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
  }

  p {
    color: var(--red-text);
    font-size: var(--type-small);
    font-weight: 700;
  }

  @media (scripting: none) {
    .address {
      display: block;
    }

    .tools,
    p {
      display: none;
    }
  }
</style>
