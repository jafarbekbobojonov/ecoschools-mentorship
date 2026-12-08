import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  ExternalLink,
  Globe,
  Layers,
  MessageSquare,
} from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import { calculateSchoolOverallProgress } from '../../utils/calculations';
import {
  ECO_STEPS,
  STEP_STATUS_META,
  TASK_STATUS_META,
  UZ_MONTHS,
  formatUzDate,
} from '../../utils/uzbek';
import { Button, Card, StatusText } from '../ui/primitives';
import type { NavSection } from '../layout/AppShell';

interface CoordinatorDashboardProps {
  state: WorkspaceState;
  selectedYearId: string;
  onNavigate: (nav: NavSection) => void;
  onOpenStep: (stepNumber: number) => void;
}

export function CoordinatorDashboard({
  state,
  selectedYearId,
  onNavigate,
  onOpenStep,
}: CoordinatorDashboardProps) {
  const school = state.schools[0];

  const progress = useMemo(() => {
    if (!school) return { overallPercent: 0, stepPercents: {} as Record<number, number> };
    return calculateSchoolOverallProgress(
      school.id,
      selectedYearId,
      state.stepSubmissions,
      state.stepRequirements
    );
  }, [school, selectedYearId, state.stepSubmissions, state.stepRequirements]);

  const myTasks = useMemo(() => {
    if (!school) return [];
    return state.taskAssignments
      .filter((ta) => ta.schoolId === school.id && ta.status !== 'tasdiqlangan')
      .map((ta) => ({
        assignment: ta,
        task: state.tasks.find((t) => t.id === ta.taskId),
      }))
      .filter((x) => x.task && x.task.academicYearId === selectedYearId);
  }, [school, selectedYearId, state.taskAssignments, state.tasks]);

  const missingMonths = useMemo(() => {
    if (!school) return [];
    const submittedMonths = new Set(
      state.auditRecords
        .filter((a) => a.schoolId === school.id && a.academicYearId === selectedYearId)
        .map((a) => a.monthIndex)
    );
    // Check autumn months up to December (9, 10, 11, 12)
    return UZ_MONTHS.slice(0, 4).filter((m) => !submittedMonths.has(m.index));
  }, [school, selectedYearId, state.auditRecords]);

  const mentorComments = useMemo(() => {
    if (!school) return [];
    return state.stepSubmissions
      .filter((s) => s.schoolId === school.id && s.academicYearId === selectedYearId)
      .flatMap((s) =>
        s.comments
          .filter((c) => c.authorRole === 'mentor' || c.authorRole === 'administrator')
          .map((c) => ({ ...c, stepNumber: s.stepNumber }))
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 4);
  }, [school, selectedYearId, state.stepSubmissions]);

  const recommendedActions = useMemo(() => {
    const actions: Array<{ title: string; subtitle: string; onClick: () => void }> = [];
    if (missingMonths.length > 0) {
      actions.push({
        title: `${missingMonths[0].label} oyi ekologik auditini kiritish`,
        subtitle: '2-qadam: Suv, elektr va chiqindilar bo‘yicha oylik ma’lumotlar kutilmoqda.',
        onClick: () => onNavigate('ekologik-audit'),
      });
    }
    const revisionStep = state.stepSubmissions.find(
      (s) =>
        school &&
        s.schoolId === school.id &&
        s.academicYearId === selectedYearId &&
        s.status === 'tuzatish_kerak'
    );
    if (revisionStep) {
      actions.push({
        title: `${revisionStep.stepNumber}-qadam bo‘yicha tuzatish kiritish`,
        subtitle: 'Mentor izoh qoldirgan — hujjatlarni yangilab qayta yuboring.',
        onClick: () => onOpenStep(revisionStep.stepNumber),
      });
    }
    if (myTasks.length > 0 && myTasks[0].task) {
      actions.push({
        title: `"${myTasks[0].task.title}" vazifasini bajarish`,
        subtitle: `Muddat: ${formatUzDate(myTasks[0].task.deadline)}`,
        onClick: () => onNavigate('vazifalar'),
      });
    }
    if (actions.length === 0) {
      actions.push({
        title: 'Keyingi qadam materiallarini tayyorlash',
        subtitle: '5-qadam va 6-qadam bo‘yicha darslar hamda tadbirlarni boyitib boring.',
        onClick: () => onNavigate('7-qadam'),
      });
    }
    return actions.slice(0, 3);
  }, [missingMonths, myTasks, onNavigate, onOpenStep, school, selectedYearId, state.stepSubmissions]);

  if (!school) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-[#64748B]">
          Hisobingizga hali maktab biriktirilmagan. Administratorga murojaat qiling.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {school.name}
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Maktab koordinatori ishchi stoli · Ichki platforma jarayoni: {progress.overallPercent}%
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => onNavigate('portfolio')}>
            <Globe className="w-4 h-4" />
            Portfolioni ko‘rish
          </Button>
          <Button onClick={() => onNavigate('ekologik-audit')}>
            Audit ma’lumotini kiritish
          </Button>
        </div>
      </div>

      {/* Progress Overview + 7 Steps Bar */}
      <Card className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <div className="text-xs font-medium text-[#64748B]">
              Umumiy ichki platforma jarayoni (rasmiy akkreditatsiya emas)
            </div>
            <div className="text-3xl font-bold text-[#14532D] mt-1 tabular-nums">
              {progress.overallPercent}%
            </div>
          </div>
          <div className="w-full md:w-72">
            <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#10B981] rounded-full transition-all"
                style={{ width: `${progress.overallPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {ECO_STEPS.map((step) => {
            const sub = state.stepSubmissions.find(
              (s) =>
                s.schoolId === school.id &&
                s.academicYearId === selectedYearId &&
                s.stepNumber === step.stepNumber
            );
            const status = sub?.status || 'boshlanmagan';
            const meta = STEP_STATUS_META[status];
            const pct = progress.stepPercents[step.stepNumber] ?? 0;
            return (
              <button
                key={step.stepNumber}
                type="button"
                onClick={() => onOpenStep(step.stepNumber)}
                className="text-left p-3 rounded-xl border border-[#E2E8F0] hover:border-[#10B981] bg-slate-50/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A]">
                  <span>{step.stepNumber}-qadam</span>
                  <span className="tabular-nums text-[#14532D]">{pct}%</span>
                </div>
                <div className="text-[11px] text-[#64748B] truncate mt-1">
                  {step.shortTitle}
                </div>
                <div className="mt-2">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${meta.bg} ${meta.text}`}
                  >
                    {meta.label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Keyingi tavsiya etilgan amallar */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Keyingi tavsiya etilgan amallar
            </h2>
            <Layers className="w-4 h-4 text-[#10B981]" />
          </div>
          <div className="space-y-3">
            {recommendedActions.map((act, idx) => (
              <button
                key={idx}
                type="button"
                onClick={act.onClick}
                className="w-full text-left p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#10B981] bg-white flex items-center justify-between gap-3 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-[#0F172A]">{act.title}</div>
                  <div className="text-xs text-[#64748B] mt-0.5">{act.subtitle}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#64748B] shrink-0" />
              </button>
            ))}
          </div>
        </Card>

        {/* Kutilayotgan vazifalar */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Kutilayotgan vazifalar ({myTasks.length})
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('vazifalar')}>
              Barchasi <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {myTasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              Hozircha kutilayotgan vazifa yo‘q.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {myTasks.slice(0, 4).map(({ assignment, task }) => {
                if (!task) return null;
                const meta = TASK_STATUS_META[assignment.status];
                return (
                  <div
                    key={assignment.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] truncate">
                        {task.title}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        Muddat: {formatUzDate(assignment.deadlineOverride || task.deadline)}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap ${meta.bg} ${meta.text} ${meta.border}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Yetishmayotgan audit ma'lumotlari */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Ekologik audit holati
            </h2>
            <CheckSquare className="w-4 h-4 text-[#64748B]" />
          </div>
          {missingMonths.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#ECFDF5] text-[#14532D] text-xs font-medium">
              Sentabr–Dekabr oylari uchun barcha audit ma’lumotlari kiritilgan.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  Quyidagi oylar uchun ekologik audit ma’lumotlari hali kiritilmagan:{' '}
                  <span className="font-semibold">
                    {missingMonths.map((m) => m.label).join(', ')}
                  </span>
                  .
                </div>
              </div>
              <Button size="sm" onClick={() => onNavigate('ekologik-audit')}>
                Audit jadvalini to‘ldirish
              </Button>
            </div>
          )}
        </Card>

        {/* Mentor izohlari & Portfolio */}
        <Card className="p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Mentor izohlari va Portfolio
              </h2>
              <MessageSquare className="w-4 h-4 text-[#64748B]" />
            </div>
            {mentorComments.length === 0 ? (
              <p className="text-xs text-[#64748B] mb-4">
                So‘nggi mentor izohlari mavjud emas.
              </p>
            ) : (
              <div className="space-y-2.5 mb-4">
                {mentorComments.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs"
                  >
                    <div className="font-semibold text-[#0F172A]">
                      {c.stepNumber}-qadam · {c.authorName}
                    </div>
                    <p className="text-[#64748B] mt-1">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#0F172A]">Ommaviy portfolio</div>
              <div className="text-[11px] text-[#64748B]">
                Holat: {school.portfolioSettings.isPublished ? 'Nashr etilgan' : 'Qoralama'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusText
                label={school.portfolioSettings.isPublished ? 'Faol havola' : 'Yopiq'}
                tone={school.portfolioSettings.isPublished ? 'emerald' : 'neutral'}
              />
              <a
                href={`/maktab/${school.slug}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline"
              >
                Ochish <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
