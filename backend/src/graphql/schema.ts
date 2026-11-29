export const typeDefs = `#graphql
  scalar DateTime

  enum ReleaseStatus {
    planned
    ongoing
    done
  }

  type ChecklistStep {
    id: ID!
    label: String!
  }

  type Release {
    id: ID!
    name: String!
    releaseDate: DateTime!
    status: ReleaseStatus!
    additionalInfo: String
    completedSteps: [String!]!
    totalSteps: Int!
    completedCount: Int!
    progressPercentage: Int!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type DeleteReleaseResult {
    success: Boolean!
    id: ID!
    message: String!
  }

  input CreateReleaseInput {
    name: String!
    releaseDate: DateTime!
    additionalInfo: String
  }

  input UpdateReleaseInput {
    name: String
    releaseDate: DateTime
    additionalInfo: String
  }

  type Query {
    releases(limit: Int = 20, offset: Int = 0): [Release!]!
    release(id: ID!): Release!
    checklistSteps: [ChecklistStep!]!
    health: String!
  }

  type Mutation {
    createRelease(input: CreateReleaseInput!): Release!
    updateRelease(id: ID!, input: UpdateReleaseInput!): Release!
    toggleReleaseStep(
      releaseId: ID!
      stepId: String!
      completed: Boolean!
    ): Release!
    deleteRelease(id: ID!): DeleteReleaseResult!
  }
`;
