import { describe, expect, it } from 'vitest';
import { CHECKLIST_STEPS } from '../src/constants/checklistSteps.js';
import { calculateReleaseStatus } from '../src/utils/calculateStatus.js';

const allStepIds = CHECKLIST_STEPS.map((step) => step.id);

describe('calculateReleaseStatus', () => {
  it('1. returns "planned" when zero checklist steps are completed', () => {
    expect(calculateReleaseStatus([])).toBe('planned');
  });

  it('2. returns "ongoing" when one checklist step is completed', () => {
    expect(calculateReleaseStatus(allStepIds.slice(0, 1))).toBe('ongoing');
  });

  it('3. returns "ongoing" when six checklist steps are completed', () => {
    expect(calculateReleaseStatus(allStepIds.slice(0, 6))).toBe('ongoing');
  });

  it('4. returns "done" when all seven checklist steps are completed', () => {
    expect(calculateReleaseStatus(allStepIds)).toBe('done');
  });

  it('5. returns "ongoing" when removing one step from a completed release', () => {
    expect(calculateReleaseStatus(allStepIds)).toBe('done');
    const afterRemovingOne = allStepIds.slice(0, 6);
    expect(calculateReleaseStatus(afterRemovingOne)).toBe('ongoing');
  });

  it('deduplicates repeated step IDs and ignores unknown step IDs', () => {
    const duplicated = [
      allStepIds[0],
      allStepIds[0],
      allStepIds[0],
      'unknown_step',
    ];
    expect(calculateReleaseStatus(duplicated)).toBe('ongoing');
    expect(calculateReleaseStatus(['unknown_step'])).toBe('planned');
  });
});
