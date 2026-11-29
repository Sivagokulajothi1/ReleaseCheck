import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { CHECKLIST_STEPS } from '../src/constants/checklistSteps.js';
import * as releaseService from '../src/services/release.service.js';
import { AppError } from '../src/utils/errors.js';
import { createInMemoryReleaseRepo } from './helpers/inMemoryReleaseRepo.js';

describe('Release Service', () => {
  let repo: releaseService.ReleaseRepository;

  beforeEach(() => {
    repo = createInMemoryReleaseRepo();
  });

  it('1. creates a release successfully with planned status and empty checklist', async () => {
    const created = await releaseService.createRelease(
      {
        name: 'Version 1.0.0',
        releaseDate: '2026-10-01T12:00:00.000Z',
        additionalInfo: 'Initial release notes',
      },
      repo
    );

    expect(created.id).toBeDefined();
    expect(created.name).toBe('Version 1.0.0');
    expect(created.status).toBe('planned');
    expect(created.completedSteps).toEqual([]);
    expect(created.completedCount).toBe(0);
    expect(created.totalSteps).toBe(7);
    expect(created.progressPercentage).toBe(0);
    expect(created.additionalInfo).toBe('Initial release notes');
  });

  it('2. rejects an empty release name', async () => {
    await expect(
      releaseService.createRelease(
        {
          name: '   ',
          releaseDate: '2026-10-01T12:00:00.000Z',
        },
        repo
      )
    ).rejects.toMatchObject({
      code: 'BAD_USER_INPUT',
    });
  });

  it('3. rejects an invalid release date', async () => {
    await expect(
      releaseService.createRelease(
        {
          name: 'Version 1.0.1',
          releaseDate: 'not-a-valid-date',
        },
        repo
      )
    ).rejects.toMatchObject({
      code: 'BAD_USER_INPUT',
    });
  });

  it('4. retrieves all releases with pagination', async () => {
    await releaseService.createRelease(
      { name: 'v1.0.0', releaseDate: '2026-09-01T00:00:00.000Z' },
      repo
    );
    await releaseService.createRelease(
      { name: 'v1.1.0', releaseDate: '2026-10-01T00:00:00.000Z' },
      repo
    );
    await releaseService.createRelease(
      { name: 'v1.2.0', releaseDate: '2026-11-01T00:00:00.000Z' },
      repo
    );

    const all = await releaseService.getAllReleases({}, repo);
    expect(all).toHaveLength(3);
    expect(all.map((r) => r.name)).toEqual(['v1.2.0', 'v1.1.0', 'v1.0.0']);

    const paged = await releaseService.getAllReleases(
      { limit: 1, offset: 1 },
      repo
    );
    expect(paged).toHaveLength(1);
    expect(paged[0]?.name).toBe('v1.1.0');
  });

  it('5. retrieves one release by ID', async () => {
    const created = await releaseService.createRelease(
      { name: 'v2.0.0', releaseDate: '2026-12-01T00:00:00.000Z' },
      repo
    );

    const found = await releaseService.getReleaseById(created.id, repo);
    expect(found.id).toBe(created.id);
    expect(found.name).toBe('v2.0.0');
  });

  it('6. returns NOT_FOUND when retrieving a non-existent release', async () => {
    const missingId = randomUUID();
    await expect(
      releaseService.getReleaseById(missingId, repo)
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('7. updates release information without modifying checklist steps', async () => {
    const created = await releaseService.createRelease(
      { name: 'v1.0.0', releaseDate: '2026-10-01T00:00:00.000Z' },
      repo
    );

    await releaseService.toggleReleaseStep(
      { releaseId: created.id, stepId: 'github_prs', completed: true },
      repo
    );

    const updated = await releaseService.updateRelease(
      created.id,
      {
        name: 'v1.0.0-rc1',
        additionalInfo: 'Updated release candidate notes',
      },
      repo
    );

    expect(updated.name).toBe('v1.0.0-rc1');
    expect(updated.additionalInfo).toBe('Updated release candidate notes');
    expect(updated.completedSteps).toEqual(['github_prs']);
    expect(updated.status).toBe('ongoing');
  });

  it('8. completes a checklist step and updates status and progress', async () => {
    const created = await releaseService.createRelease(
      { name: 'v1.0.0', releaseDate: '2026-10-01T00:00:00.000Z' },
      repo
    );

    const updated = await releaseService.toggleReleaseStep(
      { releaseId: created.id, stepId: 'github_prs', completed: true },
      repo
    );

    expect(updated.completedSteps).toEqual(['github_prs']);
    expect(updated.status).toBe('ongoing');
    expect(updated.completedCount).toBe(1);
    expect(updated.progressPercentage).toBe(14);
  });

  it('9. unchecks a checklist step and transitions done back to ongoing', async () => {
    const created = await releaseService.createRelease(
      { name: 'v1.0.0', releaseDate: '2026-10-01T00:00:00.000Z' },
      repo
    );

    for (const step of CHECKLIST_STEPS) {
      await releaseService.toggleReleaseStep(
        { releaseId: created.id, stepId: step.id, completed: true },
        repo
      );
    }

    const doneRelease = await releaseService.getReleaseById(created.id, repo);
    expect(doneRelease.status).toBe('done');
    expect(doneRelease.completedCount).toBe(7);
    expect(doneRelease.progressPercentage).toBe(100);

    const unchecked = await releaseService.toggleReleaseStep(
      {
        releaseId: created.id,
        stepId: 'production_deployment',
        completed: false,
      },
      repo
    );

    expect(unchecked.status).toBe('ongoing');
    expect(unchecked.completedCount).toBe(6);
    expect(unchecked.completedSteps).not.toContain('production_deployment');
  });

  it('10. rejects an invalid checklist step ID', async () => {
    const created = await releaseService.createRelease(
      { name: 'v1.0.0', releaseDate: '2026-10-01T00:00:00.000Z' },
      repo
    );

    await expect(
      releaseService.toggleReleaseStep(
        { releaseId: created.id, stepId: 'invalid_step', completed: true },
        repo
      )
    ).rejects.toBeInstanceOf(AppError);

    await expect(
      releaseService.toggleReleaseStep(
        { releaseId: created.id, stepId: 'invalid_step', completed: true },
        repo
      )
    ).rejects.toMatchObject({
      code: 'BAD_USER_INPUT',
    });
  });

  it('11 & 12. deletes a release and verifies it no longer exists', async () => {
    const created = await releaseService.createRelease(
      { name: 'v1.0.0', releaseDate: '2026-10-01T00:00:00.000Z' },
      repo
    );

    const result = await releaseService.deleteRelease(created.id, repo);
    expect(result.success).toBe(true);
    expect(result.id).toBe(created.id);

    await expect(
      releaseService.getReleaseById(created.id, repo)
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('safely retries optimistic concurrency conflicts when toggling different steps concurrently', async () => {
    const created = await releaseService.createRelease(
      { name: 'v3.0.0', releaseDate: '2026-10-01T00:00:00.000Z' },
      repo
    );

    await Promise.all([
      releaseService.toggleReleaseStep(
        { releaseId: created.id, stepId: 'github_prs', completed: true },
        repo
      ),
      releaseService.toggleReleaseStep(
        { releaseId: created.id, stepId: 'changelog', completed: true },
        repo
      ),
    ]);

    const finalState = await releaseService.getReleaseById(created.id, repo);
    expect(finalState.completedSteps).toEqual(['github_prs', 'changelog']);
    expect(finalState.status).toBe('ongoing');
  });
});
