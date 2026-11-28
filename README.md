# @nanoblog/react

React hooks and components for [Nanoblog](https://nanoblog.co) posts and changelogs. Built on [`@nanoblog/js`](https://www.npmjs.com/package/@nanoblog/js), which it installs for you.

For server components, Astro, or plain JavaScript, use `@nanoblog/js` directly.

```bash
npm install @nanoblog/react
```

Requires React 18 or later.

## Quick start

```tsx
"use client";

import { NanoblogProvider, NanoblogPostList } from "@nanoblog/react";

export function Blog() {
  return (
    <NanoblogProvider apiKey="nbp_...">
      <NanoblogPostList postHref={(post) => `/blog/${post.slug}`} />
    </NanoblogProvider>
  );
}
```

`apiKey` is the public project key from the Nanoblog dashboard. It is safe to use in the browser.

## Hooks

Every hook takes `apiKey` and `baseUrl`, or reads them from the nearest `<NanoblogProvider>`.

### `useNanoblogPosts(options)`

```tsx
const { posts, loading, error, total, totalPages, hasNext, refetch } = useNanoblogPosts({
  type: "blog",
  page: 1,
  perPage: 10,
});
```

| Option | Default | Notes |
| --- | --- | --- |
| `type` | `"all"` | `"blog"`, `"changelog"`, or `"all"` |
| `page`, `perPage` | `1`, `10` | `perPage` max 50 |
| `order`, `orderBy` | `"desc"`, `"publishedAt"` | |
| `slugs` | | Fetch up to 50 named posts |
| `include` | `"catalog"` | No post bodies. Use `"full"` for markdown, HTML, and metafields |
| `enabled` | `true` | `false` skips the request |

The hook cancels the previous request when options change or the component unmounts, so an older response never replaces a newer one.

### `useNanoblogPost(slug, options)`

```tsx
const { post, loading, error, notFound } = useNanoblogPost(slug);
```

`notFound` is `true` when the post is missing or unpublished. `error` is set only for real failures, such as a wrong API key.

### Errors

`error` is a `NanoblogError` with `.status` and `.code`. Codes include `invalid_api_key`, `rate_limited`, and `network_error`. See the [`@nanoblog/js` README](https://www.npmjs.com/package/@nanoblog/js#errors) for the full list.

## Components

### `<NanoblogPostList>`

Titles, dates, and excerpts in a `<ul>`. Shows blog posts by default. Accepts every `useNanoblogPosts` option except `include`, plus:

| Prop | Notes |
| --- | --- |
| `postHref(post)` | Link each title |
| `renderPost(post)` | Replace the markup for each item |
| `className` | |
| `dateLocale` | Defaults to the browser's locale |
| `loadingFallback`, `emptyFallback` | Any React node |
| `errorFallback` | A node, or `(error) => node` |

### `<NanoblogPostContent post={post} />`

Renders `post.contentHtml`. Nanoblog sanitizes it on the server.

```tsx
import { useNanoblogPost, NanoblogPostContent } from "@nanoblog/react";

export function Article({ slug }: { slug: string }) {
  const { post, loading, error, notFound } = useNanoblogPost(slug, { apiKey: "nbp_..." });
  if (loading) return <p>Loading…</p>;
  if (error) return <p>Could not load the post.</p>;
  if (notFound || !post) return <p>Post not found.</p>;
  return (
    <article>
      <h1>{post.title}</h1>
      <NanoblogPostContent post={post} />
    </article>
  );
}
```

## Also exported

`createNanoblog`, `NanoblogClient`, `NanoblogError`, `postsToHtml`, and the `@nanoblog/js` types, so one install covers both.

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
```

Requires Node 18 or later. Issues and pull requests are welcome at [github.com/nanoblog-co/nanoblog-react](https://github.com/nanoblog-co/nanoblog-react/issues).

## Releasing

1. Bump `version` in `package.json` and add an entry to `CHANGELOG.md`.
2. Commit, then create a GitHub release with the tag `v<version>`, for example `v1.0.1`.
3. The **Publish** workflow typechecks, tests, builds, and publishes to npm with provenance.

When a release needs a new `@nanoblog/js`, publish that first and raise the `@nanoblog/js` range in `package.json`.

The workflow uses npm trusted publishing, so no npm token is stored in GitHub. It needs a one-time setup on npm: on the package's **Settings** page, add a trusted publisher for GitHub Actions with organization `nanoblog-co`, repository `nanoblog-react`, and workflow `publish.yml`.

## License

MIT
