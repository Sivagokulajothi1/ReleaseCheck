import {
  ApolloClient,
  CombinedGraphQLErrors,
  HttpLink,
  InMemoryCache,
  ServerError,
  ServerParseError,
  from,
} from '@apollo/client';
import { ErrorLink } from '@apollo/client/link/error';

const DEFAULT_GRAPHQL_URL = 'http://localhost:4000/graphql';
const REQUEST_TIMEOUT_MS = 15_000;

export const GRAPHQL_ENDPOINT: string =
  import.meta.env.VITE_GRAPHQL_URL?.trim() || DEFAULT_GRAPHQL_URL;

const timeoutFetch: typeof fetch = async (input, init) => {
  const controller = new AbortController();
  const externalSignal = init?.signal;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener(
        'abort',
        () => controller.abort(externalSignal.reason),
        { once: true }
      );
    }
  }

  const timerId = window.setTimeout(() => {
    controller.abort(new DOMException('Request timeout', 'TimeoutError'));
  }, REQUEST_TIMEOUT_MS);

  try {
    return await fetch(input, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timerId);
  }
};

const errorLink = new ErrorLink(({ error, operation }) => {
  if (import.meta.env.DEV) {
    if (CombinedGraphQLErrors.is(error)) {
      console.error(
        `[GraphQL error in ${operation.operationName}]:`,
        error.errors
      );
    } else {
      console.error(
        `[Network error in ${operation.operationName}]:`,
        error
      );
    }
  }
});

const httpLink = new HttpLink({
  uri: GRAPHQL_ENDPOINT,
  fetch: timeoutFetch,
});

export function createApolloClient(): ApolloClient {
  return new ApolloClient({
    link: from([errorLink, httpLink]),
    cache: new InMemoryCache({
      typePolicies: {
        Release: {
          keyFields: ['id'],
        },
        ChecklistStep: {
          keyFields: ['id'],
        },
        Query: {
          fields: {
            releases: {
              merge(_existing, incoming) {
                return incoming;
              },
            },
          },
        },
      },
    }),
  });
}

export const apolloClient = createApolloClient();

/**
 * Converts Apollo Client v4 GraphQL, server, and network errors into
 * user-friendly messages for the UI.
 */
export function formatApiError(error: unknown): string {
  if (CombinedGraphQLErrors.is(error)) {
    const first = error.errors[0];
    if (first) {
      const code = first.extensions?.code;
      if (code === 'DATABASE_ERROR') {
        return 'The database is currently unavailable. Please try again in a moment.';
      }
      if (code === 'CONFLICT') {
        return 'This release was modified concurrently. Please refresh and try again.';
      }
      if (code === 'RATE_LIMITED') {
        return 'Too many requests sent to the API. Please wait a moment and try again.';
      }
      return first.message;
    }
  }

  if (ServerError.is(error)) {
    if (error.statusCode === 429) {
      return 'Too many requests sent to the API. Please wait a moment and try again.';
    }

    try {
      const parsed = JSON.parse(error.bodyText) as {
        errors?: Array<{ message?: string }>;
        error?: { message?: string };
      };
      const extracted =
        parsed.errors?.[0]?.message ?? parsed.error?.message;
      if (extracted) {
        return extracted;
      }
    } catch {
      // Fallback to HTTP status message if response body is not JSON
    }

    return `Server returned an unexpected error (HTTP ${error.statusCode}).`;
  }

  if (ServerParseError.is(error)) {
    return 'Received an invalid response from the ReleaseCheck API.';
  }

  if (error instanceof Error) {
    if (
      error.name === 'TimeoutError' ||
      error.name === 'AbortError' ||
      /timeout/i.test(error.message)
    ) {
      return 'The request timed out while waiting for the ReleaseCheck API. Please try again.';
    }

    if (
      /failed to fetch|networkerror|network request failed|econnrefused|load failed/i.test(
        error.message
      )
    ) {
      return 'Unable to reach the ReleaseCheck backend API. Please verify the server is running and try again.';
    }

    return error.message;
  }

  return 'An unexpected error occurred while communicating with the server.';
}
