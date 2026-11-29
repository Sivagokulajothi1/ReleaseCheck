import { useCallback, useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client/react';
import { AlertCircle, CheckCircle2, ListChecks, X } from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ReleaseFormSubmitPayload } from './components/ReleaseForm';
import {
  CREATE_RELEASE,
  DELETE_RELEASE,
  GET_CHECKLIST_STEPS,
  GET_RELEASES,
  GET_RELEASE_BY_ID,
  TOGGLE_RELEASE_STEP,
  UPDATE_RELEASE,
} from './graphql/operations';
import { formatApiError } from './lib/apolloClient';
import { ReleaseDetailsPage } from './pages/ReleaseDetailsPage';
import { ReleasesPage } from './pages/ReleasesPage';
import { Release } from './types/release.types';

type RouteState =
  | { screen: 'list' }
  | { screen: 'new' }
  | { screen: 'edit'; releaseId: string };

function parseRouteFromLocation(): RouteState {
  const path = window.location.pathname;
  if (path === '/releases/new') {
    return { screen: 'new' };
  }

  const editMatch = path.match(/^\/releases\/([^/]+)$/);
  if (editMatch) {
    return { screen: 'edit', releaseId: decodeURIComponent(editMatch[1]) };
  }

  return { screen: 'list' };
}

function routeToPath(route: RouteState): string {
  if (route.screen === 'new') {
    return '/releases/new';
  }
  if (route.screen === 'edit') {
    return `/releases/${encodeURIComponent(route.releaseId)}`;
  }
  return '/';
}

