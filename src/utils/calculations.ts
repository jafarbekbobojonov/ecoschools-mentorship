import type {
  ActionPlan,
  AlertSettings,
  AuditMonthlyRecord,
  BiodiversityRecord,
  MonitoringRecord,
  NotificationItem,
  School,
  SchoolTerritory,
  StepRequirement,
  StepSubmission,
  TaskAssignment,
  TaskItem,
} from '../types/domain';
import { daysBetween } from './uzbek';

/**
 * Calculate completion percentage for a single Eco-Schools step
 * strictly from approved required checklist items.
 */
export function calculateStepCompletion(
  submission: StepSubmission | undefined,
  requirements: StepRequirement[],
  stepNumber: number,
  academicYearId: string
): number {
  const requiredForStep = requirements.filter(
    (r) =>
      r.stepNumber === stepNumber &&
      r.academicYearId === academicYearId &&
      r.isRequired
  );
  if (requiredForStep.length === 0) return 0;
  if (!submission) return 0;

  const approvedSet = new Set(submission.approvedRequirementIds || []);
  const approvedCount = requiredForStep.filter((r) => approvedSet.has(r.id)).length;
  return Math.round((approvedCount / requiredForStep.length) * 100);
}

/**
 * Overall school progress = average of the 7 step percentages.
 */
export function calculateSchoolOverallProgress(
  schoolId: string,
  academicYearId: string,
  submissions: StepSubmission[],
  requirements: StepRequirement[]
): { overallPercent: number; stepPercents: Record<number, number> } {
  const stepPercents: Record<number, number> = {};
  let sum = 0;
  for (let step = 1; step <= 7; step++) {
    const sub = submissions.find(
      (s) =>
        s.schoolId === schoolId &&
        s.academicYearId === academicYearId &&
        s.stepNumber === step
    );
    const pct = calculateStepCompletion(sub, requirements, step, academicYearId);
    stepPercents[step] = pct;
    sum += pct;
  }
  return {
    overallPercent: Math.round(sum / 7),
    stepPercents,
  };
}

/**
 * Sum non-null waste categories. Returns null if ALL categories are missing.
 * Never treats missing values as zero when computing existence.
 */
export function calculateTotalWasteKg(record: AuditMonthlyRecord): number | null {
  const values = [
    record.paperKg,
    record.plasticKg,
    record.organicKg,
    record.glassKg,
    record.metalKg,
    record.otherWasteKg,
  ];
  const present = values.filter((v): v is number => v !== null && v !== undefined && !Number.isNaN(v));
  if (present.length === 0) return null;
  return Number(present.reduce((acc, v) => acc + v, 0).toFixed(2));
}

export interface WasteBreakdownItem {
  key: string;
  label: string;
  kg: number;
  percent: number;
}

export function calculateWasteComposition(records: AuditMonthlyRecord[]): {
  totalKg: number | null;
  items: WasteBreakdownItem[];
} {
  if (records.length === 0) return { totalKg: null, items: [] };

  const categories: Array<{
    key: keyof Pick<
      AuditMonthlyRecord,
      'paperKg' | 'plasticKg' | 'organicKg' | 'glassKg' | 'metalKg' | 'otherWasteKg'
    >;
    label: string;
  }> = [
    { key: 'paperKg', label: 'Qog‘oz' },
    { key: 'plasticKg', label: 'Plastik' },
    { key: 'organicKg', label: 'Organik chiqindi' },
    { key: 'glassKg', label: 'Shisha' },
    { key: 'metalKg', label: 'Metall' },
    { key: 'otherWasteKg', label: 'Boshqa' },
  ];

  const sums: Array<{ key: string; label: string; kg: number }> = [];
  let hasAnyData = false;

  for (const cat of categories) {
    const valid = records
      .map((r) => r[cat.key])
      .filter((v): v is number => v !== null && v !== undefined && !Number.isNaN(v));
    if (valid.length > 0) {
      hasAnyData = true;
      const sum = Number(valid.reduce((a, b) => a + b, 0).toFixed(2));
      if (sum > 0) {
        sums.push({ key: cat.key, label: cat.label, kg: sum });
      }
    }
  }

  if (!hasAnyData) return { totalKg: null, items: [] };
  const totalKg = Number(sums.reduce((a, b) => a + b.kg, 0).toFixed(2));
  if (totalKg <= 0) return { totalKg: 0, items: [] };

  return {
    totalKg,
    items: sums.map((s) => ({
      ...s,
      percent: Number(((s.kg / totalKg) * 100).toFixed(1)),
    })),
  };
}

