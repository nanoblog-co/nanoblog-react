import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToString } from "react-dom/server";
import {
  createNanoblog,
  NanoblogError,
  NanoblogPostContent,
  NanoblogPostList,
  NanoblogProvider,
  useNanoblogPost,
  useNanoblogPosts,
} from "../src/index.tsx";

test("NanoblogPostList renders the loading state first", () => {
  const html = renderToString(<NanoblogPostList apiKey="nbp_test" loadingFallback={<p>Wait</p>} className="list" />);
  assert.equal(html, '<div class="list"><p>Wait</p></div>');
});

test("hooks read the client from NanoblogProvider", () => {
  let seen: { loading: boolean; posts: unknown[] } | undefined;
  function Probe() {
    const result = useNanoblogPosts();
    seen = { loading: result.loading, posts: result.posts };
    return null;
  }
  renderToString(
    <NanoblogProvider apiKey="nbp_test">
      <Probe />
    </NanoblogProvider>
  );
  assert.deepEqual(seen, { loading: true, posts: [] });
});

test("a client passed to the provider is used as-is", () => {
  const client = createNanoblog({ apiKey: "nbp_custom", baseUrl: "https://cms.example.com" });
  let loading: boolean | undefined;
  function Probe() {
    loading = useNanoblogPosts({ enabled: false }).loading;
    return null;
  }
  renderToString(
    <NanoblogProvider client={client}>
      <Probe />
    </NanoblogProvider>
  );
  assert.equal(loading, false);
});

test("hooks without an API key throw a clear error", () => {
  function Probe() {
    useNanoblogPosts();
    return null;
  }
  assert.throws(() => renderToString(<Probe />), (error: unknown) => {
    assert.ok(error instanceof NanoblogError);
    assert.equal(error.code, "invalid_options");
    assert.match(error.message, /NanoblogProvider/);
    return true;
  });
});

test("useNanoblogPost does not load without a slug", () => {
  let state: ReturnType<typeof useNanoblogPost> | undefined;
  function Probe() {
    state = useNanoblogPost("  ", { apiKey: "nbp_test" });
    return null;
  }
  renderToString(<Probe />);
  assert.equal(state?.loading, false);
  assert.equal(state?.post, null);
  assert.equal(state?.notFound, false);
});

test("NanoblogPostContent inserts the post HTML", () => {
  const html = renderToString(
    <NanoblogPostContent post={{ id: "1", title: "T", slug: "t", contentHtml: "<p>Body</p>" }} className="body" />
  );
  assert.equal(html, '<div class="body"><p>Body</p></div>');
});
