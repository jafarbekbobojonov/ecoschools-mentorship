import type {
  ActionPlanStatus,
  EcoStepDefinition,
  StepStatus,
  TaskPriority,
  TaskStatus,
  UserRole,
} from '../types/domain';

export const ECO_STEPS: EcoStepDefinition[] = [
  {
    stepNumber: 1,
    title: 'Ekologik qo‘mitani tuzish',
    shortTitle: 'Ekologik qo‘mita',
    description:
      'O‘quvchilar, o‘qituvchilar va ota-onalar ishtirokida maktab Ekologik qo‘mitasini saylash va faoliyatini yo‘lga qo‘yish.',
  },
  {
    stepNumber: 2,
    title: 'Barqarorlikning ekologik auditi',
    shortTitle: 'Ekologik audit',
    description:
      'Suv, elektr energiyasi, chiqindilar, bioxilma-xillik, maktab hududi va sog‘lom turmush tarzi ko‘rsatkichlarini o‘lchash.',
  },
  {
    stepNumber: 3,
    title: 'Harakatlar rejasini ishlab chiqish',
    shortTitle: 'Harakatlar rejasi',
    description:
      'Audit natijalariga asoslanib aniq maqsadlar, muddatlar va mas’ullar bilan ekologik harakatlar rejasini tuzish.',
  },
  {
    stepNumber: 4,
    title: 'Monitoring va baholash',
    shortTitle: 'Monitoring',
    description:
      'Boshlang‘ich holat, maqsadli ko‘rsatkich va joriy natijalarni solishtirish hamda samaradorlikni baholash.',
  },
  {
    stepNumber: 5,
    title: 'O‘quv rejasiga bog‘lash',
    shortTitle: 'O‘quv rejasi',
    description:
      'Turli fan darslariga ekologik mavzularni integratsiya qilish va amaliy dars ishlanmalarini jamlash.',
  },
  {
    stepNumber: 6,
    title: 'Xabardor qilish va jalb etish',
    shortTitle: 'Jalb etish',
    description:
      'Ekologik aksiyalar, seminarlar, festivallar va mahalliy hamjamiyat bilan tadbirlarni o‘tkazish.',
  },
  {
    stepNumber: 7,
    title: 'Ekologik kodeksni shakllantirish',
    shortTitle: 'Ekologik kodeks',
    description:
      'Maktabning ekologik tamoyillari, majburiyatlari, qoidalari va shiorini aks ettiruvchi Ekologik kodeks yaratish.',
  },
];

export const STEP_STATUS_META: Record<
  StepStatus,
  { label: string; bg: string; text: string; border: string; dot: string }
> = {
  boshlanmagan: {
    label: 'Boshlanmagan',
    bg: 'bg-slate-100',
    text: 'text-slate-600',
    border: 'border-slate-200',
    dot: 'bg-slate-400',
  },
  jarayonda: {
    label: 'Jarayonda',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
  },
  tekshiruvda: {
    label: 'Tekshiruvda',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
  },
  tuzatish_kerak: {
    label: 'Tuzatish kerak',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
    dot: 'bg-rose-500',
  },
  tasdiqlangan: {
    label: 'Tasdiqlangan',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    dot: 'bg-emerald-500',
  },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; bg: string; text: string; border: string }
> = {
  tayinlangan: {
    label: 'Tayinlangan',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-200',
  },
  jarayonda: {
    label: 'Jarayonda',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
  },
  topshirildi: {
    label: 'Topshirildi',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
  },
  tasdiqlangan: {
    label: 'Tasdiqlangan',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
  },
  tuzatish_soraldi: {
    label: 'Tuzatish so‘raldi',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
    border: 'border-rose-200',
  },
  qayta_topshirildi: {
    label: 'Qayta topshirildi',
    bg: 'bg-indigo-50',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
  },
};

export const PRIORITY_META: Record<TaskPriority, { label: string; color: string }> = {
  yuqori: { label: 'Yuqori', color: 'text-rose-700' },
  orta: { label: 'O‘rta', color: 'text-amber-700' },
  past: { label: 'Past', color: 'text-slate-600' },
};

export const ACTION_PLAN_STATUS_META: Record<
  ActionPlanStatus,
  { label: string; bg: string; text: string }
> = {
  rejalashtirilgan: {
    label: 'Rejalashtirilgan',
    bg: 'bg-slate-100',
    text: 'text-slate-700',
  },
  jarayonda: {
    label: 'Jarayonda',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
  },
  bajarildi: {
    label: 'Bajarildi',
    bg: 'bg-emerald-50',
    text: 'text-emerald-700',
  },
  kechikkan: {
    label: 'Kechikkan',
    bg: 'bg-rose-50',
    text: 'text-rose-700',
  },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  administrator: 'Administrator',
  mentor: 'Hududiy mentor',
  coordinator: 'Maktab koordinatori',
};

export const UZ_MONTHS: Array<{ index: number; label: string; short: string }> = [
  { index: 9, label: 'Sentabr', short: 'Sen' },
  { index: 10, label: 'Oktabr', short: 'Okt' },
  { index: 11, label: 'Noyabr', short: 'Noy' },
  { index: 12, label: 'Dekabr', short: 'Dek' },
  { index: 1, label: 'Yanvar', short: 'Yan' },
  { index: 2, label: 'Fevral', short: 'Fev' },
  { index: 3, label: 'Mart', short: 'Mar' },
  { index: 4, label: 'Aprel', short: 'Apr' },
  { index: 5, label: 'May', short: 'May' },
];

export function formatUzDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Kiritilmagan';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  const day = String(d.getDate()).padStart(2, '0');
  const monthNames = [
    'yanvar',
    'fevral',
    'mart',
    'aprel',
    'may',
    'iyun',
    'iyul',
    'avgust',
    'sentabr',
    'oktabr',
    'noyabr',
    'dekabr',
  ];
  return `${day}-${monthNames[d.getMonth()]}, ${d.getFullYear()}`;
}

export function formatNumberUz(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return value.toLocaleString('uz-UZ', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function daysBetween(fromIso: string, toDate: Date = new Date()): number {
  const from = new Date(fromIso);
  if (Number.isNaN(from.getTime())) return 0;
  return Math.floor((toDate.getTime() - from.getTime()) / (1000 * 60 * 60 * 24));
}
