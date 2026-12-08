import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAuditStandards,
  calculateAverage,
  calculateBenchmarkDelta,
  calculateBiodiversityTotals,
  calculateElectricityRatePerSqm,
  calculateGreenAreaPercent,
  calculateMonitoringAchievement,
  calculatePercentChange,
  calculatePerStudent,
  calculateSchoolOverallProgress,
  calculateStepCompletion,
  calculateTotalWasteKg,
  calculateWasteComposition,
} from './calculations';
import type {
  AuditMonthlyRecord,
  BiodiversityRecord,
  MonitoringRecord,
  SchoolTerritory,
  StepRequirement,
  StepSubmission,
} from '../types/domain';

test('calculateStepCompletion computes percentage strictly from approved required items and handles zero items', () => {
  const reqs: StepRequirement[] = [
    {
      id: 'r1',
      stepNumber: 1,
      academicYearId: 'y1',
      title: 'Req 1',
      description: '',
      isRequired: true,
      deadline: '2026-10-01',
    },
    {
      id: 'r2',
      stepNumber: 1,
      academicYearId: 'y1',
      title: 'Req 2',
      description: '',
      isRequired: true,
      deadline: '2026-10-01',
    },
    {
      id: 'r3',
      stepNumber: 1,
      academicYearId: 'y1',
      title: 'Optional',
      description: '',
      isRequired: false,
      deadline: '2026-10-01',
    },
  ];
  const sub: StepSubmission = {
    id: 's1',
    schoolId: 'sch1',
    academicYearId: 'y1',
    stepNumber: 1,
    status: 'jarayonda',
    completedRequirementIds: ['r1', 'r2', 'r3'],
    approvedRequirementIds: ['r1', 'r3'],
    notes: '',
    attachments: [],
    comments: [],
    submittedAt: null,
    reviewedAt: null,
    reviewerName: null,
    updatedAt: '2026-10-01T00:00:00Z',
  };

  assert.equal(calculateStepCompletion(sub, reqs, 1, 'y1'), 50);
  assert.equal(calculateStepCompletion(undefined, reqs, 1, 'y1'), 0);
  assert.equal(calculateStepCompletion(sub, reqs, 2, 'y1'), 0);
});

test('calculateSchoolOverallProgress averages all 7 steps', () => {
  const reqs: StepRequirement[] = [1, 2, 3, 4, 5, 6, 7].map((step) => ({
    id: `req-${step}`,
    stepNumber: step,
    academicYearId: 'y1',
    title: `Step ${step}`,
    description: '',
    isRequired: true,
    deadline: '2026-12-01',
  }));
  const subs: StepSubmission[] = [1, 2, 3].map((step) => ({
    id: `sub-${step}`,
    schoolId: 'sch1',
    academicYearId: 'y1',
    stepNumber: step,
    status: 'tasdiqlangan',
    completedRequirementIds: [`req-${step}`],
    approvedRequirementIds: [`req-${step}`],
    notes: '',
    attachments: [],
    comments: [],
    submittedAt: null,
    reviewedAt: null,
    reviewerName: null,
    updatedAt: '2026-10-01T00:00:00Z',
  }));
  const res = calculateSchoolOverallProgress('sch1', 'y1', subs, reqs);
  assert.equal(res.overallPercent, Math.round(300 / 7));
  assert.equal(res.stepPercents[1], 100);
  assert.equal(res.stepPercents[7], 0);
});

test('Navoiy shahar 16-maktab green area and waste math handle missing data without treating null as zero', () => {
  const territory: SchoolTerritory = {
    schoolId: 'navoiy-16',
    academicYearId: 'y1',
    totalAreaSqm: 20438,
    greenAreaSqm: 5004,
    buildingAreaSqm: 6200,
    otherAreaSqm: 9234,
    satelliteImageUrl: '',
  };
  assert.equal(calculateGreenAreaPercent(territory), 24.48);
  assert.equal(
    calculateGreenAreaPercent({ ...territory, totalAreaSqm: 0 }),
    null
  );

  const sept: AuditMonthlyRecord = {
    id: 'a-sep',
    schoolId: 'navoiy-16',
    academicYearId: 'y1',
    monthIndex: 9,
    monthLabel: 'Sentabr',
    waterLiters: 665000,
    waterBenchmarkLiters: 645000,
    electricityKwh: 22000,
    electricityBenchmarkKwh: 39000,
    paperKg: 14,
    plasticKg: 27,
    organicKg: 33,
    glassKg: null,
    metalKg: null,
    otherWasteKg: null,
    peHoursPerGrade: 2,
    sportsActivitiesCount: 4,
    studentParticipationCount: 410,
    customLifestyleNote: '',
    submittedAt: '2026-09-30',
    isApproved: true,
  };
  assert.equal(calculateTotalWasteKg(sept), 74);

  const emptyWaste: AuditMonthlyRecord = {
    ...sept,
    paperKg: null,
    plasticKg: null,
    organicKg: null,
  };
  assert.equal(calculateTotalWasteKg(emptyWaste), null);
  assert.equal(calculateAverage([10, null, 20]), 15);
  assert.equal(calculateAverage([null, undefined]), null);

  const comp = calculateWasteComposition([sept]);
  assert.equal(comp.totalKg, 74);
  assert.equal(comp.items.length, 3);
});