/**
 * Calculate green area percentage safely (prevent division by zero or missing data).
 */
export function calculateGreenAreaPercent(territory: SchoolTerritory | undefined): number | null {
  if (!territory) return null;
  if (
    territory.totalAreaSqm === null ||
    territory.totalAreaSqm === undefined ||
    territory.totalAreaSqm <= 0 ||
    territory.greenAreaSqm === null ||
    territory.greenAreaSqm === undefined
  ) {
    return null;
  }
  return Number(((territory.greenAreaSqm / territory.totalAreaSqm) * 100).toFixed(2));
}

/**
 * Percentage change from previous to current. Returns null if missing or previous <= 0.
 */
export function calculatePercentChange(
  current: number | null | undefined,
  previous: number | null | undefined
): number | null {
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    previous <= 0
  ) {
    return null;
  }
  return Number((((current - previous) / previous) * 100).toFixed(1));
}

/**
 * Benchmark comparison without inventing benchmarks.
 */
export function calculateBenchmarkDelta(
  actual: number | null | undefined,
  benchmark: number | null | undefined
): { diff: number; percentDiff: number } | null {
  if (
    actual === null ||
    actual === undefined ||
    benchmark === null ||
    benchmark === undefined ||
    benchmark <= 0
  ) {
    return null;
  }
  const diff = Number((actual - benchmark).toFixed(2));
  const percentDiff = Number(((diff / benchmark) * 100).toFixed(1));
  return { diff, percentDiff };
}

/**
 * Safe average over non-null numbers. Returns null if no non-null values exist.
 */
export function calculateAverage(values: Array<number | null | undefined>): number | null {
  const valid = values.filter(
    (v): v is number => v !== null && v !== undefined && !Number.isNaN(v)
  );
  if (valid.length === 0) return null;
  return Number((valid.reduce((a, b) => a + b, 0) / valid.length).toFixed(1));
}

/**
 * Safe sum over non-null numbers. Returns null if no non-null values exist.
 */
export function calculateSum(values: Array<number | null | undefined>): number | null {
  const valid = values.filter(
    (v): v is number => v !== null && v !== undefined && !Number.isNaN(v)
  );
  if (valid.length === 0) return null;
  return Number(valid.reduce((a, b) => a + b, 0).toFixed(2));
}

/**
 * Per-student value calculation.
 */
export function calculatePerStudent(
  value: number | null | undefined,
  studentCount: number | null | undefined
): number | null {
  if (
    value === null ||
    value === undefined ||
    studentCount === null ||
    studentCount === undefined ||
    studentCount <= 0
  ) {
    return null;
  }
  return Number((value / studentCount).toFixed(2));
}

/**
 * Monitoring & Evaluation achievement percentage.
 * Supports both 'kamaytirish' (reduction) and 'oshirish' (increase) targets.
 */
export function calculateMonitoringAchievement(record: MonitoringRecord): number | null {
  const { baselineValue, targetValue, currentValue, direction } = record;
  if (
    baselineValue === null ||
    targetValue === null ||
    currentValue === null ||
    baselineValue === undefined ||
    targetValue === undefined ||
    currentValue === undefined
  ) {
    return null;
  }

  if (direction === 'kamaytirish') {
    const span = baselineValue - targetValue;
    if (span <= 0) return null;
    const raw = ((baselineValue - currentValue) / span) * 100;
    return Number(Math.max(0, Math.min(100, raw)).toFixed(1));
  } else {
    const span = targetValue - baselineValue;
    if (span <= 0) return null;
    const raw = ((currentValue - baselineValue) / span) * 100;
    return Number(Math.max(0, Math.min(100, raw)).toFixed(1));
  }
}

export function calculateBiodiversityTotals(records: BiodiversityRecord[]): {
  totalPlants: number;
  treeCount: number;
  byCategory: Array<{ category: string; count: number }>;
} {
  const map = new Map<string, number>();
  let totalPlants = 0;
  let treeCount = 0;
  for (const r of records) {
    totalPlants += r.quantity;
    if (r.category === 'Daraxtlar') {
      treeCount += r.quantity;
    }
    map.set(r.category, (map.get(r.category) ?? 0) + r.quantity);
  }
  return {
    totalPlants,
    treeCount,
    byCategory: Array.from(map.entries()).map(([category, count]) => ({
      category,
      count,
    })),
  };
}

/**
 * Official Eco-Schools Uzbekistan audit standards derived from student count,
 * dormitory status, technical equipment level, shift count, and building area.
 */
