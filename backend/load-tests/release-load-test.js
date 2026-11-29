import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const BASE_URL = __ENV.GRAPHQL_URL || 'http://localhost:4000/graphql';

const graphqlErrorRate = new Rate('graphql_errors');
const healthTrend = new Trend('health_query_duration', true);
const listReleasesTrend = new Trend('list_releases_duration', true);
const getReleaseTrend = new Trend('get_release_duration', true);
const createReleaseTrend = new Trend('create_release_duration', true);
const toggleStepTrend = new Trend('toggle_step_duration', true);

export const options = {
  stages: [
    { duration: '20s', target: 10 },
    { duration: '20s', target: 25 },
    { duration: '20s', target: 50 },
    { duration: '20s', target: 100 },
    { duration: '20s', target: 200 },
    { duration: '20s', target: 500 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    graphql_errors: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
};

function graphqlRequest(query, variables = {}) {
  const payload = JSON.stringify({ query, variables });
  const params = {
    headers: { 'Content-Type': 'application/json' },
  };
  return http.post(BASE_URL, payload, params);
}

function hasNoGraphQLErrors(res) {
  if (res.status !== 200) {
    return false;
  }
  try {
    const body = res.json();
    return !body.errors || body.errors.length === 0;
  } catch {
    return false;
  }
}

export default function () {
  // 1. Health query
  group('health_query', () => {
    const res = graphqlRequest(`query { health }`);
    healthTrend.add(res.timings.duration);
    const ok = check(res, {
      'health status 200': (r) => r.status === 200,
      'health no graphql errors': (r) => hasNoGraphQLErrors(r),
    });
    graphqlErrorRate.add(!ok);
  });

  // 2. Get all releases (paginated)
  group('releases_query', () => {
    const res = graphqlRequest(
      `query GetReleases($limit: Int, $offset: Int) {
        releases(limit: $limit, offset: $offset) {
          id
          name
          releaseDate
          status
          completedCount
          progressPercentage
        }
      }`,
      { limit: 20, offset: 0 }
    );
    listReleasesTrend.add(res.timings.duration);
    const ok = check(res, {
      'releases status 200': (r) => r.status === 200,
      'releases no graphql errors': (r) => hasNoGraphQLErrors(r),
    });
    graphqlErrorRate.add(!ok);
  });

  // 3. Create release -> 4. Get release by ID -> 5. Toggle checklist step -> Cleanup
  let createdId = null;

  group('create_release_mutation', () => {
    const res = graphqlRequest(
      `mutation CreateRelease($input: CreateReleaseInput!) {
        createRelease(input: $input) {
          id
          name
          status
        }
      }`,
      {
        input: {
          name: `k6-load-${__VU}-${__ITER}`,
          releaseDate: new Date().toISOString(),
          additionalInfo: 'Automated k6 load test record',
        },
      }
    );
    createReleaseTrend.add(res.timings.duration);
    const ok = check(res, {
      'createRelease status 200': (r) => r.status === 200,
      'createRelease no graphql errors': (r) => hasNoGraphQLErrors(r),
    });
    graphqlErrorRate.add(!ok);

    if (ok) {
      createdId = res.json()?.data?.createRelease?.id ?? null;
    }
  });

  if (createdId) {
    group('get_release_by_id_query', () => {
      const res = graphqlRequest(
        `query GetRelease($id: ID!) {
          release(id: $id) {
            id
            name
            status
            completedSteps
          }
        }`,
        { id: createdId }
      );
      getReleaseTrend.add(res.timings.duration);
      const ok = check(res, {
        'getRelease status 200': (r) => r.status === 200,
        'getRelease no graphql errors': (r) => hasNoGraphQLErrors(r),
      });
      graphqlErrorRate.add(!ok);
    });

    group('toggle_step_mutation', () => {
      const res = graphqlRequest(
        `mutation ToggleStep($releaseId: ID!, $stepId: String!, $completed: Boolean!) {
          toggleReleaseStep(releaseId: $releaseId, stepId: $stepId, completed: $completed) {
            id
            status
            completedCount
          }
        }`,
        {
          releaseId: createdId,
          stepId: 'github_prs',
          completed: true,
        }
      );
      toggleStepTrend.add(res.timings.duration);
      const ok = check(res, {
        'toggleStep status 200': (r) => r.status === 200,
        'toggleStep no graphql errors': (r) => hasNoGraphQLErrors(r),
      });
      graphqlErrorRate.add(!ok);
    });

    // Clean up test record so DB size remains bounded during load tests
    graphqlRequest(
      `mutation DeleteRelease($id: ID!) {
        deleteRelease(id: $id) {
          success
        }
      }`,
      { id: createdId }
    );
  }

  sleep(0.5);
}
