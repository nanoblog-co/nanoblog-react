import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createNanoblog,
  NanoblogError,
  type NanoblogClient,
  type NanoblogPost,
  type PostInclude,
  type PostType,
} from "@nanoblog/js";

export {
  createNanoblog,
  NanoblogClient,
  NanoblogError,
  postsToHtml,
  DEFAULT_BASE_URL,
} from "@nanoblog/js";
export type {
  NanoblogClientOptions,
  NanoblogErrorCode,
  NanoblogMetafieldDefinition,
  NanoblogPost,
  NanoblogSeo,
  PostInclude,
  PostType,
} from "@nanoblog/js";

/** Where to load content from. Pass these to a hook, or once to `<NanoblogProvider>`. */
export type NanoblogConnection = {
  /** Public project API key (`nbp_...`). */
  apiKey?: string;
  /** Origin of the Nanoblog instance. Defaults to https://nanoblog.co */
  baseUrl?: string;
  /** A client you already created. Takes precedence over `apiKey` and `baseUrl`. */
  client?: NanoblogClient;
};

const NanoblogContext = createContext<NanoblogClient | null>(null);

/** Share one Nanoblog client with every hook and component below it. */
export function NanoblogProvider({
  apiKey,
  baseUrl,
  client,
  children,
}: NanoblogConnection & { children?: ReactNode }) {
  const value = useMemo(
    () => client ?? (apiKey ? createNanoblog({ apiKey, baseUrl }) : null),
    [client, apiKey, baseUrl]
  );
  return <NanoblogContext.Provider value={value}>{children}</NanoblogContext.Provider>;
}

function useClient(connection: NanoblogConnection): NanoblogClient {
  const fromContext = useContext(NanoblogContext);
  const { client, apiKey, baseUrl } = connection;
  const own = useMemo(
    () => client ?? (apiKey ? createNanoblog({ apiKey, baseUrl }) : null),
    [client, apiKey, baseUrl]
  );
  const resolved = own ?? fromContext;
  if (!resolved) {
    throw new NanoblogError(
      "No Nanoblog API key. Pass { apiKey } to the hook or wrap your app in <NanoblogProvider apiKey=\"nbp_...\">.",
      0,
      null,
      "invalid_options"
    );
  }
  return resolved;
}

function toError(error: unknown): NanoblogError {
  if (error instanceof NanoblogError) return error;
  return new NanoblogError(error instanceof Error ? error.message : String(error), 0, null, "http_error");
}

function isAbort(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/**
 * Run a request whenever `key` changes. Cancels the previous request so a slow
 * response can never overwrite a newer one.
 */
function useRequest<T>(key: string, enabled: boolean, run: (signal: AbortSignal) => Promise<T>, initial: T) {
  const [state, setState] = useState<{ key: string; data: T; error: NanoblogError | null; loading: boolean }>({
    key,
    data: initial,
    error: null,
    loading: enabled,
  });
  const [attempt, setAttempt] = useState(0);
  const refetch = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!enabled) {
      setState({ key, data: initial, error: null, loading: false });
      return;
    }
    const controller = new AbortController();
    setState((prev) => ({ key, data: prev.key === key ? prev.data : initial, error: null, loading: true }));
    run(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ key, data, error: null, loading: false });
      },
      (error: unknown) => {
        if (controller.signal.aborted || isAbort(error)) return;
        setState({ key, data: initial, error: toError(error), loading: false });
      }
    );
    return () => controller.abort();
    // `run` and `initial` are recreated every render; `key` captures their inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled, attempt]);

  // While a new key loads, do not show the previous key's data or error.
  const current = state.key === key;
  return {
    data: current ? state.data : initial,
    error: current ? state.error : null,
    loading: current ? state.loading : enabled,
    refetch,
  };
}

export type UseNanoblogPostsOptions = NanoblogConnection & {
  /** `blog`, `changelog`, or `all` (default). */
  type?: PostType | "all";
  page?: number;
  perPage?: number;
  order?: "asc" | "desc";
  orderBy?: "publishedAt" | "createdAt" | "updatedAt";
  /** Fetch these posts by slug (max 50). */
  slugs?: readonly string[];
  /**
   * Payload size. Defaults to `"catalog"`: titles, excerpts, images, and dates
   * without post bodies, which is what lists need. Pass `"full"` for markdown,
   * HTML, and metafields, or a field list such as `["html"]`.
   */
  include?: PostInclude | "full";
  /** Set to `false` to skip loading, for example until a value is known. */
  enabled?: boolean;
};

export type UseNanoblogPostsResult = {
  posts: NanoblogPost[];
  loading: boolean;
  error: NanoblogError | null;
  /** Total matching posts, or `null` when the server does not report it. */
  total: number | null;
  totalPages: number | null;
  hasNext: boolean;
  refetch: () => void;
};

