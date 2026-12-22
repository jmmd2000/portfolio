<script lang="ts">
  import { trackEvent } from "$lib/analytics";
  import { fitText } from "$lib/attachments/fitText";
  import { linkText } from "$lib/components/contact/linkText";
  import type { Profile } from "$lib/server/content/profile";
  import type { Social } from "$lib/server/content/socials";
  import { siteURL } from "$lib/site";

  interface Props {
    profile: Profile;
    socials: Social[];
  }

  let { profile, socials }: Props = $props();

  const words = $derived(profile.name.split(" ").filter(word => word !== ""));

  function trackContactLink(social: Social): void {
    trackEvent({ name: "contact-link", data: { link: social.name, place: "cv" } });
  }
</script>

<header class="masthead">
  <!-- The spaces between the parts keep the name readable when copied or read from a PDF. The layout ignores them -->
  <h1 class="fitted-line" {@attach fitText(10)}>
    {#each words as word, index (index)}{index > 0 ? " " : ""}<span class="part" style:--letters={word.length}>{word}</span>{/each}
  </h1>
  <div class="row">
    <p class="role">{profile.role}</p>
    <ul class="contact">
      <li>{profile.location}</li>
      {#each socials as social, index (social.id)}
        {index > 0 ? " " : ""}
        <li><a href={social.url} rel="external" onclick={() => trackContactLink(social)}>{linkText(social.url)}</a></li>
      {/each}
      <li class="site">{linkText(siteURL)}</li>
    </ul>
  </div>
</header>

<style>
  .masthead {
    padding: var(--space-3) var(--page-padding) var(--space-4);
    border-bottom: var(--rule-section);
  }

  h1 {
    margin-bottom: var(--space-3);
    /* Close to the fitted size, so the name barely moves when fitText runs */
    font-size: min(10rem, 26vw);
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: end;
    gap: var(--space-3);
  }

  .role {
    font-size: var(--type-label);
    font-weight: 500;
    line-height: 1.3;
  }

  .contact {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1) var(--space-3);
    margin: 0;
    padding: 0;
    color: var(--muted);
    font-size: var(--type-small);
    font-weight: 600;
    list-style: none;

    a {
      color: var(--ink);
    }
  }

  .site {
    display: none;
  }

  @media (hover: none) {
    .contact a {
      display: inline-block;
      padding-block: var(--space-1);
    }
  }

  @media screen and (max-width: 47.5rem) {
    /* One item per line, each at least 44px tall so the links are easy to tap */
    .contact {
      flex-direction: column;
      align-items: flex-start;
      gap: 0;

      li:not(.site),
      a {
        display: flex;
        align-items: center;
        min-height: 2.75rem;
      }

      a {
        padding-block: 0;
      }
    }
  }

  @media print {
    .masthead {
      /* The name's letters are taller than its line, and anything past the top of the page area is cut off */
      padding: 0.25rem 0 var(--space-2);
      border-bottom-width: 2px;
    }

    h1 {
      margin-bottom: var(--space-1);
    }

    /* Laid out as text, so balanced lines never leave one detail alone on the last line. Shows the site address too */
    .contact {
      display: block;
      text-wrap: balance;

      li {
        display: inline-block;
        margin-right: var(--space-3);
      }

      a {
        text-decoration: none;
      }
    }
  }
</style>
