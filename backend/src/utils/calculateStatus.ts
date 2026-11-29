import {
  TOTAL_CHECKLIST_STEPS,
  VALID_CHECKLIST_STEP_IDS,
} from '../constants/checklistSteps.js';
import { ReleaseStatus } from '../types/release.types.js';

/**
 * Derives release status strictly from valid, unique completed checklist steps.
 * - 0 completed steps -> "planned"
 * - 1..6 completed steps -> "ongoing"
 * - 7 completed steps -> "done"
 */
export function calculateReleaseStatus(
  completedSteps: readonly string[]
): ReleaseStatus {
  const uniqueValidSteps = new Set<string>();
  for (const stepId of completedSteps) {
    if (VALID_CHECKLIST_STEP_IDS.has(stepId)) {
      uniqueValidSteps.add(stepId);
    }
  }

  const count = uniqueValidSteps.size;
  if (count === 0) {
    return 'planned';
  }
  if (count >= TOTAL_CHECKLIST_STEPS) {
    return 'done';
  }
  return 'ongoing';
}

export function calculateProgressPercentage(completedCount: number): number {
  if (TOTAL_CHECKLIST_STEPS <= 0) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(completedCount, TOTAL_CHECKLIST_STEPS));
  return Math.round((clamped / TOTAL_CHECKLIST_STEPS) * 100);
}
