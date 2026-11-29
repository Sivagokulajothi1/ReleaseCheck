import { GraphQLScalarType, Kind } from 'graphql';
import { CHECKLIST_STEPS } from '../constants/checklistSteps.js';
import * as releaseService from '../services/release.service.js';
import {
  CreateReleaseInput,
  UpdateReleaseInput,
} from '../types/release.types.js';
import { badUserInput, toGraphQLError } from '../utils/errors.js';
import { GraphQLContext } from './context.js';

function parseDateValue(raw: unknown): Date {
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw badUserInput('Invalid DateTime value.');
    }
    return raw;
  }

  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  throw badUserInput('DateTime must be a valid ISO-8601 date string.');
}

const DateTimeScalar = new GraphQLScalarType({
  name: 'DateTime',
  description: 'ISO-8601 compliant DateTime scalar',
  serialize(value: unknown): string {
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (typeof value === 'string') {
      const parsed = new Date(value);
      if (!Number.isNaN(parsed.getTime())) {
        return parsed.toISOString();
      }
    }
    throw badUserInput('Invalid DateTime value encountered during serialization.');
  },
  parseValue(value: unknown): Date {
    return parseDateValue(value);
  },
  parseLiteral(ast): Date {
    if (ast.kind === Kind.STRING) {
      return parseDateValue(ast.value);
    }
    throw badUserInput('DateTime literal must be an ISO-8601 string.');
  },
});

async function runResolver<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    throw toGraphQLError(error);
  }
}

export const resolvers = {
  DateTime: DateTimeScalar,

  Query: {
    health: (): string => 'ReleaseCheck API is running',

    // Static checklist definitions cached in memory
    checklistSteps: () => CHECKLIST_STEPS,

    releases: async (
      _parent: unknown,
      args: { limit?: number; offset?: number },
      context: GraphQLContext
    ) =>
      runResolver(() =>
        releaseService.getAllReleases(
          { limit: args.limit, offset: args.offset },
          context.db
        )
      ),

    release: async (
      _parent: unknown,
      args: { id: string },
      context: GraphQLContext
    ) => runResolver(() => releaseService.getReleaseById(args.id, context.db)),
  },

  Mutation: {
    createRelease: async (
      _parent: unknown,
      args: { input: CreateReleaseInput },
      context: GraphQLContext
    ) =>
      runResolver(() => releaseService.createRelease(args.input, context.db)),

    updateRelease: async (
      _parent: unknown,
      args: { id: string; input: UpdateReleaseInput },
      context: GraphQLContext
    ) =>
      runResolver(() =>
        releaseService.updateRelease(args.id, args.input, context.db)
      ),

    toggleReleaseStep: async (
      _parent: unknown,
      args: { releaseId: string; stepId: string; completed: boolean },
      context: GraphQLContext
    ) =>
      runResolver(() =>
        releaseService.toggleReleaseStep(
          {
            releaseId: args.releaseId,
            stepId: args.stepId,
            completed: args.completed,
          },
          context.db
        )
      ),

    deleteRelease: async (
      _parent: unknown,
      args: { id: string },
      context: GraphQLContext
    ) => runResolver(() => releaseService.deleteRelease(args.id, context.db)),
  },
};
