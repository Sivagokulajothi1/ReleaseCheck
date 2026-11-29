import { MockedProvider } from '@apollo/client/testing/react';
import { CombinedGraphQLErrors } from '@apollo/client';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import {
  CREATE_RELEASE,
  DELETE_RELEASE,
  GET_CHECKLIST_STEPS,
  GET_RELEASES,
  GET_RELEASE_BY_ID,
  TOGGLE_RELEASE_STEP,
  UPDATE_RELEASE,
} from './graphql/operations';
import { Release } from './types/release.types';

const BACKEND_STEPS = [
  { __typename: 'ChecklistStep' as const, id: 'github_prs', label: 'All relevant GitHub pull requests have been merged.' },
  { __typename: 'ChecklistStep' as const, id: 'changelog', label: 'CHANGELOG.md files have been updated.' },
  { __typename: 'ChecklistStep' as const, id: 'tests', label: 'All tests are passing.' },
  { __typename: 'ChecklistStep' as const, id: 'github_release', label: 'Releases in GitHub created.' },
  { __typename: 'ChecklistStep' as const, id: 'demo_deployment', label: 'Deployed in demo.' },
  { __typename: 'ChecklistStep' as const, id: 'demo_testing', label: 'Tested thoroughly in demo.' },
  { __typename: 'ChecklistStep' as const, id: 'production_deployment', label: 'Deployed in production.' },
];

function makeRelease(
  overrides: Partial<Release> = {}
): Release & { __typename: 'Release' } {
  return {
    __typename: 'Release',
    id: '550e8400-e29b-41d4-a716-446655440001',
    name: 'Version 1.1.0',
    releaseDate: '2026-10-10T00:00:00.000Z',
    status: 'ongoing',
    additionalInfo: 'Initial release notes',
    completedSteps: ['github_prs', 'changelog', 'tests'],
    totalSteps: 7,
    completedCount: 3,
    progressPercentage: 43,
    createdAt: '2026-09-01T10:00:00.000Z',
    updatedAt: '2026-09-02T10:00:00.000Z',
    ...overrides,
  };
}

