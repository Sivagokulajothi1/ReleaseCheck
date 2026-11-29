export type ReleaseStatus = 'planned' | 'ongoing' | 'done';

export interface ChecklistStep {
  id: string;
  label: string;
}

export interface Release {
  id: string;
  name: string;
  releaseDate: string;
  status: ReleaseStatus;
  additionalInfo?: string | null;
  completedSteps: string[];
  totalSteps: number;
  completedCount: number;
  progressPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateReleaseInput {
  name: string;
  releaseDate: string;
  additionalInfo?: string | null;
}

export interface UpdateReleaseInput {
  name?: string;
  releaseDate?: string;
  additionalInfo?: string | null;
}

export interface DeleteReleaseResult {
  success: boolean;
  id: string;
  message: string;
}
