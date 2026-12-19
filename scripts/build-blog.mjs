// Render the blog under site/blog/: an index, one page per post and a full-text RSS feed.
// Posts are HTML fragments in apps/showcase/blog/posts/; `{{base}}` in a fragment becomes the
// site root, relative on pages and absolute in the feed. Run from build-site.mjs.
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const source = path.join(root, "apps", "showcase", "blog");
const target = path.join(process.argv[2] ?? path.join(root, "site"), "blog");
const siteUrl = (process.env.NATIVR_SITE_URL ?? "https://nativr.github.io/nativr/").replace(
  /\/?$/u,
  "/",
);

const posts = JSON.parse(await readFile(path.join(source, "posts.json"), "utf8"))
  .map((post) => ({ ...post, published: new Date(post.date) }))
  .sort((left, right) => right.published - left.published);
for (const post of posts) {
  if (!/^[a-z0-9-]+$/u.test(post.slug)) throw new Error(`Invalid post slug ${post.slug}`);
  if (Number.isNaN(post.published.getTime())) throw new Error(`Invalid date for ${post.slug}`);
  post.body = await readFile(path.join(source, "posts", `${post.slug}.html`), "utf8");
  if (post.body.includes("]]>")) throw new Error(`${post.slug} cannot appear in a CDATA section`);
}

const escape = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const longDate = (date) =>
  date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
const policy = [
  "default-src 'self'",
  "img-src 'self'",
  "style-src 'self'",
  "script-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

function page({ title, description, base, canonical, body }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${policy}" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="description" content="${escape(description)}" />
    <meta name="color-scheme" content="light dark" />
    <title>${escape(title)}</title>
    <link rel="canonical" href="${canonical}" />
    <link rel="alternate" type="application/rss+xml" title="NativR blog" href="${siteUrl}blog/feed.xml" />
    <link rel="stylesheet" href="${base}blog/blog.css" />
  </head>
  <body>
    <header class="topbar">
      <a class="wordmark" href="${base}">Nativ<span>R</span></a>
      <nav aria-label="Site">
        <a href="${base}">Showcase</a>
        <a href="${base}blog/">Blog</a>
        <a href="${base}playground/">Playground</a>
        <a href="https://github.com/nativr/nativr">GitHub</a>
      </nav>
    </header>
    <main>
${body}
    </main>
    <footer class="footer">
      <p>
        <a href="${base}blog/feed.xml">RSS feed</a> ·
        More R posts from around the web at <a href="https://www.r-bloggers.com/">R-bloggers</a> ·
        NativR is independent software and is not affiliated with the R Foundation.
      </p>
    </footer>
  </body>
</html>
`;
}

await mkdir(path.join(target, "images"), { recursive: true });
await cp(path.join(source, "blog.css"), path.join(target, "blog.css"));
await cp(path.join(source, "images"), path.join(target, "images"), { recursive: true });

for (const post of posts) {
  const directory = path.join(target, post.slug);
  await mkdir(directory, { recursive: true });
  const body = `      <article class="post">
        <p class="meta"><time datetime="${post.published.toISOString()}">${longDate(post.published)}</time></p>
        <h1>${escape(post.title)}</h1>
${post.body.replaceAll("{{base}}", "../../")}
        <p class="syndication">
          Read more R posts at <a href="https://www.r-bloggers.com/">R-bloggers</a>, or browse the
          <a href="../">NativR blog</a>.
        </p>
      </article>`;
  await writeFile(
    path.join(directory, "index.html"),
    page({
      title: `${post.title} | NativR blog`,
      description: post.summary,
      base: "../../",
      canonical: `${siteUrl}blog/${post.slug}/`,
      body,
    }),
  );
}

const listing = posts
  .map(
    (post) => `        <li>
          <p class="meta"><time datetime="${post.published.toISOString()}">${longDate(post.published)}</time></p>
          <h2><a href="${post.slug}/">${escape(post.title)}</a></h2>
          <p>${escape(post.summary)}</p>
        </li>`,
  )
  .join("\n");
await writeFile(
  path.join(target, "index.html"),
  page({
    title: "NativR blog",
    description: "Posts about NativR, an R runtime for the browser, and the R behavior it matches.",
    base: "../",
    canonical: `${siteUrl}blog/`,
    body: `      <section class="intro">
        <h1>NativR blog</h1>
        <p>
          Notes on running R in the browser and on the GNU R behavior that NativR reproduces.
          Subscribe with the <a href="feed.xml">RSS feed</a>.
        </p>
      </section>
      <ul class="posts">
${listing}
      </ul>`,
  }),
);

// Feed readers and aggregators such as R-bloggers need the full post with absolute links.
const absolute = (html) =>
  html
    .replaceAll("{{base}}", siteUrl)
    .replace(
      /(href|src)="(?!https?:|mailto:|#)([^"]*)"/gu,
      (_match, attribute, value) => `${attribute}="${new URL(value, siteUrl).href}"`,
    );
const items = posts
  .map((post) => {
    const link = `${siteUrl}blog/${post.slug}/`;
    const content = `${absolute(post.body)}
<p>Read more R posts at <a href="https://www.r-bloggers.com/">R-bloggers</a>.</p>`;
    return `    <item>
      <title>${escape(post.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${post.published.toUTCString()}</pubDate>
      <category>R</category>
      <description>${escape(post.summary)}</description>
      <content:encoded><![CDATA[${content}]]></content:encoded>
    </item>`;
  })
  .join("\n");
await writeFile(
  path.join(target, "feed.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>NativR blog</title>
    <link>${siteUrl}blog/</link>
    <atom:link href="${siteUrl}blog/feed.xml" rel="self" type="application/rss+xml" />
    <description>Posts about NativR, an R runtime for the browser, and the R behavior it matches.</description>
    <language>en</language>
    <lastBuildDate>${posts[0]?.published.toUTCString() ?? new Date(0).toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`,
);
console.log(
  `Rendered ${posts.length} blog posts and the RSS feed in ${path.relative(root, target)}/`,
);