export const AUDIT_STANDARDS = {
  wasteKgPerPersonPerDay: {
    daySchool: 0.2,
    boardingSchool: 0.7,
  },
  waterLitersPerPersonPerDay: {
    daySchool: 11,
    boardingSchool: 60,
  },
  electricityKwhPerSqmPerMonth: {
    ortaDay: 0.1,
    ortaBoarding: 1.2,
    techDay: 2.1,
    techBoarding: 3.6,
  },
  treesPerPerson: 1, // 1 o‘rtacha (5–7 m) daraxt 1 odam uchun
  weeklyPhysicalActivityHours: 6, // Haftalik jismoniy faollik — 6 soat
  defaultDaysPerMonth: {
    daySchool: 26, // 6 kunlik o‘quv haftasi (1 oyda ~26 o‘quv kuni)
    boardingSchool: 30, // Yotoqxonasi bor maktablar (30 kun)
  },
} as const;

export function calculateElectricityRatePerSqm(
  techLevel: 'orta' | 'texnik_taminlangan',
  hasDormitory: boolean
): number {
  if (techLevel === 'orta') {
    return hasDormitory
      ? AUDIT_STANDARDS.electricityKwhPerSqmPerMonth.ortaBoarding
      : AUDIT_STANDARDS.electricityKwhPerSqmPerMonth.ortaDay;
  }
  return hasDormitory
    ? AUDIT_STANDARDS.electricityKwhPerSqmPerMonth.techBoarding
    : AUDIT_STANDARDS.electricityKwhPerSqmPerMonth.techDay;
}

export interface ComputedAuditStandards {
  studentCount: number | null;
  hasDormitory: boolean;
  techLevel: 'orta' | 'texnik_taminlangan';
  shiftsCount: 1 | 2;
  daysPerMonth: number;
  buildingAreaSqm: number | null;
  waterPerPersonDailyLiters: number;
  dailyWaterNormLiters: number | null;
  monthlyWaterNormLiters: number | null;
  wastePerPersonDailyKg: number;
  dailyWasteNormKg: number | null;
  monthlyWasteNormKg: number | null;
  electricityRatePerSqm: number;
  monthlyElectricityNormKwh: number | null;
  requiredTreesCount: number | null;
  weeklyPeHoursPerStudent: number;
  weeklySchoolPeTotalHours: number | null;
}

export function calculateAuditStandards(
  school: Pick<
    School,
    'studentCount' | 'hasDormitory' | 'techLevel' | 'shiftsCount' | 'auditDaysPerMonth'
  > | null | undefined,
  territory?: Pick<SchoolTerritory, 'buildingAreaSqm'> | null
): ComputedAuditStandards {
  const hasDormitory = Boolean(school?.hasDormitory);
  const techLevel: 'orta' | 'texnik_taminlangan' =
    school?.techLevel === 'orta' ? 'orta' : 'texnik_taminlangan';
  const shiftsCount: 1 | 2 = school?.shiftsCount === 2 ? 2 : 1;
  const studentCount =
    school?.studentCount !== null &&
    school?.studentCount !== undefined &&
    school.studentCount > 0
      ? school.studentCount
      : null;

  const daysPerMonth =
    school?.auditDaysPerMonth && school.auditDaysPerMonth > 0
      ? school.auditDaysPerMonth
      : hasDormitory
      ? AUDIT_STANDARDS.defaultDaysPerMonth.boardingSchool
      : AUDIT_STANDARDS.defaultDaysPerMonth.daySchool;

  const buildingAreaSqm =
    territory?.buildingAreaSqm !== null &&
    territory?.buildingAreaSqm !== undefined &&
    territory.buildingAreaSqm > 0
      ? territory.buildingAreaSqm
      : null;

  const waterPerPersonDailyLiters = hasDormitory
    ? AUDIT_STANDARDS.waterLitersPerPersonPerDay.boardingSchool
    : AUDIT_STANDARDS.waterLitersPerPersonPerDay.daySchool;
  const dailyWaterNormLiters =
    studentCount !== null ? Math.round(studentCount * waterPerPersonDailyLiters) : null;
  const monthlyWaterNormLiters =
    dailyWaterNormLiters !== null ? Math.round(dailyWaterNormLiters * daysPerMonth) : null;

  const wastePerPersonDailyKg = hasDormitory
    ? AUDIT_STANDARDS.wasteKgPerPersonPerDay.boardingSchool
    : AUDIT_STANDARDS.wasteKgPerPersonPerDay.daySchool;
  const dailyWasteNormKg =
    studentCount !== null ? Number((studentCount * wastePerPersonDailyKg).toFixed(1)) : null;
  const monthlyWasteNormKg =
    dailyWasteNormKg !== null ? Number((dailyWasteNormKg * daysPerMonth).toFixed(1)) : null;

  const electricityRatePerSqm = calculateElectricityRatePerSqm(techLevel, hasDormitory);
  const monthlyElectricityNormKwh =
    buildingAreaSqm !== null
      ? Math.round(buildingAreaSqm * electricityRatePerSqm * shiftsCount)
      : null;

  const requiredTreesCount =
    studentCount !== null ? Math.round(studentCount * AUDIT_STANDARDS.treesPerPerson) : null;

  const weeklyPeHoursPerStudent = AUDIT_STANDARDS.weeklyPhysicalActivityHours;
  const weeklySchoolPeTotalHours =
    studentCount !== null ? Math.round(studentCount * weeklyPeHoursPerStudent) : null;

  return {
    studentCount,
    hasDormitory,
    techLevel,
    shiftsCount,
    daysPerMonth,
    buildingAreaSqm,
    waterPerPersonDailyLiters,
    dailyWaterNormLiters,
    monthlyWaterNormLiters,
    wastePerPersonDailyKg,
    dailyWasteNormKg,
    monthlyWasteNormKg,
    electricityRatePerSqm,
    monthlyElectricityNormKwh,
    requiredTreesCount,
    weeklyPeHoursPerStudent,
    weeklySchoolPeTotalHours,
  };
}

