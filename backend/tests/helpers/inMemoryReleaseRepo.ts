import { randomUUID } from 'node:crypto';
import { ReleaseRepository } from '../../src/services/release.service.js';
import { ReleaseRecord } from '../../src/types/release.types.js';

/**
 * Isolated in-memory Prisma-compatible repository for automated testing.
 * Mirrors Prisma sorting, UUID generation, and atomic version checks for OCC.
 */
export function createInMemoryReleaseRepo(
  initialRecords: ReleaseRecord[] = []
): ReleaseRepository {
  const store = new Map<string, ReleaseRecord>(
    initialRecords.map((record) => [
      record.id,
      { ...record, completedSteps: [...record.completedSteps] },
    ])
  );

  return {
    release: {
      async findMany({ orderBy, take = 20, skip = 0 }) {
        const items = Array.from(store.values()).map((item) => ({
          ...item,
          completedSteps: [...item.completedSteps],
        }));

        if (orderBy && orderBy.length > 0) {
          items.sort((a, b) => {
            for (const clause of orderBy) {
              const [field, direction] = Object.entries(clause)[0] ?? [];
              if (!field) continue;
              const factor = direction === 'asc' ? 1 : -1;
              const av = a[field as keyof ReleaseRecord];
              const bv = b[field as keyof ReleaseRecord];
              if (av instanceof Date && bv instanceof Date) {
                const diff = av.getTime() - bv.getTime();
                if (diff !== 0) return diff * factor;
              } else if (typeof av === 'string' && typeof bv === 'string') {
                const diff = av.localeCompare(bv);
                if (diff !== 0) return diff * factor;
              }
            }
            return 0;
          });
        }

        return items.slice(skip, skip + take);
      },

      async findUnique({ where: { id } }) {
        const found = store.get(id);
        return found
          ? { ...found, completedSteps: [...found.completedSteps] }
          : null;
      },

      async create({ data }) {
        const now = new Date();
        const created: ReleaseRecord = {
          id: randomUUID(),
          name: data.name,
          releaseDate: data.releaseDate,
          additionalInfo: data.additionalInfo,
          completedSteps: [...data.completedSteps],
          version: data.version ?? 1,
          createdAt: now,
          updatedAt: now,
        };
        store.set(created.id, created);
        return { ...created, completedSteps: [...created.completedSteps] };
      },

      async update({ where: { id }, data }) {
        const existing = store.get(id);
        if (!existing) {
          throw new Error('Record not found');
        }
        const updated: ReleaseRecord = {
          ...existing,
          name: data.name ?? existing.name,
          releaseDate: data.releaseDate ?? existing.releaseDate,
          additionalInfo:
            data.additionalInfo !== undefined
              ? data.additionalInfo
              : existing.additionalInfo,
          version: existing.version + (data.version?.increment ?? 0),
          updatedAt: new Date(),
        };
        store.set(id, updated);
        return { ...updated, completedSteps: [...updated.completedSteps] };
      },

      async updateMany({ where: { id, version }, data }) {
        const existing = store.get(id);
        if (!existing || existing.version !== version) {
          return { count: 0 };
        }
        const updated: ReleaseRecord = {
          ...existing,
          completedSteps: [...data.completedSteps],
          version: existing.version + (data.version?.increment ?? 1),
          updatedAt: new Date(),
        };
        store.set(id, updated);
        return { count: 1 };
      },

      async delete({ where: { id } }) {
        const existing = store.get(id);
        if (!existing) {
          throw new Error('Record not found');
        }
        store.delete(id);
        return { ...existing, completedSteps: [...existing.completedSteps] };
      },
    },
  };
}
