import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { AppInstance, createApp } from '../src/server.js';
import { createInMemoryReleaseRepo } from './helpers/inMemoryReleaseRepo.js';

describe('GraphQL HTTP API', () => {
  let appInstance: AppInstance;

  beforeAll(async () => {
    const repo = createInMemoryReleaseRepo();
    appInstance = await createApp({ db: repo, enableRateLimit: false });
  });

  afterAll(async () => {
    await appInstance.apolloServer.stop();
  });

  it('1. executes health query', async () => {
    const res = await request(appInstance.app)
      .post('/graphql')
      .send({ query: 'query { health }' });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.health).toBe('ReleaseCheck API is running');
  });

  it('handles OPTIONS preflight requests to /graphql with proper CORS headers', async () => {
    const res = await request(appInstance.app)
      .options('/graphql')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type, Authorization');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173'
    );
    expect(res.headers['access-control-allow-credentials']).toBe('true');
    expect(res.headers['access-control-allow-methods']).toContain('OPTIONS');
    expect(res.headers['access-control-allow-methods']).toContain('POST');
    expect(res.headers['access-control-allow-headers']).toContain(
      'Content-Type'
    );
    expect(res.headers['access-control-allow-headers']).toContain(
      'Authorization'
    );
  });

  it('2. executes checklistSteps query and returns all 7 steps', async () => {
    const res = await request(appInstance.app)
      .post('/graphql')
      .send({
        query: 'query { checklistSteps { id label } }',
      });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.checklistSteps).toHaveLength(7);
    expect(res.body.data.checklistSteps[0]).toEqual({
      id: 'github_prs',
      label: 'All relevant GitHub pull requests have been merged.',
    });
    expect(res.body.data.checklistSteps[6]).toEqual({
      id: 'production_deployment',
      label: 'Deployed in production.',
    });
  });

  it('3-7. supports full release GraphQL lifecycle (create, list, update, toggleStep, delete)', async () => {
    // 4. Create release mutation
    const createRes = await request(appInstance.app)
      .post('/graphql')
      .send({
        query: `
          mutation CreateRelease($input: CreateReleaseInput!) {
            createRelease(input: $input) {
              id
              name
              releaseDate
              status
              additionalInfo
              completedSteps
              totalSteps
              completedCount
              progressPercentage
            }
          }
        `,
        variables: {
          input: {
            name: 'Version 1.5.0',
            releaseDate: '2026-11-20T10:00:00.000Z',
            additionalInfo: 'GraphQL integration release',
          },
        },
      });

    expect(createRes.status).toBe(200);
    expect(createRes.body.errors).toBeUndefined();
    const created = createRes.body.data.createRelease;
    expect(created.name).toBe('Version 1.5.0');
    expect(created.status).toBe('planned');
    expect(created.completedCount).toBe(0);
    expect(created.totalSteps).toBe(7);

    // 3. Releases query
    const listRes = await request(appInstance.app)
      .post('/graphql')
      .send({
        query: `
          query Releases($limit: Int, $offset: Int) {
            releases(limit: $limit, offset: $offset) {
              id
              name
              status
            }
          }
        `,
        variables: { limit: 10, offset: 0 },
      });

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.releases).toHaveLength(1);
    expect(listRes.body.data.releases[0].id).toBe(created.id);

    // 5. Update release mutation
    const updateRes = await request(appInstance.app)
      .post('/graphql')
      .send({
        query: `
          mutation UpdateRelease($id: ID!, $input: UpdateReleaseInput!) {
            updateRelease(id: $id, input: $input) {
              id
              name
              additionalInfo
              status
            }
          }
        `,
        variables: {
          id: created.id,
          input: {
            name: 'Version 1.5.1',
            additionalInfo: 'Updated via GraphQL',
          },
        },
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.errors).toBeUndefined();
    expect(updateRes.body.data.updateRelease.name).toBe('Version 1.5.1');
    expect(updateRes.body.data.updateRelease.additionalInfo).toBe(
      'Updated via GraphQL'
    );

    // 6. Toggle step mutation
    const toggleRes = await request(appInstance.app)
      .post('/graphql')
      .send({
        query: `
          mutation ToggleStep($releaseId: ID!, $stepId: String!, $completed: Boolean!) {
            toggleReleaseStep(releaseId: $releaseId, stepId: $stepId, completed: $completed) {
              id
              status
              completedSteps
              completedCount
              progressPercentage
            }
          }
        `,
        variables: {
          releaseId: created.id,
          stepId: 'tests',
          completed: true,
        },
      });

    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.errors).toBeUndefined();
    expect(toggleRes.body.data.toggleReleaseStep.status).toBe('ongoing');
    expect(toggleRes.body.data.toggleReleaseStep.completedSteps).toEqual([
      'tests',
    ]);
    expect(toggleRes.body.data.toggleReleaseStep.completedCount).toBe(1);

    // 7. Delete release mutation
    const deleteRes = await request(appInstance.app)
      .post('/graphql')
      .send({
        query: `
          mutation DeleteRelease($id: ID!) {
            deleteRelease(id: $id) {
              success
              id
              message
            }
          }
        `,
        variables: { id: created.id },
      });

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.errors).toBeUndefined();
    expect(deleteRes.body.data.deleteRelease.success).toBe(true);

    // Verify NOT_FOUND after deletion
    const fetchDeletedRes = await request(appInstance.app)
      .post('/graphql')
      .send({
        query: `
          query GetRelease($id: ID!) {
            release(id: $id) {
              id
            }
          }
        `,
        variables: { id: created.id },
      });

    expect(fetchDeletedRes.body.errors).toBeDefined();
    expect(fetchDeletedRes.body.errors[0].extensions.code).toBe('NOT_FOUND');
  });
});
