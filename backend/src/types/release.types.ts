export type ReleaseStatus = 'planned' | 'ongoing' | 'done';

export interface ChecklistStep {
  id: string;
  label: string;
}

export interface ReleaseRecord {
  id: string;
  name: string;
  releaseDate: Date;
  additionalInfo: string | null;
  completedSteps: string[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReleaseDTO {
  id: string;
  name: string;
  releaseDate: Date;
  status: ReleaseStatus;
  additionalInfo: string | null;
  completedSteps: string[];
  totalSteps: number;
  completedCount: number;
  progressPercentage: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateReleaseInput {
  name: string;
  releaseDate: Date | string;
  additionalInfo?: string | null;
}

export interface UpdateReleaseInput {
  name?: string;
  releaseDate?: Date | string;
  additionalInfo?: string | null;
}

export interface ToggleReleaseStepInput {
  releaseId: string;
  stepId: string;
  completed: boolean;
}

export interface PaginationInput {
  limit?: number;
  offset?: number;
}

export interface DeleteReleaseResult {
  success: boolean;
  id: string;
  message: string;
}
