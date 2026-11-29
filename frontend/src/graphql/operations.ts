import { gql, TypedDocumentNode } from '@apollo/client';
import {
  ChecklistStep,
  CreateReleaseInput,
  DeleteReleaseResult,
  Release,
  UpdateReleaseInput,
} from '../types/release.types';

export const RELEASE_FIELDS = gql`
  fragment ReleaseFields on Release {
    id
    name
    releaseDate
    status
    additionalInfo
    completedSteps
    totalSteps
    completedCount
    progressPercentage
    createdAt
    updatedAt
  }
`;

export const GET_HEALTH: TypedDocumentNode<{ health: string }> = gql`
  query GetHealth {
    health
  }
`;

export const GET_CHECKLIST_STEPS: TypedDocumentNode<{
  checklistSteps: ChecklistStep[];
}> = gql`
  query GetChecklistSteps {
    checklistSteps {
      id
      label
    }
  }
`;

export const GET_RELEASES: TypedDocumentNode<
  { releases: Release[] },
  { limit?: number; offset?: number }
> = gql`
  ${RELEASE_FIELDS}
  query GetReleases($limit: Int, $offset: Int) {
    releases(limit: $limit, offset: $offset) {
      ...ReleaseFields
    }
  }
`;

export const GET_RELEASE_BY_ID: TypedDocumentNode<
  { release: Release },
  { id: string }
> = gql`
  ${RELEASE_FIELDS}
  query GetReleaseById($id: ID!) {
    release(id: $id) {
      ...ReleaseFields
    }
  }
`;

export const CREATE_RELEASE: TypedDocumentNode<
  { createRelease: Release },
  { input: CreateReleaseInput }
> = gql`
  ${RELEASE_FIELDS}
  mutation CreateRelease($input: CreateReleaseInput!) {
    createRelease(input: $input) {
      ...ReleaseFields
    }
  }
`;

export const UPDATE_RELEASE: TypedDocumentNode<
  { updateRelease: Release },
  { id: string; input: UpdateReleaseInput }
> = gql`
  ${RELEASE_FIELDS}
  mutation UpdateRelease($id: ID!, $input: UpdateReleaseInput!) {
    updateRelease(id: $id, input: $input) {
      ...ReleaseFields
    }
  }
`;

export const TOGGLE_RELEASE_STEP: TypedDocumentNode<
  { toggleReleaseStep: Release },
  { releaseId: string; stepId: string; completed: boolean }
> = gql`
  ${RELEASE_FIELDS}
  mutation ToggleReleaseStep(
    $releaseId: ID!
    $stepId: String!
    $completed: Boolean!
  ) {
    toggleReleaseStep(
      releaseId: $releaseId
      stepId: $stepId
      completed: $completed
    ) {
      ...ReleaseFields
    }
  }
`;

export const DELETE_RELEASE: TypedDocumentNode<
  { deleteRelease: DeleteReleaseResult },
  { id: string }
> = gql`
  mutation DeleteRelease($id: ID!) {
    deleteRelease(id: $id) {
      success
      id
      message
    }
  }
`;
