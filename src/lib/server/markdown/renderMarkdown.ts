import { Marked, type Token, type Tokens } from "marked";
import sanitizeHtml from "sanitize-html";
import type { ImageSize } from "$lib/images/resize";
import type { SpotifyLookup, SpotifyReference } from "$lib/server/spotify/items";
import { slugify } from "$lib/slugify";
import { renderChartBlock } from "./chartBlocks";
import { createCodeBlockRenderer, escapeHTML } from "./highlightCode";
import { replaceSpotifyTags, spotifyReferencesIn } from "./spotifyCards";

const siteHost = "jamesmddoyle.com";

const topHeadingLevel = 2;
const bottomHeadingLevel = 4;

/** The HTML tags an article can use. Any other tag is shown as text */
const allowedTags = [
  "p",
  "br",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "strong",
  "em",
  "del",
  "a",
  "code",
  "pre",
  "img",
  "hr",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "div",
  "figure",
  "figcaption",
  "span",
];

interface RenderOptions {
  /** Finds the songs and albums in the article, by their Spotify URIs. Without it, each one shows a card with only its link */
  lookUpSpotifyItems?: (references: SpotifyReference[]) => Promise<Map<string, SpotifyLookup>>;
  /** Finds the sizes of the article's images, so the page holds their space. An image without one gets no size */
  lookUpImageSizes?: (urls: string[]) => Promise<Map<string, ImageSize>>;
  /** Adds a note where a song or album tag can't be shown, for the editor */
  showProblems?: boolean;
}

/**
 * Turns a heading's text into an id for its link: "Getting started" becomes "getting-started". HTML entities
 * like "&amp;" are dropped first, so "Cats &amp; dogs" becomes "cats-dogs".
 */
