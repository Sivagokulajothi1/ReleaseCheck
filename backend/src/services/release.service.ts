import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import {
  normalizeCompletedSteps,
  TOTAL_CHECKLIST_STEPS,
} from '../constants/checklistSteps.js';
import {
  CreateReleaseInput,
  DeleteReleaseResult,
  PaginationInput,
  ReleaseDTO,
  ReleaseRecord,
  ToggleReleaseStepInput,
  UpdateReleaseInput,
} from '../types/release.types.js';
import {
  calculateProgressPercentage,
  calculateReleaseStatus,
} from '../utils/calculateStatus.js';
import {
  AppError,
  badUserInput,
  conflict,
  databaseError,
  notFound,
} from '../utils/errors.js';
import {
  createReleaseSchema,
  paginationSchema,
  toggleReleaseStepSchema,
  updateReleaseSchema,
  uuidSchema,
  validateWithZod,
} from '../validators/release.validator.js';

export interface ReleaseDelegate {
  findMany(args: {
    orderBy?: Array<Record<string, 'asc' | 'desc'>>;
    take?: number;
    skip?: number;
  }): Promise<ReleaseRecord[]>;
  findUnique(args: { where: { id: string } }): Promise<ReleaseRecord | null>;
  create(args: {
    data: {
      name: string;
      releaseDate: Date;
      additionalInfo: string | null;
      completedSteps: string[];
      version?: number;
    };
  }): Promise<ReleaseRecord>;
  update(args: {
    where: { id: string };
    data: {
      name?: string;
      releaseDate?: Date;
      additionalInfo?: string | null;
      version?: { increment: number };
    };
  }): Promise<ReleaseRecord>;
  updateMany(args: {
    where: { id: string; version: number };
    data: {
      completedSteps: string[];
      version: { increment: number };
    };
  }): Promise<{ count: number }>;
  delete(args: { where: { id: string } }): Promise<ReleaseRecord>;
}

export interface ReleaseRepository {
  release: ReleaseDelegate;
}

const MAX_OCC_RETRIES = 5;