const EMPTY_POSTS = { posts: [] as NanoblogPost[], total: null as number | null, totalPages: null as number | null, hasNext: false };

/** Load a page of published posts. */
export function useNanoblogPosts(options: UseNanoblogPostsOptions = {}): UseNanoblogPostsResult {
  const client = useClient(options);
  const { type, page, perPage, order, orderBy, slugs, enabled = true } = options;
  const include = options.include ?? "catalog";
  const key = JSON.stringify([client.baseUrl, client.apiKey, type, page, perPage, order, orderBy, slugs, include]);

  const { data, loading, error, refetch } = useRequest(
    key,
    enabled,
    async (signal) => {
      const result = await client.listPosts({
        type,
        page,
        perPage,
        order,
        orderBy,
        slugs,
        include: include === "full" ? undefined : include,
        signal,
      });
      return { posts: result.posts, total: result.total, totalPages: result.totalPages, hasNext: result.hasNext };
    },
    EMPTY_POSTS
  );

  return { ...data, loading, error, refetch };
}

export type UseNanoblogPostOptions = NanoblogConnection & {
  /** Defaults to markdown, HTML, and metafields. */
  include?: PostInclude;
  enabled?: boolean;
};

export type UseNanoblogPostResult = {
  /** The post, or `null` while loading or when it is missing or unpublished. */
  post: NanoblogPost | null;
  loading: boolean;
  /** Set for real failures, such as a wrong API key. A missing post is not an error. */
  error: NanoblogError | null;
  /** `true` once loading finished and the post does not exist or is unpublished. */
  notFound: boolean;
  refetch: () => void;
};

/** Load one published post by slug. */
export function useNanoblogPost(
  slug: string | null | undefined,
  options: UseNanoblogPostOptions = {}
): UseNanoblogPostResult {
  const client = useClient(options);
  const { include, enabled = true } = options;
  const trimmed = slug?.trim() ?? "";
  const key = JSON.stringify([client.baseUrl, client.apiKey, trimmed, include]);

  const { data, loading, error, refetch } = useRequest<NanoblogPost | null | undefined>(
    key,
    enabled && trimmed !== "",
    (signal) => client.getPost(trimmed, { include, signal }),
    undefined
  );

  return {
    post: data ?? null,
    loading,
    error,
    notFound: !loading && !error && data === null,
    refetch,
  };
}

export type NanoblogPostListProps = Omit<UseNanoblogPostsOptions, "include"> & {
  className?: string;
  /** Link each title. Return `null` to render the title without a link. */
  postHref?: (post: NanoblogPost) => string | null | undefined;
  /** Replace the default markup for each post. */
  renderPost?: (post: NanoblogPost) => ReactNode;
  /** Locale for dates. Defaults to the browser's. */
  dateLocale?: string;
  loadingFallback?: ReactNode;
  emptyFallback?: ReactNode;
  errorFallback?: ReactNode | ((error: NanoblogError) => ReactNode);
};

function formatDate(value: string | null | undefined, locale?: string): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric" });
}

/** A ready-made list of post titles, dates, and excerpts. Defaults to blog posts. */
export function NanoblogPostList({
  className,
  postHref,
  renderPost,
  dateLocale,
  loadingFallback = <p>Loading…</p>,
  emptyFallback = <p>No posts yet.</p>,
  errorFallback,
  type = "blog",
  ...options
}: NanoblogPostListProps) {
  const { posts, loading, error } = useNanoblogPosts({ ...options, type });

  if (loading) return <div className={className}>{loadingFallback}</div>;
  if (error) {
    const fallback =
      typeof errorFallback === "function" ? errorFallback(error) : errorFallback ?? <p role="alert">Could not load posts.</p>;
    return <div className={className}>{fallback}</div>;
  }
  if (posts.length === 0) return <div className={className}>{emptyFallback}</div>;

  return (
    <ul className={className}>
      {posts.map((post) => {
        if (renderPost) return <li key={post.id}>{renderPost(post)}</li>;
        const href = postHref?.(post);
        const date = formatDate(post.publishedAt, dateLocale);
        return (
          <li key={post.id}>
            <h3>{href ? <a href={href}>{post.title}</a> : post.title}</h3>
            {date && post.publishedAt ? <time dateTime={post.publishedAt}>{date}</time> : null}
            {post.excerpt ? <p>{post.excerpt}</p> : null}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Render a post's sanitized HTML. Nanoblog sanitizes `contentHtml` on the
 * server, so it is safe to insert.
 */
export function NanoblogPostContent({ post, className }: { post: NanoblogPost; className?: string }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: post.contentHtml ?? "" }} />;
}