describe('ReleaseCheck GraphQL Integration UI', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('displays loading state and then renders releases fetched from GraphQL', async () => {
    const release = makeRelease();
    const mocks = [
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [release] } },
      },
      {
        request: { query: GET_CHECKLIST_STEPS },
        result: { data: { checklistSteps: BACKEND_STEPS } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <App />
      </MockedProvider>
    );

    expect(screen.getByText('Loading releases...')).toBeInTheDocument();

    const row = (await screen.findByText('Version 1.1.0')).closest('tr');
    expect(row).not.toBeNull();
    expect(within(row!).getByText('Ongoing')).toBeInTheDocument();
    expect(within(row!).getByText('3 / 7 completed')).toBeInTheDocument();
  });

  it('shows API connection error instead of fake data when GraphQL query fails', async () => {
    const mocks = [
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        error: new Error('Failed to fetch'),
      },
      {
        request: { query: GET_CHECKLIST_STEPS },
        result: { data: { checklistSteps: BACKEND_STEPS } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <App />
      </MockedProvider>
    );

    expect(
      await screen.findByText('Could not load releases')
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/unable to reach the releasecheck backend api/i).length
    ).toBeGreaterThan(0);
    expect(screen.queryByText('Version 1.0.1')).not.toBeInTheDocument();
  });

  it('creates a new release via GraphQL mutation and updates the list', async () => {
    const user = userEvent.setup();
    const createdRelease = makeRelease({
      id: '550e8400-e29b-41d4-a716-446655440099',
      name: 'Version 1.2.0',
      releaseDate: '2026-11-15T10:30:00.000Z',
      status: 'planned',
      additionalInfo: 'Ready for production rollout',
      completedSteps: [],
      completedCount: 0,
      progressPercentage: 0,
    });

    const mocks = [
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [] } },
      },
      {
        request: { query: GET_CHECKLIST_STEPS },
        result: { data: { checklistSteps: BACKEND_STEPS } },
      },
      {
        request: {
          query: CREATE_RELEASE,
          variables: {
            input: {
              name: 'Version 1.2.0',
              releaseDate: new Date('2026-11-15T10:30').toISOString(),
              additionalInfo: 'Ready for production rollout',
            },
          },
        },
        result: { data: { createRelease: createdRelease } },
      },
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [createdRelease] } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <App />
      </MockedProvider>
    );

    expect(await screen.findByText('No releases yet')).toBeInTheDocument();

    await user.click(
      screen.getAllByRole('button', { name: /new release/i })[0]!
    );

    await user.type(
      screen.getByRole('textbox', { name: /release/i }),
      'Version 1.2.0'
    );
    await user.type(screen.getByLabelText(/^date/i), '2026-11-15T10:30');
    await user.type(
      screen.getByLabelText(/additional remarks/i),
      'Ready for production rollout'
    );

    await user.click(screen.getByRole('button', { name: /save/i }));

    const createdRow = (await screen.findByText('Version 1.2.0')).closest('tr');
    expect(createdRow).not.toBeNull();
    expect(within(createdRow!).getByText('Planned')).toBeInTheDocument();
    expect(
      screen.getByText('Created release "Version 1.2.0".')
    ).toBeInTheDocument();
  });

  it('toggles checklist step and updates release details via GraphQL', async () => {
    const user = userEvent.setup();
    const initialRelease = makeRelease({
      status: 'done',
      completedSteps: BACKEND_STEPS.map((s) => s.id),
      completedCount: 7,
      progressPercentage: 100,
    });
    const afterUncheck = makeRelease({
      status: 'ongoing',
      completedSteps: BACKEND_STEPS.slice(0, 6).map((s) => s.id),
      completedCount: 6,
      progressPercentage: 86,
    });
    const afterUpdate = makeRelease({
      ...afterUncheck,
      additionalInfo: 'Updated notes in DB',
    });

    const mocks = [
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [initialRelease] } },
      },
      {
        request: { query: GET_CHECKLIST_STEPS },
        result: { data: { checklistSteps: BACKEND_STEPS } },
      },
      {
        request: {
          query: GET_RELEASE_BY_ID,
          variables: { id: initialRelease.id },
        },
        result: { data: { release: initialRelease } },
      },
      {
        request: {
          query: TOGGLE_RELEASE_STEP,
          variables: {
            releaseId: initialRelease.id,
            stepId: 'production_deployment',
            completed: false,
          },
        },
        result: { data: { toggleReleaseStep: afterUncheck } },
      },
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [afterUncheck] } },
      },
      {
        request: {
          query: UPDATE_RELEASE,
          variables: {
            id: initialRelease.id,
            input: {
              name: initialRelease.name,
              releaseDate: new Date(initialRelease.releaseDate).toISOString(),
              additionalInfo: 'Updated notes in DB',
            },
          },
        },
        result: { data: { updateRelease: afterUpdate } },
      },
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [afterUpdate] } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <App />
      </MockedProvider>
    );

    await screen.findByText('Version 1.1.0');
    await user.click(
      screen.getByRole('button', { name: 'View Version 1.1.0' })
    );

    const prodCheckbox = await screen.findByLabelText('Deployed in production.');
    expect(prodCheckbox).toBeChecked();

    await user.click(prodCheckbox);

    await waitFor(() => {
      const statusBar = document.querySelector('.form-status-bar');
      expect(statusBar).not.toBeNull();
      expect(
        within(statusBar as HTMLElement).getByText('Ongoing')
      ).toBeInTheDocument();
      expect(
        within(statusBar as HTMLElement).getByText('6 / 7 completed')
      ).toBeInTheDocument();
    });

    const notesField = screen.getByLabelText(/additional remarks/i);
    await user.clear(notesField);
    await user.type(notesField, 'Updated notes in DB');
    await user.click(screen.getByRole('button', { name: /save/i }));

    expect(
      await screen.findByText('Saved changes to "Version 1.1.0".')
    ).toBeInTheDocument();
  });

  it('deletes a release only after confirmation via deleteRelease mutation', async () => {
    const user = userEvent.setup();
    const release = makeRelease();

    const mocks = [
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [release] } },
      },
      {
        request: { query: GET_CHECKLIST_STEPS },
        result: { data: { checklistSteps: BACKEND_STEPS } },
      },
      {
        request: {
          query: DELETE_RELEASE,
          variables: { id: release.id },
        },
        result: {
          data: {
            deleteRelease: {
              __typename: 'DeleteReleaseResult',
              success: true,
              id: release.id,
              message: 'Deleted',
            },
          },
        },
      },
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [] } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <App />
      </MockedProvider>
    );

    await screen.findByText('Version 1.1.0');
    await user.click(
      screen.getByRole('button', { name: 'Delete Version 1.1.0' })
    );

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(screen.getByText('Version 1.1.0')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Delete Version 1.1.0' })
    );
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /delete release/i,
      })
    );

    expect(
      await screen.findByText('Deleted release "Version 1.1.0".')
    ).toBeInTheDocument();
    expect(screen.getByText('No releases yet')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Create your first release to start tracking your deployment checklist.'
      )
    ).toBeInTheDocument();
  });

  it('displays specific GraphQL error without misclassifying it as a network connection error', async () => {
    const mocks = [
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: {
          errors: [
            {
              message: 'Pagination limit must be at most 100.',
              extensions: { code: 'BAD_USER_INPUT' },
            },
          ],
        },
      },
      {
        request: { query: GET_CHECKLIST_STEPS },
        result: { data: { checklistSteps: BACKEND_STEPS } },
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <App />
      </MockedProvider>
    );

    expect(
      await screen.findByText('Could not load releases')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Pagination limit must be at most 100.')
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/unable to reach the releasecheck backend api/i)
    ).not.toBeInTheDocument();
  });

  it('preserves previous checkbox state and shows error when toggleReleaseStep fails', async () => {
    const user = userEvent.setup();
    const initialRelease = makeRelease({
      status: 'planned',
      completedSteps: [],
      completedCount: 0,
      progressPercentage: 0,
    });

    const mocks = [
      {
        request: { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
        result: { data: { releases: [initialRelease] } },
      },
      {
        request: { query: GET_CHECKLIST_STEPS },
        result: { data: { checklistSteps: BACKEND_STEPS } },
      },
      {
        request: {
          query: GET_RELEASE_BY_ID,
          variables: { id: initialRelease.id },
        },
        result: { data: { release: initialRelease } },
      },
      {
        request: {
          query: TOGGLE_RELEASE_STEP,
          variables: {
            releaseId: initialRelease.id,
            stepId: 'github_prs',
            completed: true,
          },
        },
        error: new CombinedGraphQLErrors({
          errors: [
            {
              message: 'Failed to update checklist step in database.',
              extensions: { code: 'DATABASE_ERROR' },
            },
          ],
        }),
      },
    ];

    render(
      <MockedProvider mocks={mocks}>
        <App />
      </MockedProvider>
    );

    await screen.findByText('Version 1.1.0');
    await user.click(
      screen.getByRole('button', { name: 'View Version 1.1.0' })
    );

    const prsCheckbox = await screen.findByLabelText(
      'All relevant GitHub pull requests have been merged.'
    );
    expect(prsCheckbox).not.toBeChecked();

    await user.click(prsCheckbox);

    expect(
      await screen.findByText(
        'The database is currently unavailable. Please try again in a moment.'
      )
    ).toBeInTheDocument();
    expect(prsCheckbox).not.toBeChecked();
  });
});
