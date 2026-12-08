import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileWarning,
  Filter,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { WorkspaceState } from '../../lib/api';
import {
  calculateAverage,
  calculateSchoolOverallProgress,
  calculateStepCompletion,
} from '../../utils/calculations';
import {
  ECO_STEPS,
  STEP_STATUS_META,
  UZ_MONTHS,
  daysBetween,
  formatUzDate,
} from '../../utils/uzbek';
import { Button, Card, Select, StatusText } from '../ui/primitives';
import type { NavSection } from '../layout/AppShell';

interface MentorDashboardProps {
  state: WorkspaceState;
  selectedYearId: string;
  onSelectYear: (id: string) => void;
  onOpenSchool: (schoolId: string, tab?: string) => void;
  onNavigate: (nav: NavSection) => void;
}

export function MentorDashboard({
  state,
  selectedYearId,
  onSelectYear,
  onOpenSchool,
  onNavigate,
}: MentorDashboardProps) {
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [schoolFilter, setSchoolFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');

  const activeSchools = useMemo(
    () => state.schools.filter((s) => !s.archived),
    [state.schools]
  );

  const filteredSchools = useMemo(() => {
    return activeSchools.filter((s) => {
      if (districtFilter !== 'all' && s.districtId !== districtFilter) return false;
      if (schoolFilter !== 'all' && s.id !== schoolFilter) return false;
      return true;
    });
  }, [activeSchools, districtFilter, schoolFilter]);

  const filteredSchoolIds = useMemo(
    () => new Set(filteredSchools.map((s) => s.id)),
    [filteredSchools]
  );

  // Dynamically computed KPIs
  const metrics = useMemo(() => {
    const totalSchools = filteredSchools.length;
    const activeCount = filteredSchools.filter(
      (s) => daysBetween(s.lastActivityAt) < state.alertSettings.inactivityDaysThreshold
    ).length;

    const schoolProgressList = filteredSchools.map((s) =>
      calculateSchoolOverallProgress(
        s.id,
        selectedYearId,
        state.stepSubmissions,
        state.stepRequirements
      )
    );
    const avgCompletion =
      schoolProgressList.length > 0
        ? Math.round(
            schoolProgressList.reduce((acc, item) => acc + item.overallPercent, 0) /
              schoolProgressList.length
          )
        : 0;

    const pendingStepSubmissions = state.stepSubmissions.filter(
      (sub) =>
        filteredSchoolIds.has(sub.schoolId) &&
        sub.academicYearId === selectedYearId &&
        sub.status === 'tekshiruvda'
    );

    const pendingTaskReviews = state.taskAssignments.filter(
      (ta) =>
        filteredSchoolIds.has(ta.schoolId) &&
        (ta.status === 'topshirildi' || ta.status === 'qayta_topshirildi')
    );

    const now = new Date();
    const overdueAssignments = state.taskAssignments.filter((ta) => {
      if (!filteredSchoolIds.has(ta.schoolId) || ta.status === 'tasdiqlangan') return false;
      const task = state.tasks.find((t) => t.id === ta.taskId);
      if (!task || task.academicYearId !== selectedYearId) return false;
      const dl = ta.deadlineOverride || task.deadline;
      return new Date(dl) < now;
    });

    const attentionSchools = filteredSchools.filter((s) => {
      const inactive = daysBetween(s.lastActivityAt) >= state.alertSettings.inactivityDaysThreshold;
      const hasOverdue = overdueAssignments.some((oa) => oa.schoolId === s.id);
      const hasRevision = state.stepSubmissions.some(
        (sub) =>
          sub.schoolId === s.id &&
          sub.academicYearId === selectedYearId &&
          sub.status === 'tuzatish_kerak'
      );
      return inactive || hasOverdue || hasRevision;
    });

    return {
      totalSchools,
      activeCount,
      avgCompletion,
      pendingCount: pendingStepSubmissions.length + pendingTaskReviews.length,
      overdueCount: overdueAssignments.length,
      attentionSchools,
      pendingStepSubmissions,
      pendingTaskReviews,
      overdueAssignments,
    };
  }, [filteredSchools, filteredSchoolIds, selectedYearId, state]);

  // Chart 1: Progress by District
  const districtChartData = useMemo(() => {
    return state.districts
      .filter((d) => districtFilter === 'all' || d.id === districtFilter)
      .map((d) => {
        const distSchools = filteredSchools.filter((s) => s.districtId === d.id);
        const avg =
          distSchools.length > 0
            ? Math.round(
                distSchools.reduce(
                  (acc, s) =>
                    acc +
                    calculateSchoolOverallProgress(
                      s.id,
                      selectedYearId,
                      state.stepSubmissions,
                      state.stepRequirements
                    ).overallPercent,
                  0
                ) / distSchools.length
              )
            : 0;
        return {
          name: d.name,
          jarayon: avg,
          maktablar: distSchools.length,
        };
      });
  }, [state.districts, state.stepSubmissions, state.stepRequirements, districtFilter, filteredSchools, selectedYearId]);

  // Chart 2: Completion of each of the 7 steps
  const sevenStepChartData = useMemo(() => {
    return ECO_STEPS.map((step) => {
      const percents = filteredSchools.map((s) => {
        const sub = state.stepSubmissions.find(
          (x) =>
            x.schoolId === s.id &&
            x.academicYearId === selectedYearId &&
            x.stepNumber === step.stepNumber
        );
        return calculateStepCompletion(
          sub,
          state.stepRequirements,
          step.stepNumber,
          selectedYearId
        );
      });
      const avg =
        percents.length > 0
          ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length)
          : 0;
      return {
        qadam: `${step.stepNumber}-qadam`,
        nomi: step.shortTitle,
        bajarilish: avg,
      };
    });
  }, [filteredSchools, state.stepSubmissions, state.stepRequirements, selectedYearId]);

  // Chart 3 & 4: Monthly Activity & Audit Trends
  const monthlyTrendsData = useMemo(() => {
    const months = monthFilter === 'all'
      ? UZ_MONTHS.slice(0, 4)
      : UZ_MONTHS.filter((m) => String(m.index) === monthFilter);

    return months.map((m) => {
      const monthAudits = state.auditRecords.filter(
        (a) =>
          filteredSchoolIds.has(a.schoolId) &&
          a.academicYearId === selectedYearId &&
          a.monthIndex === m.index
      );
      const monthActivities = state.activities.filter((act) => {
        if (!filteredSchoolIds.has(act.schoolId) || act.academicYearId !== selectedYearId) return false;
        const d = new Date(act.activityDate);
        return d.getMonth() + 1 === m.index;
      });
      const avgWater = calculateAverage(monthAudits.map((a) => a.waterLiters));
      const avgElec = calculateAverage(monthAudits.map((a) => a.electricityKwh));

      return {
        oy: m.label,
        faollik: monthActivities.length + monthAudits.length,
        suvMingL: avgWater !== null ? Math.round(avgWater / 1000) : null,
        elektrMingKwh: avgElec !== null ? Number((avgElec / 1000).toFixed(1)) : null,
      };
    });
  }, [filteredSchoolIds, monthFilter, selectedYearId, state.activities, state.auditRecords]);

  // Upcoming deadlines
  const upcomingDeadlines = useMemo(() => {
    const now = new Date();
    return state.tasks
      .filter((t) => t.academicYearId === selectedYearId)
      .filter((t) => t.assignedSchoolIds.some((id) => filteredSchoolIds.has(id)))
      .map((t) => ({
        ...t,
        daysLeft: Math.ceil(
          (new Date(t.deadline).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        ),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 5);
  }, [filteredSchoolIds, selectedYearId, state.tasks]);

  const recentLogs = useMemo(() => {
    return state.activityLogs
      .filter((l) => !l.schoolId || filteredSchoolIds.has(l.schoolId))
      .slice(0, 6);
  }, [filteredSchoolIds, state.activityLogs]);

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Bosh sahifa — Hududiy monitoring
            </h1>
            <p className="text-sm text-[#64748B] mt-1">
              Navoiy viloyati maktablarida Eko-Maktablar dasturining ichki platforma jarayoni va
              ekologik audit ko‘rsatkichlari.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 text-xs text-[#64748B] mr-1">
              <Filter className="w-3.5 h-3.5" />
              Filtrlar:
            </div>
            <Select
              aria-label="Tuman bo‘yicha filtrlash"
              value={districtFilter}
              onChange={(e) => {
                setDistrictFilter(e.target.value);
                setSchoolFilter('all');
              }}
              className="h-9 text-xs"
            >
              <option value="all">Barcha tumanlar</option>
              {state.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Maktab bo‘yicha filtrlash"
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              className="h-9 text-xs"
            >
              <option value="all">Barcha maktablar</option>
              {activeSchools
                .filter((s) => districtFilter === 'all' || s.districtId === districtFilter)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </Select>
            <Select
              aria-label="Oy bo‘yicha filtrlash"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-9 text-xs"
            >
              <option value="all">Barcha oylar</option>
              {UZ_MONTHS.slice(0, 6).map((m) => (
                <option key={m.index} value={String(m.index)}>
                  {m.label}
                </option>
              ))}
            </Select>
            <Select
              aria-label="O‘quv yili filtri"
              value={selectedYearId}
              onChange={(e) => onSelectYear(e.target.value)}
              className="h-9 text-xs sm:hidden"
            >
              {state.academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {/* 6 Dynamic KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Jami maktablar</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums">
            {metrics.totalSchools}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            {state.districts.length} ta tuman kesimida
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Faol maktablar</div>
          <div className="text-2xl font-bold text-[#14532D] mt-2 tabular-nums">
            {metrics.activeCount}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            So‘nggi {state.alertSettings.inactivityDaysThreshold} kunda faol
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">O‘rtacha bajarilish</div>
          <div className="text-2xl font-bold text-[#10B981] mt-2 tabular-nums">
            {metrics.avgCompletion}%
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Ichki platforma jarayoni</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Tekshiruvni kutmoqda</div>
          <div className="text-2xl font-bold text-amber-600 mt-2 tabular-nums">
            {metrics.pendingCount}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Qadam va vazifalar</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Muddati o‘tgan</div>
          <div className="text-2xl font-bold text-rose-600 mt-2 tabular-nums">
            {metrics.overdueCount}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Bajarilmagan vazifalar</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">E’tibor talab qiladi</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-2 tabular-nums">
            {metrics.attentionSchools.length}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">Nofaol yoki tuzatishda</div>
        </Card>
      </div>

      {/* Interactive Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                Tumanlar kesimida jarayon (%)
              </h2>
              <p className="text-xs text-[#64748B]">
                Tasdiqlangan 7 qadam natijalarining o‘rtacha ko‘rsatkichi
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={districtChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'O‘rtacha jarayon']}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Bar isAnimationActive={false} dataKey="jarayon" name="Jarayon (%)" fill="#14532D" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">
                7 qadam bo‘yicha bajarilish darajasi
              </h2>
              <p className="text-xs text-[#64748B]">
                Har bir bosqich bo‘yicha tasdiqlangan talablar ulushi
              </p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sevenStepChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="qadam" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.nomi || ''}
                  formatter={(value) => [`${value}%`, 'Bajarilish']}
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Bar isAnimationActive={false} dataKey="bajarilish" name="Bajarilish (%)" fill="#10B981" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Interactive Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Oylik maktab faolligi
            </h2>
            <p className="text-xs text-[#64748B]">
              Topshirilgan auditlar va o‘tkazilgan ekologik tadbirlar soni
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrendsData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="oy" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="faollik"
                  name="Faolliklar soni"
                  stroke="#14532D"
                  fill="#ECFDF5"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Ekologik audit tendensiyasi (o‘rtacha sarf)
            </h2>
            <p className="text-xs text-[#64748B]">
              O‘rtacha oylik suv (ming litr) va elektr energiyasi (ming kWh)
            </p>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyTrendsData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="oy" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="suvMingL"
                  name="Suv (ming litr)"
                  stroke="#0284C7"
                  strokeWidth={2}
                  connectNulls={false}
                />
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="elektrMingKwh"
                  name="Elektr (ming kWh)"
                  stroke="#10B981"
                  strokeWidth={2}
                  connectNulls={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* 4 Operational Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tekshiruvni kutayotgan ishlar */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Tekshiruvni kutayotgan ishlar
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('7-qadam')}>
              Barchasi <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {metrics.pendingStepSubmissions.length === 0 &&
          metrics.pendingTaskReviews.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              Tekshiruvni kutayotgan ishlar mavjud emas.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {metrics.pendingStepSubmissions.map((sub) => {
                const school = state.schools.find((s) => s.id === sub.schoolId);
                return (
                  <div
                    key={sub.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] truncate">
                        {school?.name} · {sub.stepNumber}-qadam
                      </div>
                      <div className="text-xs text-[#64748B]">
                        Topshirildi: {formatUzDate(sub.submittedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusText label={STEP_STATUS_META[sub.status].label} tone="amber" />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenSchool(sub.schoolId, '7-qadam')}
                      >
                        Ko‘rish
                      </Button>
                    </div>
                  </div>
                );
              })}
              {metrics.pendingTaskReviews.map((ta) => {
                const school = state.schools.find((s) => s.id === ta.schoolId);
                const task = state.tasks.find((t) => t.id === ta.taskId);
                return (
                  <div
                    key={ta.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] truncate">
                        {school?.name} · {task?.title}
                      </div>
                      <div className="text-xs text-[#64748B]">
                        Vazifa topshirildi · {formatUzDate(ta.updatedAt)}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onNavigate('vazifalar')}
                    >
                      Tekshirish
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* E'tibor talab qiladigan maktablar */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              E’tibor talab qiladigan maktablar
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('maktablar')}>
              Maktablar <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {metrics.attentionSchools.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B] flex flex-col items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
              Barcha maktablar faol va belgilangan muddatlarda ishlamoqda.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {metrics.attentionSchools.map((s) => {
                const inactiveDays = daysBetween(s.lastActivityAt);
                const hasRevision = state.stepSubmissions.some(
                  (sub) =>
                    sub.schoolId === s.id &&
                    sub.academicYearId === selectedYearId &&
                    sub.status === 'tuzatish_kerak'
                );
                return (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#0F172A] flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#64748B] shrink-0" />
                        <span className="truncate">{s.name}</span>
                      </div>
                      <div className="text-xs text-rose-600 mt-0.5 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {inactiveDays >= state.alertSettings.inactivityDaysThreshold
                          ? `${inactiveDays} kundan beri faol emas`
                          : hasRevision
                          ? 'Tuzatish talab etiladigan qadam mavjud'
                          : 'Muddati o‘tgan vazifa mavjud'}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => onOpenSchool(s.id)}
                    >
                      Profil
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Yaqinlashayotgan muddatlar */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">
              Yaqinlashayotgan muddatlar
            </h2>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('kalendar')}>
              Kalendar <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              Faol vazifa muddatlari mavjud emas.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {upcomingDeadlines.map((t) => (
                <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F172A] truncate">
                      {t.title}
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      {t.stepNumber}-qadam · {t.assignedSchoolIds.length} ta maktab
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusText
                      label={
                        t.daysLeft < 0
                          ? `${Math.abs(t.daysLeft)} kun o‘tgan`
                          : `${t.daysLeft} kun qoldi`
                      }
                      tone={t.daysLeft < 0 ? 'rose' : t.daysLeft <= 5 ? 'amber' : 'neutral'}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* So'nggi faoliyatlar */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#0F172A]">So‘nggi faoliyatlar</h2>
            <Clock className="w-4 h-4 text-[#64748B]" />
          </div>
          {recentLogs.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              Hozircha faoliyat yozuvlari yo‘q.
            </div>
          ) : (
            <div className="divide-y divide-[#E2E8F0]">
              {recentLogs.map((log) => {
                const school = state.schools.find((s) => s.id === log.schoolId);
                return (
                  <div key={log.id} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0F172A]">
                        {school ? school.name : 'Platforma'}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        {formatUzDate(log.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">{log.action}</p>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
