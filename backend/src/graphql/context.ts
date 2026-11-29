import { prisma } from '../config/database.js';
import { ReleaseRepository } from '../services/release.service.js';

export interface GraphQLContext {
  db: ReleaseRepository;
}

export function createContext(db: ReleaseRepository = prisma): GraphQLContext {
  return { db };
}