function toReleaseDTO(record: ReleaseRecord): ReleaseDTO {
  const completedSteps = normalizeCompletedSteps(record.completedSteps);
  const completedCount = completedSteps.length;

  return {
    id: record.id,
    name: record.name,
    releaseDate: record.releaseDate,
    status: calculateReleaseStatus(completedSteps),
    additionalInfo: record.additionalInfo,
    completedSteps,
    totalSteps: TOTAL_CHECKLIST_STEPS,
    completedCount,
    progressPercentage: calculateProgressPercentage(completedCount),
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function handleDatabaseError(error: unknown): never {
  if (error instanceof AppError) {
    throw error;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2025') {
      throw notFound('Release not found.');
    }
    if (error.code === 'P2002') {
      throw conflict('A conflicting release record already exists.');
    }
    if (error.code === 'P2000' || error.code === 'P2003') {
      throw badUserInput('Invalid release data provided.');
    }
    throw databaseError();
  }

  if (
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientUnknownRequestError
  ) {
    throw databaseError();
  }

  throw databaseError();
}

export async function createRelease(
  input: CreateReleaseInput,
  db: ReleaseRepository = prisma
): Promise<ReleaseDTO> {
  const validated = validateWithZod(createReleaseSchema, input);

  try {
    const created = await db.release.create({
      data: {
        name: validated.name,
        releaseDate: validated.releaseDate,
        additionalInfo: validated.additionalInfo ?? null,
        completedSteps: [],
        version: 1,
      },
    });

    return toReleaseDTO(created);
  } catch (error) {
    handleDatabaseError(error);
  }
}

export async function getAllReleases(
  pagination: PaginationInput = {},
  db: ReleaseRepository = prisma
): Promise<ReleaseDTO[]> {
  const { limit, offset } = validateWithZod(paginationSchema, {
    limit: pagination.limit ?? 20,
    offset: pagination.offset ?? 0,
  });

  try {
    const records = await db.release.findMany({
      orderBy: [{ releaseDate: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      skip: offset,
    });

    return records.map(toReleaseDTO);
  } catch (error) {
    handleDatabaseError(error);
  }
}

export async function getReleaseById(
  id: string,
  db: ReleaseRepository = prisma
): Promise<ReleaseDTO> {
  const validId = validateWithZod(uuidSchema, id);

  try {
    const record = await db.release.findUnique({
      where: { id: validId },
    });

    if (!record) {
      throw notFound(`Release with id "${validId}" was not found.`);
    }

    return toReleaseDTO(record);
  } catch (error) {
    handleDatabaseError(error);
  }
}

export async function updateRelease(
  id: string,
  input: UpdateReleaseInput,
  db: ReleaseRepository = prisma
): Promise<ReleaseDTO> {
  const validId = validateWithZod(uuidSchema, id);
  const validated = validateWithZod(updateReleaseSchema, input);

  try {
    const existing = await db.release.findUnique({
      where: { id: validId },
    });

    if (!existing) {
      throw notFound(`Release with id "${validId}" was not found.`);
    }

    const updated = await db.release.update({
      where: { id: validId },
      data: {
        ...(validated.name !== undefined ? { name: validated.name } : {}),
        ...(validated.releaseDate !== undefined
          ? { releaseDate: validated.releaseDate }
          : {}),
        ...(validated.additionalInfo !== undefined
          ? { additionalInfo: validated.additionalInfo }
          : {}),
        version: { increment: 1 },
      },
    });

    return toReleaseDTO(updated);
  } catch (error) {
    handleDatabaseError(error);
  }
}

export async function toggleReleaseStep(
  input: ToggleReleaseStepInput,
  db: ReleaseRepository = prisma
): Promise<ReleaseDTO> {
  const { releaseId, stepId, completed } = validateWithZod(
    toggleReleaseStepSchema,
    input
  );

  try {
    for (let attempt = 0; attempt < MAX_OCC_RETRIES; attempt += 1) {
      const existing = await db.release.findUnique({
        where: { id: releaseId },
      });

      if (!existing) {
        throw notFound(`Release with id "${releaseId}" was not found.`);
      }

      const currentSteps = normalizeCompletedSteps(existing.completedSteps);
      const alreadyCompleted = currentSteps.includes(stepId);

      // Avoid unnecessary database writes when desired state already matches
      if (completed === alreadyCompleted) {
        return toReleaseDTO(existing);
      }

      const nextSteps = completed
        ? normalizeCompletedSteps([...currentSteps, stepId])
        : normalizeCompletedSteps(currentSteps.filter((id) => id !== stepId));

      const result = await db.release.updateMany({
        where: {
          id: releaseId,
          version: existing.version,
        },
        data: {
          completedSteps: nextSteps,
          version: { increment: 1 },
        },
      });

      if (result.count === 1) {
        const updated = await db.release.findUnique({
          where: { id: releaseId },
        });

        if (!updated) {
          throw notFound(`Release with id "${releaseId}" was not found.`);
        }

        return toReleaseDTO(updated);
      }
    }

    throw conflict(
      'Release was updated concurrently by another request. Please retry.'
    );
  } catch (error) {
    handleDatabaseError(error);
  }
}

export async function deleteRelease(
  id: string,
  db: ReleaseRepository = prisma
): Promise<DeleteReleaseResult> {
  const validId = validateWithZod(uuidSchema, id);

  try {
    const existing = await db.release.findUnique({
      where: { id: validId },
    });

    if (!existing) {
      throw notFound(`Release with id "${validId}" was not found.`);
    }

    await db.release.delete({
      where: { id: validId },
    });

    return {
      success: true,
      id: validId,
      message: `Release "${existing.name}" deleted successfully.`,
    };
  } catch (error) {
    handleDatabaseError(error);
  }
}