export function App() {
  const [route, setRoute] = useState<RouteState>(() => parseRouteFromLocation());
  const [releaseToDelete, setReleaseToDelete] = useState<Release | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [pendingStepId, setPendingStepId] = useState<string | null>(null);

  const {
    data: releasesData,
    loading: releasesLoading,
    error: releasesError,
    refetch: refetchReleases,
  } = useQuery(GET_RELEASES, {
    variables: { limit: 100, offset: 0 },
    notifyOnNetworkStatusChange: true,
  });

  const {
    data: stepsData,
    loading: stepsLoading,
    error: stepsError,
    refetch: refetchSteps,
  } = useQuery(GET_CHECKLIST_STEPS);

  const editReleaseId = route.screen === 'edit' ? route.releaseId : '';
  const {
    data: activeReleaseData,
    loading: activeReleaseLoading,
    error: activeReleaseError,
  } = useQuery(GET_RELEASE_BY_ID, {
    variables: { id: editReleaseId },
    skip: route.screen !== 'edit',
    fetchPolicy: 'cache-and-network',
  });

  const [createReleaseMutation, { loading: creating }] = useMutation(
    CREATE_RELEASE,
    {
      refetchQueries: [
        { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
      ],
      awaitRefetchQueries: true,
    }
  );

  const [updateReleaseMutation, { loading: updating }] = useMutation(
    UPDATE_RELEASE,
    {
      refetchQueries: [
        { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
      ],
      awaitRefetchQueries: true,
    }
  );

  const [toggleReleaseStepMutation] = useMutation(TOGGLE_RELEASE_STEP, {
    refetchQueries: [
      { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
    ],
  });

  const [deleteReleaseMutation, { loading: deleting }] = useMutation(
    DELETE_RELEASE,
    {
      refetchQueries: [
        { query: GET_RELEASES, variables: { limit: 100, offset: 0 } },
      ],
      awaitRefetchQueries: true,
    }
  );

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRouteFromLocation());
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timer = window.setTimeout(() => {
      setFeedback(null);
    }, 4000);

    return () => window.clearTimeout(timer);
  }, [feedback]);

  const navigate = useCallback((nextRoute: RouteState) => {
    const targetPath = routeToPath(nextRoute);
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setRoute(nextRoute);
  }, []);

  const handleCreateNew = useCallback(() => {
    setFeedback(null);
    setApiError(null);
    navigate({ screen: 'new' });
  }, [navigate]);

  const handleViewRelease = useCallback(
    (releaseId: string) => {
      setFeedback(null);
      setApiError(null);
      navigate({ screen: 'edit', releaseId });
    },
    [navigate]
  );

  const handleBackToList = useCallback(() => {
    setApiError(null);
    navigate({ screen: 'list' });
  }, [navigate]);

  const handleSaveRelease = useCallback(
    async (payload: ReleaseFormSubmitPayload) => {
      setApiError(null);

      try {
        if (route.screen === 'edit') {
          const result = await updateReleaseMutation({
            variables: {
              id: route.releaseId,
              input: {
                name: payload.name,
                releaseDate: payload.releaseDate,
                additionalInfo: payload.additionalInfo,
              },
            },
          });

          const updatedName = result.data?.updateRelease.name ?? payload.name;
          setFeedback(`Saved changes to "${updatedName}".`);
          navigate({ screen: 'list' });
          return;
        }

        const createResult = await createReleaseMutation({
          variables: {
            input: {
              name: payload.name,
              releaseDate: payload.releaseDate,
              additionalInfo: payload.additionalInfo,
            },
          },
        });

        const created = createResult.data?.createRelease;
        if (created && payload.initialCompletedSteps.length > 0) {
          for (const stepId of payload.initialCompletedSteps) {
            await toggleReleaseStepMutation({
              variables: {
                releaseId: created.id,
                stepId,
                completed: true,
              },
            });
          }
          await refetchReleases();
        }

        setFeedback(`Created release "${created?.name ?? payload.name}".`);
        navigate({ screen: 'list' });
      } catch (error) {
        setApiError(formatApiError(error));
      }
    },
    [
      createReleaseMutation,
      navigate,
      refetchReleases,
      route,
      toggleReleaseStepMutation,
      updateReleaseMutation,
    ]
  );

  const handleToggleStep = useCallback(
    async (stepId: string, completed: boolean) => {
      if (route.screen !== 'edit') {
        return;
      }

      setApiError(null);
      setPendingStepId(stepId);

      try {
        await toggleReleaseStepMutation({
          variables: {
            releaseId: route.releaseId,
            stepId,
            completed,
          },
        });
      } catch (error) {
        setApiError(formatApiError(error));
      } finally {
        setPendingStepId(null);
      }
    },
    [route, toggleReleaseStepMutation]
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!releaseToDelete) {
      return;
    }

    setApiError(null);
    const targetId = releaseToDelete.id;
    const deletedName = releaseToDelete.name;

    try {
      await deleteReleaseMutation({
        variables: { id: targetId },
      });

      setReleaseToDelete(null);
      setFeedback(`Deleted release "${deletedName}".`);

      if (route.screen === 'edit' && route.releaseId === targetId) {
        navigate({ screen: 'list' });
      }
    } catch (error) {
      setReleaseToDelete(null);
      setApiError(formatApiError(error));
    }
  }, [deleteReleaseMutation, navigate, releaseToDelete, route]);

  const releases = releasesData?.releases ?? [];
  const checklistSteps = stepsData?.checklistSteps ?? [];
  const listErrorMessage = releasesError
    ? formatApiError(releasesError)
    : null;
  const checklistErrorMessage = stepsError
    ? formatApiError(stepsError)
    : null;

  const activeRelease =
    route.screen === 'edit'
      ? (activeReleaseData?.release ??
        releases.find((item) => item.id === route.releaseId))
      : undefined;

  const detailLoadError = activeReleaseError
    ? formatApiError(activeReleaseError)
    : null;

  return (
    <div className="app-shell">
      <div className="app-container">
        <header className="app-header">
          <button
            type="button"
            className="app-brand"
            onClick={handleBackToList}
          >
            <span className="app-brand__icon" aria-hidden="true">
              <ListChecks size={19} strokeWidth={2.3} />
            </span>
            <span>ReleaseCheck</span>
          </button>
          <p className="app-tagline">Your all-in-one release checklist tool.</p>
        </header>

        {feedback && (
          <div className="feedback-banner" role="status" aria-live="polite">
            <span className="feedback-banner__content">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{feedback}</span>
            </span>
            <button
              type="button"
              className="feedback-banner__close"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        {apiError && (
          <div className="error-banner" role="alert">
            <span className="error-banner__content">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{apiError}</span>
            </span>
            <button
              type="button"
              className="error-banner__close"
              onClick={() => setApiError(null)}
              aria-label="Dismiss error"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        <main>
          {route.screen === 'list' ? (
            <ReleasesPage
              releases={releases}
              isLoading={releasesLoading}
              errorMessage={listErrorMessage}
              deletingReleaseId={deleting ? (releaseToDelete?.id ?? null) : null}
              onRetry={() => {
                void refetchReleases();
                if (stepsError) {
                  void refetchSteps();
                }
              }}
              onCreateNew={handleCreateNew}
              onViewRelease={handleViewRelease}
              onRequestDelete={setReleaseToDelete}
            />
          ) : (
            <ReleaseDetailsPage
              release={activeRelease}
              checklistSteps={checklistSteps}
              isEditMode={route.screen === 'edit'}
              isLoadingRelease={activeReleaseLoading}
              isChecklistLoading={stepsLoading}
              checklistErrorMessage={checklistErrorMessage}
              onRetryChecklist={() => {
                void refetchSteps();
              }}
              loadErrorMessage={detailLoadError}
              isSubmitting={creating || updating}
              isDeleting={deleting}
              pendingStepId={pendingStepId}
              onBack={handleBackToList}
              onSave={handleSaveRelease}
              onToggleStep={handleToggleStep}
              onRequestDelete={setReleaseToDelete}
            />
          )}
        </main>
      </div>

      <ConfirmDialog
        isOpen={releaseToDelete !== null}
        title="Delete release"
        message={
          releaseToDelete
            ? `Are you sure you want to delete "${releaseToDelete.name}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete release"
        cancelLabel="Cancel"
        isLoading={deleting}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        onCancel={() => setReleaseToDelete(null)}
      />
    </div>
  );
}

export default App;