/**
 * Smart monitoring alert generator — computes real-time Uzbek notifications
 * from live database records without any hardcoded fake stats.
 */
export function generateSmartAlerts(params: {
  schools: School[];
  tasks: TaskItem[];
  taskAssignments: TaskAssignment[];
  auditRecords: AuditMonthlyRecord[];
  stepSubmissions: StepSubmission[];
  actionPlans: ActionPlan[];
  alertSettings: AlertSettings;
  academicYearId: string;
  currentMonthIndex: number;
  now?: Date;
}): NotificationItem[] {
  const {
    schools,
    tasks,
    taskAssignments,
    auditRecords,
    stepSubmissions,
    actionPlans,
    alertSettings,
    academicYearId,
    currentMonthIndex,
    now = new Date(),
  } = params;

  const alerts: NotificationItem[] = [];
  const activeSchools = schools.filter((s) => !s.archived);
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  for (const school of activeSchools) {
    // 1. Inactive school check
    const inactiveDays = daysBetween(school.lastActivityAt, now);
    if (inactiveDays >= alertSettings.inactivityDaysThreshold) {
      alerts.push({
        id: `auto-inactive-${school.id}`,
        recipientRole: 'mentor',
        schoolId: school.id,
        title: 'Faollik pasayishi',
        message: `${school.name} ${inactiveDays} kundan beri faol emas.`,
        category: 'faollik',
        isRead: false,
        createdAt: now.toISOString(),
        isAutoAlert: true,
      });
    }

    // 2. Missing monthly audit check
    const hasCurrentMonthAudit = auditRecords.some(
      (a) =>
        a.schoolId === school.id &&
        a.academicYearId === academicYearId &&
        a.monthIndex === currentMonthIndex
    );
    if (!hasCurrentMonthAudit) {
      alerts.push({
        id: `auto-missing-audit-${school.id}-${currentMonthIndex}`,
        recipientRole: 'all',
        schoolId: school.id,
        title: 'Ekologik audit kutilmoqda',
        message: `${school.name} joriy oy uchun ekologik audit ma’lumotlarini hali kiritmagan.`,
        category: 'audit',
        isRead: false,
        createdAt: now.toISOString(),
        isAutoAlert: true,
      });
    }

    // 3. Unusual resource consumption spike check
    const schoolAudits = auditRecords
      .filter((a) => a.schoolId === school.id && a.academicYearId === academicYearId)
      .sort((a, b) => {
        const order = [9, 10, 11, 12, 1, 2, 3, 4, 5];
        return order.indexOf(a.monthIndex) - order.indexOf(b.monthIndex);
      });
    if (schoolAudits.length >= 2) {
      const prev = schoolAudits[schoolAudits.length - 2];
      const curr = schoolAudits[schoolAudits.length - 1];
      const waterDelta = calculatePercentChange(curr.waterLiters, prev.waterLiters);
      if (waterDelta !== null && waterDelta >= alertSettings.consumptionSpikePercent) {
        alerts.push({
          id: `auto-water-spike-${school.id}-${curr.monthIndex}`,
          recipientRole: 'mentor',
          schoolId: school.id,
          title: 'Suv iste’moli oshishi',
          message: `${school.name}da suv iste’moli o‘tgan oyga nisbatan ${waterDelta}% oshgan.`,
          category: 'ogohlantirish',
          isRead: false,
          createdAt: now.toISOString(),
          isAutoAlert: true,
        });
      }
      const elecDelta = calculatePercentChange(curr.electricityKwh, prev.electricityKwh);
      if (elecDelta !== null && elecDelta >= alertSettings.consumptionSpikePercent) {
        alerts.push({
          id: `auto-elec-spike-${school.id}-${curr.monthIndex}`,
          recipientRole: 'mentor',
          schoolId: school.id,
          title: 'Elektr energiyasi oshishi',
          message: `${school.name}da elektr iste’moli o‘tgan oyga nisbatan ${elecDelta}% oshgan.`,
          category: 'ogohlantirish',
          isRead: false,
          createdAt: now.toISOString(),
          isAutoAlert: true,
        });
      }
    }

    // 4. Incomplete action plans past deadline
    const overduePlans = actionPlans.filter(
      (p) =>
        p.schoolId === school.id &&
        p.academicYearId === academicYearId &&
        p.status !== 'bajarildi' &&
        new Date(p.deadline) < now
    );
    if (overduePlans.length > 0) {
      alerts.push({
        id: `auto-plan-${school.id}`,
        recipientRole: 'all',
        schoolId: school.id,
        title: 'Yakunlanmagan harakatlar rejasi',
        message: `${school.name}da muddati o‘tgan ${overduePlans.length} ta harakatlar rejasi mavjud.`,
        category: 'ogohlantirish',
        isRead: false,
        createdAt: now.toISOString(),
        isAutoAlert: true,
      });
    }
  }

  // 5. Overdue & upcoming task assignments
  for (const assignment of taskAssignments) {
    if (assignment.status === 'tasdiqlangan') continue;
    const task = taskMap.get(assignment.taskId);
    const school = activeSchools.find((s) => s.id === assignment.schoolId);
    if (!task || !school) continue;

    const effectiveDeadline = assignment.deadlineOverride || task.deadline;
    const deadlineDate = new Date(effectiveDeadline);
    const diffDays = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (
      assignment.status === 'topshirildi' ||
      assignment.status === 'qayta_topshirildi'
    ) {
      alerts.push({
        id: `auto-review-task-${assignment.id}`,
        recipientRole: 'mentor',
        schoolId: school.id,
        title: 'Tekshiruv kutilmoqda',
        message: `${school.name} "${task.title}" vazifasini tekshiruvga topshirdi.`,
        category: 'tekshiruv',
        isRead: false,
        createdAt: assignment.updatedAt,
        isAutoAlert: true,
      });
    } else if (diffDays < 0) {
      alerts.push({
        id: `auto-overdue-task-${assignment.id}`,
        recipientRole: 'all',
        schoolId: school.id,
        title: 'Muddati o‘tgan vazifa',
        message: `${school.name}: "${task.title}" vazifasi muddati ${Math.abs(diffDays)} kun o‘tgan.`,
        category: 'vazifa',
        isRead: false,
        createdAt: now.toISOString(),
        isAutoAlert: true,
      });
    } else if (diffDays <= alertSettings.upcomingDeadlineDays) {
      alerts.push({
        id: `auto-upcoming-task-${assignment.id}`,
        recipientRole: 'all',
        schoolId: school.id,
        title: 'Yaqinlashayotgan muddat',
        message: `${school.name}: "${task.title}" vazifasi muddatiga ${diffDays} kun qoldi.`,
        category: 'vazifa',
        isRead: false,
        createdAt: now.toISOString(),
        isAutoAlert: true,
      });
    }
  }

  // 6. Pending 7-step submissions
  for (const sub of stepSubmissions) {
    if (sub.academicYearId === academicYearId && sub.status === 'tekshiruvda') {
      const school = activeSchools.find((s) => s.id === sub.schoolId);
      if (school) {
        alerts.push({
          id: `auto-step-review-${sub.id}`,
          recipientRole: 'mentor',
          schoolId: school.id,
          title: 'Qadam tekshiruvi',
          message: `${school.name} ${sub.stepNumber}-qadam hisobotini tasdiqlash uchun yubordi.`,
          category: 'tekshiruv',
          isRead: false,
          createdAt: sub.submittedAt || sub.updatedAt,
          isAutoAlert: true,
        });
      }
    }
  }

  return alerts;
}
