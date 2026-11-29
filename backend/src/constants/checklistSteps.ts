import { ChecklistStep } from '../types/release.types.js';

export const CHECKLIST_STEPS: readonly ChecklistStep[] = Object.freeze([
  {
    id: 'github_prs',
    label: 'All relevant GitHub pull requests have been merged.',
  },
  {
    id: 'changelog',
    label: 'CHANGELOG.md files have been updated.',
  },
  {
    id: 'tests',
    label: 'All tests are passing.',
  },
  {
    id: 'github_release',
    label: 'Releases in GitHub created.',
  },
  {
    id: 'demo_deployment',
    label: 'Deployed in demo.',
  },
  {
    id: 'demo_testing',
    label: 'Tested thoroughly in demo.',
  },
  {
    id: 'production_deployment',
    label: 'Deployed in production.',
  },
]);

export const TOTAL_CHECKLIST_STEPS = CHECKLIST_STEPS.length;

export const VALID_CHECKLIST_STEP_IDS: ReadonlySet<string> = new Set(
  CHECKLIST_STEPS.map((step) => step.id)
);

const STEP_ORDER_MAP: ReadonlyMap<string, number> = new Map(
  CHECKLIST_STEPS.map((step, index) => [step.id, index])
);

/**
 * Validates, deduplicates, and sorts completed step IDs according to the canonical checklist order.
 */
export function normalizeCompletedSteps(stepIds: readonly string[]): string[] {
  const unique = new Set<string>();
  for (const id of stepIds) {
    if (VALID_CHECKLIST_STEP_IDS.has(id)) {
      unique.add(id);
    }
  }
  return Array.from(unique).sort(
    (a, b) => (STEP_ORDER_MAP.get(a) ?? 0) - (STEP_ORDER_MAP.get(b) ?? 0)
  );
}