function slugFor(headingText: string): string {
  const slug = slugify(headingText.replace(/&[a-z0-9#]+;/gi, " "));
  return slug === "" ? "section" : slug;
}

/**
 * The words in a heading's tokens, without markdown or link addresses. marked's own text renderer returns the raw
 * markdown inside bold and italic text, which would put a link's address in the heading's id.
 */
function plainText(tokens: Token[]): string {
  return tokens
    .map(token => {
      if (token.type === "html") return "";
      if ("tokens" in token && token.tokens !== undefined) return plainText(token.tokens);
      return "text" in token && typeof token.text === "string" ? token.text : "";
    })
    .join("");
}

function isAllowedTag(name: string): boolean {
  return allowedTags.includes(name.toLowerCase());
}

/** The tag that some markdown starts with, when it's one an article can't use */
function forbiddenTagAtStart(markdown: string): string | null {
  const match = /^<\/?([a-z][a-z0-9-]*)(?=[\s/>])[^>]*>/i.exec(markdown);
  return match && !isAllowedTag(match[1]) ? match[0] : null;
}

/** Turns the tags that an article can't use into text. The sanitiser would drop them, and everything after an unclosed one */
function showForbiddenTags(html: string): string {
  return html.replaceAll(/<\/?([a-z][^\s/>]*)[^>]*>?/gi, (tag, name: string) => (isAllowedTag(name) ? tag : escapeHTML(tag)));
}

/** Whether any of the tokens, or the tokens inside them, is a link */
function containsLink(tokens: Token[]): boolean {
  return tokens.some(token => token.type === "link" || ("tokens" in token && token.tokens !== undefined && containsLink(token.tokens)));
}

function isExternalLink(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false;

  try {
    const host = new URL(href).hostname;
    return host !== siteHost && host !== `www.${siteHost}`;
  } catch {
    return false;
  }
}

function isHTTPSImage(src: string | undefined): boolean {
  if (!src) return false;

  try {
    return new URL(src).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Turns an article's markdown into HTML. marked does not sanitise, so sanitize-html runs last over everything with a
 * strict allowlist. Headings get ids from their text and link to themselves, links keep only safe addresses, images
 * only load over https, and code blocks are highlighted. An image alone on its line links to its own file, so it can
 * be enlarged, and its title becomes a caption. A tag outside the allowlist shows as text. Song and album
 * tags become cards, and chart blocks become chart placeholders, which go through the same sanitising as the rest.
 */
export async function renderMarkdown(markdown: string, options: RenderOptions = {}): Promise<string> {
  const { lookUpSpotifyItems, lookUpImageSizes, showProblems = false } = options;
  const renderCodeBlock = await createCodeBlockRenderer();
  let spotifyLookups = new Map<string, SpotifyLookup>();
  let imageSizes = new Map<string, ImageSize>();
  // The ids this render made, so a hand-written id in raw HTML can be told apart and dropped
  const headingIDs = new Set<string>();

  const marked = new Marked({
    // marked reads some tags, such as an unclosed <textarea>, as HTML that runs to the end of the article
    tokenizer: {
      html(source): Tokens.HTML | undefined | false {
        return forbiddenTagAtStart(source.trimStart()) === null ? false : undefined;
      },
      tag(source): Tokens.Tag | false {
        const tag = forbiddenTagAtStart(source);
        return tag === null ? false : { type: "html", raw: tag, text: tag, inLink: this.lexer.state.inLink, inRawBlock: false, block: false };
      },
    },
    renderer: {
      heading({ tokens, depth }: Tokens.Heading): string {
        const level = Math.min(Math.max(depth, topHeadingLevel), bottomHeadingLevel);
        const baseID = slugFor(plainText(tokens));
        let id = baseID;
        for (let repeat = 2; headingIDs.has(id); repeat++) {
          id = `${baseID}-${repeat}`;
        }
        headingIDs.add(id);
        const content = this.parser.parseInline(tokens);
        // The heading links to its own section, unless it holds a link already, since links can't nest
        const linkedContent = containsLink(tokens) ? content : `<a class="heading-link" href="#${id}">${content}</a>`;
        return `<h${level} id="${id}">${linkedContent}</h${level}>\n`;
      },
      code({ text, lang }: Tokens.Code): string {
        if (lang === "chart") return renderChartBlock(text, showProblems);
        return renderCodeBlock(text, lang);
      },
      paragraph({ tokens }: Tokens.Paragraph): string {
        const content = this.parser.parseInline(tokens);
        const [image] = tokens;
        if (tokens.length !== 1 || image.type !== "image" || !isHTTPSImage(image.href)) return `<p>${content}</p>\n`;

        const link = `<a class="image-link" href="${escapeHTML(image.href)}">${content}</a>`;
        // A figure can't go inside a paragraph
        return image.title ? `<figure>${link}<figcaption>${escapeHTML(image.title)}</figcaption></figure>\n` : `<p>${link}</p>\n`;
      },
      html({ text }: Tokens.HTML | Tokens.Tag): string {
        return showForbiddenTags(replaceSpotifyTags(text, spotifyLookups, showProblems));
      },
      checkbox({ checked }: Tokens.Checkbox): string {
        return `<input type="checkbox" aria-label="Done" disabled${checked ? " checked" : ""}> `;
      },
    },
  });

  // The songs, albums and image sizes have to be looked up before the render, which can't wait for anything
  const tokens = marked.lexer(markdown);
  const spotifyReferences: SpotifyReference[] = [];
  const imageURLs: string[] = [];
  void marked.walkTokens(tokens, token => {
    if (token.type === "html") spotifyReferences.push(...spotifyReferencesIn(token.text));
    if (token.type === "image") imageURLs.push(token.href);
  });
  if (lookUpSpotifyItems) spotifyLookups = await lookUpSpotifyItems(spotifyReferences);
  if (lookUpImageSizes) imageSizes = await lookUpImageSizes(imageURLs);

  const html = marked.parser(tokens);

  /** Keeps a heading's id only when this render made it, and only on the first heading that has it */
  function keepGeneratedID(tagName: string, attribs: sanitizeHtml.Attributes): sanitizeHtml.Tag {
    const { id, ...otherAttribs } = attribs;
    if (id && headingIDs.delete(id)) return { tagName, attribs: { ...otherAttribs, id } };

    return { tagName, attribs: otherAttribs };
  }

  return sanitizeHtml(html, {
    // Only the renderer writes an input, for a task list. One written by hand is shown as text
    allowedTags: [...allowedTags, "input"],
    allowedAttributes: {
      a: ["href", "rel"],
      h2: ["id"],
      h3: ["id"],
      h4: ["id"],
      img: ["src", "alt", "width", "height", { name: "loading", values: ["lazy"] }, { name: "referrerpolicy", values: ["no-referrer"] }],
      input: [{ name: "type", values: ["checkbox"] }, { name: "aria-label", values: ["Done"] }, "checked", "disabled"],
      ol: ["start"],
      th: [{ name: "align", values: ["left", "center", "right"] }],
      td: [{ name: "align", values: ["left", "center", "right"] }],
      div: ["data-demo", "data-chart"],
      pre: [{ name: "tabindex", values: ["0"] }],
    },
    allowedClasses: {
      a: ["heading-link", "album-card", "song-card", "image-link"],
      figure: ["code-block", "chart"],
      p: ["album-problem", "chart-problem"],
      span: ["line", "keyword", "comment", "string", "constant", "function", "type", "album-card-cover", "album-card-text", "album-card-name", "album-card-meta", "album-card-listen"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
      h2: keepGeneratedID,
      h3: keepGeneratedID,
      h4: keepGeneratedID,
      // An image can come from any site, so it waits until it's near the screen and doesn't tell that site which page it's on
      img: (tagName, attribs) => {
        const imageAttribs: sanitizeHtml.Attributes = { ...attribs, loading: "lazy", referrerpolicy: "no-referrer" };
        delete imageAttribs.width;
        delete imageAttribs.height;
        const size = imageSizes.get(attribs.src);
        if (size) {
          imageAttribs.width = String(size.width);
          imageAttribs.height = String(size.height);
        }

        return { tagName, attribs: imageAttribs };
      },
      a: (tagName, attribs) => {
        const linkAttribs = { ...attribs };
        delete linkAttribs.rel;
        if (attribs.href && isExternalLink(attribs.href)) linkAttribs.rel = "external noopener";

        return { tagName, attribs: linkAttribs };
      },
    },
    exclusiveFilter: frame => {
      if (frame.tag === "img") return !isHTTPSImage(frame.attribs.src);
      // A div is only kept as a demo or chart placeholder. Any other div keeps its content but loses the tag
      if (frame.tag === "div" && frame.attribs["data-demo"] === undefined && frame.attribs["data-chart"] === undefined) return "excludeTag";

      return false;
    },
  });
}
