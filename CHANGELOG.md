# Changelog

## Unreleased

- Source is now public at https://github.com/nanoblog-co/nanoblog-react. `package.json` links to the repository and issue tracker.

## 1.0.0

First public release.

- `NanoblogProvider` to share one client.
- `useNanoblogPosts()` with pagination (`total`, `totalPages`, `hasNext`), `slugs`, `refetch`, and the slim catalog payload by default.
- `useNanoblogPost(slug)` with a separate `notFound` flag.
- Errors are reported as `NanoblogError` with a `code`, including a wrong API key and rate limits.
- Requests are cancelled when options change or the component unmounts.
- `<NanoblogPostList>` and `<NanoblogPostContent>` components.
- Built on `@nanoblog/js` 1.0 and re-exports its client and types.