test('Benchmark, percent change, per-student, and monitoring targets prevent division by zero', () => {
  assert.deepEqual(calculateBenchmarkDelta(665000, 645000), {
    diff: 20000,
    percentDiff: 3.1,
  });
  assert.equal(calculateBenchmarkDelta(443000, null), null);
  assert.equal(calculatePercentChange(486000, 443000), 9.7);
  assert.equal(calculatePercentChange(486000, 0), null);
  assert.equal(calculatePerStudent(486000, 1200), 405);
  assert.equal(calculatePerStudent(486000, 0), null);

  const reduction: MonitoringRecord = {
    id: 'm1',
    schoolId: 'navoiy-16',
    academicYearId: 'y1',
    actionPlanId: null,
    indicatorName: 'Suv iste’moli',
    unit: 'litr',
    direction: 'kamaytirish',
    baselineValue: 665000,
    targetValue: 500000,
    currentValue: 486000,
    beforePhotoUrl: '',
    afterPhotoUrl: '',
    evaluationNote: '',
    recordedAt: '2026-11-30',
    isApproved: true,
  };
  assert.equal(calculateMonitoringAchievement(reduction), 100);

  const increase: MonitoringRecord = {
    ...reduction,
    direction: 'oshirish',
    baselineValue: 100,
    targetValue: 200,
    currentValue: 150,
  };
  assert.equal(calculateMonitoringAchievement(increase), 50);
});

test('calculateAuditStandards computes official student-derived norms for day and boarding schools', () => {
  assert.equal(calculateElectricityRatePerSqm('orta', false), 0.1);
  assert.equal(calculateElectricityRatePerSqm('orta', true), 1.2);
  assert.equal(calculateElectricityRatePerSqm('texnik_taminlangan', false), 2.1);
  assert.equal(calculateElectricityRatePerSqm('texnik_taminlangan', true), 3.6);

  // Day school, technically equipped, 1 shift, 1240 students, 6200 sqm building
  const dayStd = calculateAuditStandards(
    {
      studentCount: 1240,
      hasDormitory: false,
      techLevel: 'texnik_taminlangan',
      shiftsCount: 1,
    },
    { buildingAreaSqm: 6200 }
  );
  assert.equal(dayStd.daysPerMonth, 26);
  assert.equal(dayStd.waterPerPersonDailyLiters, 11);
  assert.equal(dayStd.dailyWaterNormLiters, 13640);
  assert.equal(dayStd.monthlyWaterNormLiters, 354640);
  assert.equal(dayStd.wastePerPersonDailyKg, 0.2);
  assert.equal(dayStd.dailyWasteNormKg, 248);
  assert.equal(dayStd.monthlyWasteNormKg, 6448);
  assert.equal(dayStd.electricityRatePerSqm, 2.1);
  assert.equal(dayStd.monthlyElectricityNormKwh, 13020);
  assert.equal(dayStd.requiredTreesCount, 1240);
  assert.equal(dayStd.weeklyPeHoursPerStudent, 6);
  assert.equal(dayStd.weeklySchoolPeTotalHours, 7440);

  // Boarding school, average equipment, 2 shifts, 500 students, 4000 sqm building
  const boardingStd = calculateAuditStandards(
    {
      studentCount: 500,
      hasDormitory: true,
      techLevel: 'orta',
      shiftsCount: 2,
    },
    { buildingAreaSqm: 4000 }
  );
  assert.equal(boardingStd.daysPerMonth, 30);
  assert.equal(boardingStd.waterPerPersonDailyLiters, 60);
  assert.equal(boardingStd.monthlyWaterNormLiters, 900000);
  assert.equal(boardingStd.wastePerPersonDailyKg, 0.7);
  assert.equal(boardingStd.monthlyWasteNormKg, 10500);
  assert.equal(boardingStd.electricityRatePerSqm, 1.2);
  assert.equal(boardingStd.monthlyElectricityNormKwh, 9600);
  assert.equal(boardingStd.requiredTreesCount, 500);

  // Missing student count & building area returns null cleanly without 0-fallback
  const emptyStd = calculateAuditStandards({ studentCount: null }, null);
  assert.equal(emptyStd.monthlyWaterNormLiters, null);
  assert.equal(emptyStd.monthlyWasteNormKg, null);
  assert.equal(emptyStd.monthlyElectricityNormKwh, null);
  assert.equal(emptyStd.requiredTreesCount, null);
  assert.equal(emptyStd.weeklyPeHoursPerStudent, 6);
});

test('calculateBiodiversityTotals separates Daraxtlar from other plant categories', () => {
  const bio: BiodiversityRecord[] = [
    {
      id: 'b1',
      schoolId: 's1',
      academicYearId: 'y1',
      category: 'Daraxtlar',
      speciesName: 'Qarag‘ay',
      quantity: 300,
      inventoryDate: '2026-10-01',
      photoUrl: '',
      notes: '',
      isApproved: true,
    },
    {
      id: 'b2',
      schoolId: 's1',
      academicYearId: 'y1',
      category: 'Ko‘chatlar',
      speciesName: 'Yorongul',
      quantity: 3000,
      inventoryDate: '2026-10-01',
      photoUrl: '',
      notes: '',
      isApproved: true,
    },
  ];
  const totals = calculateBiodiversityTotals(bio);
  assert.equal(totals.totalPlants, 3300);
  assert.equal(totals.treeCount, 300);
});
