<script lang="ts">
  import LockKeyhole from "@lucide/svelte/icons/lock-keyhole";
  import { resolve } from "$app/paths";
  import { trackEvent } from "$lib/analytics";
  import { linkText } from "$lib/components/contact/linkText";
  import type { Social } from "$lib/server/content/socials";

  interface Props {
    socials: Social[];
    /** Left out when null */
    visitorCount: number | null;
  }

  let { socials, visitorCount }: Props = $props();

  let emailSocial = $derived(socials.find(social => social.url.startsWith("mailto:")));
  let otherSocials = $derived(socials.filter(social => social !== emailSocial));

  function trackContactLink(social: Social): void {
    trackEvent({ name: "contact-link", data: { link: social.name, place: "footer" } });
  }
</script>

<footer>
  <div class="row">
    <div class="links">
      {#if emailSocial}
        {@const email = emailSocial}
        <a class="email label" href={email.url} rel="external" onclick={() => trackContactLink(email)}>{linkText(email.url)}</a>
      {/if}
      <ul class="socials label">
        {#each otherSocials as social (social.id)}
          <li><a href={social.url} rel="external" onclick={() => trackContactLink(social)}>{social.name}</a></li>
        {/each}
      </ul>
    </div>
    <div class="end">
      {#if visitorCount !== null}
        <p class="visitors label">You are visitor {visitorCount.toLocaleString("en-GB")}</p>
      {/if}
      <a class="admin" href={resolve("/admin")} aria-label="Admin"><LockKeyhole size="1.25rem" strokeWidth={2.25} aria-hidden="true" /></a>
    </div>
  </div>
</footer>

<style>
  /* The footer swaps in the band's colours, so every link, outline and button inside it reads on the dark band */
  footer {
    --ink: var(--band-ink);
    --muted: var(--band-muted);
    --red: var(--band-red);
    --red-text: var(--band-red);

    padding: var(--space-4) var(--page-padding) var(--space-5);
    border-top: var(--rule-section);
    background: var(--band);
    color: var(--ink);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2) var(--space-3);
  }

  .end {
    display: flex;
    align-items: center;
    gap: 1.25rem;
  }

  .visitors {
    color: var(--muted);
  }

  /* 44px to tap. The margins hide the empty space around the icon, so the icon lines up with the page edge and the row stays as tall as its text */
  .admin {
    display: grid;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    margin: -0.75rem -0.8125rem -0.75rem -0.75rem;
    color: var(--muted);
    transition: color var(--duration-quick) var(--ease-out);

    &:focus-visible {
      outline-offset: -6px;
    }
  }

  .email {
    overflow-wrap: anywhere;
  }

  .socials {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  @media (hover: hover) {
    .admin:hover {
      color: var(--red);
    }
  }

  @media (hover: none) {
    .links a {
      display: inline-block;
      padding-block: var(--space-1);
    }
  }

  @media print {
    footer {
      display: none;
    }
  }
</style>
