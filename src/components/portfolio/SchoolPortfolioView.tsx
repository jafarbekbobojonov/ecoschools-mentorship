import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { jsPDF } from 'jspdf';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Lock,
  MapPin,
  Printer,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest } from '../../lib/api';
import type {
  ActionPlan,
  AuditMonthlyRecord,
  BiodiversityRecord,
  CommitteeMember,
  EcoActivity,
  EcoLesson,
  EnvironmentalCode,
  PortfolioVisibilitySettings,
  SchoolTerritory,
  StepRequirement,
} from '../../types/domain';
import {
  calculateAuditStandards,
  calculateBiodiversityTotals,
  calculateGreenAreaPercent,
  calculateSchoolOverallProgress,
  calculateSum,
  calculateWasteComposition,
} from '../../utils/calculations';
import { ECO_STEPS, formatNumberUz, formatUzDate } from '../../utils/uzbek';
import { Button, Card, SafeImage, Select, StatusText, Wordmark } from '../ui/primitives';

interface PortfolioPayload {
  school: {
    id: string;
    slug: string;
    name: string;
    districtName: string;
    region: string;
    address: string;
    studentCount: number | null;
    hasDormitory?: boolean;
    techLevel?: 'orta' | 'texnik_taminlangan';
    shiftsCount?: 1 | 2;
    auditDaysPerMonth?: number | null;
    coverImage: string;
    logoColor: string;
    logoShort: string;
    intro: string;
    achievements: string[];
    portfolioSettings: PortfolioVisibilitySettings;
  };
  academicYears: Array<{ id: string; label: string }>;
  activeYearId: string;
  stepRequirements: StepRequirement[];
  stepSubmissions: Array<{
    stepNumber: number;
    status: 'tasdiqlangan';
    approvedRequirementIds: string[];
    reviewedAt: string | null;
  }>;
  committeeMembers: CommitteeMember[];
  auditRecords: AuditMonthlyRecord[];
  territory: SchoolTerritory | null;
  biodiversityRecords: BiodiversityRecord[];
  actionPlans: Omit<ActionPlan, 'evidenceFiles'>[];
  lessons: EcoLesson[];
  activities: EcoActivity[];
  environmentalCode: EnvironmentalCode | null;
}

export function PortfolioRenderer({
  data,
  selectedYearId,
  onYearChange,
}: {
  data: PortfolioPayload;
  selectedYearId: string;
  onYearChange: (yearId: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const shareUrl = `${window.location.origin}/maktab/${data.school.slug}`;

  const progress = useMemo(() => {
    const mappedSubs = data.stepSubmissions.map((s) => ({
      id: `pub-${s.stepNumber}`,
      schoolId: data.school.id,
      academicYearId: selectedYearId,
      stepNumber: s.stepNumber,
      status: s.status,
      completedRequirementIds: s.approvedRequirementIds,
      approvedRequirementIds: s.approvedRequirementIds,
      notes: '',
      attachments: [],
      comments: [],
      submittedAt: null,
      reviewedAt: s.reviewedAt,
      reviewerName: null,
      updatedAt: '',
    }));
    return calculateSchoolOverallProgress(
      data.school.id,
      selectedYearId,
      mappedSubs,
      data.stepRequirements
    );
  }, [data, selectedYearId]);

  const totalWater = calculateSum(data.auditRecords.map((a) => a.waterLiters));
  const totalElec = calculateSum(data.auditRecords.map((a) => a.electricityKwh));
  const wasteComp = calculateWasteComposition(data.auditRecords);
  const greenPct = calculateGreenAreaPercent(data.territory || undefined);
  const bioTotals = calculateBiodiversityTotals(data.biodiversityRecords);
  const standards = calculateAuditStandards(data.school, data.territory);

  function exportPortfolioPdf() {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(data.school.name, 14, 20);
    doc.setFontSize(11);
    doc.text(
      `${data.school.districtName}, ${data.school.region} | Ichki platforma jarayoni: ${progress.overallPercent}%`,
      14,
      28
    );
    doc.setFontSize(10);
    const introLines = doc.splitTextToSize(data.school.intro || '', 180);
    doc.text(introLines, 14, 38);

    let y = 38 + introLines.length * 5 + 8;
    doc.setFontSize(12);
    doc.text('Asosiy ekologik ko‘rsatkichlar:', 14, y);
    y += 7;
    doc.setFontSize(10);
    doc.text(`- Jami suv iste’moli: ${formatNumberUz(totalWater)} litr`, 16, y);
    y += 6;
    doc.text(`- Jami elektr energiyasi: ${formatNumberUz(totalElec)} kWh`, 16, y);
    y += 6;
    doc.text(`- Yashil hudud ulushi: ${greenPct !== null ? `${greenPct}%` : '—'}`, 16, y);
    y += 6;
    doc.text(`- Ro‘yxatga olingan o‘simliklar: ${formatNumberUz(bioTotals.totalPlants)} dona`, 16, y);

    if (data.environmentalCode) {
      y += 12;
      doc.setFontSize(12);
      doc.text('Ekologik kodeks shiori:', 14, y);
      y += 6;
      doc.setFontSize(10);
      doc.text(`"${data.environmentalCode.slogan}"`, 16, y);
    }

    doc.save(`${data.school.slug}-portfolio.pdf`);
  }

  return (
    <div className="space-y-6">
      {/* Cover & Identity */}
      <Card className="overflow-hidden">
        <div className="relative h-56 sm:h-64">
          <SafeImage
            src={data.school.coverImage}
            alt={data.school.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/30 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
            <div className="flex items-center gap-4">
              <div
                className="h-14 w-14 rounded-2xl flex items-center justify-center text-lg font-bold text-white border border-white/25 shrink-0"
                style={{ backgroundColor: data.school.logoColor }}
              >
                {data.school.logoShort}
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{data.school.name}</h1>
                <div className="flex items-center gap-2 text-xs text-slate-200 mt-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {data.school.districtName}, {data.school.region}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 no-print">
              <Select
                aria-label="O‘quv yili"
                value={selectedYearId}
                onChange={(e) => onYearChange(e.target.value)}
                className="h-9 text-xs bg-white text-[#0F172A]"
              >
                {data.academicYears.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.label}
                  </option>
                ))}
              </Select>
              <Button variant="outline" size="sm" onClick={exportPortfolioPdf}>
                <Download className="w-3.5 h-3.5" />
                PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" />
                Chop etish
              </Button>
            </div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-8 space-y-3">
            <div className="text-xs font-semibold text-[#14532D]">
              Maktab haqida · Tasdiqlangan ichki jarayon: {progress.overallPercent}%
            </div>
            <p className="text-sm text-[#0F172A] leading-relaxed">{data.school.intro}</p>
            {data.school.achievements.length > 0 && (
              <div className="pt-2">
                <div className="text-xs font-semibold text-[#0F172A] mb-1.5">
                  Asosiy yutuqlar:
                </div>
                <ul className="space-y-1 text-xs text-[#64748B] list-disc pl-4">
                  {data.school.achievements.map((ach, i) => (
                    <li key={i}>{ach}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="lg:col-span-4 flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-[#E2E8F0]">
            <div className="bg-white p-2 rounded-lg border border-[#E2E8F0] shrink-0">
              <QRCodeSVG value={shareUrl} size={76} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <div className="text-xs font-semibold text-[#0F172A]">Ulashish havolasi</div>
              <div className="text-[11px] text-[#64748B] truncate">/maktab/{data.school.slug}</div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline no-print cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Nusxalandi' : 'Havolani nusxalash'}
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Key Environmental Statistics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Suv iste’moli (tasdiqlangan)</div>
          <div className="text-xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {totalWater !== null ? `${formatNumberUz(totalWater)} l` : '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Elektr energiyasi</div>
          <div className="text-xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {totalElec !== null ? `${formatNumberUz(totalElec)} kW·s` : '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Yashil hudud ulushi</div>
          <div className="text-xl font-bold text-[#14532D] mt-1 tabular-nums">
            {greenPct !== null ? `${greenPct}%` : '—'}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Daraxtlar (me’yor: 1/odam)</div>
          <div className="text-xl font-bold text-[#10B981] mt-1 tabular-nums">
            {formatNumberUz(bioTotals.treeCount)} /{' '}
            {standards.requiredTreesCount !== null
              ? `${formatNumberUz(standards.requiredTreesCount)} dona`
              : '—'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-0.5 tabular-nums">
            Jami o‘simliklar: {formatNumberUz(bioTotals.totalPlants)} dona
          </div>
        </Card>
      </div>

      {/* 7-Step Progress */}
      <Card className="p-6">
        <h2 className="text-base font-bold text-[#0F172A] mb-4">
          7 qadam bo‘yicha tasdiqlangan jarayon
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {ECO_STEPS.map((s) => {
            const pct = progress.stepPercents[s.stepNumber] ?? 0;
            return (
              <div
                key={s.stepNumber}
                className="p-3 rounded-xl border border-[#E2E8F0] bg-slate-50/50"
              >
                <div className="text-xs font-bold text-[#14532D] tabular-nums">{pct}%</div>
                <div className="text-xs font-medium text-[#0F172A] mt-1">
                  {s.stepNumber}. {s.shortTitle}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Interactive Audit Charts */}
      {data.school.portfolioSettings.showAuditCharts && data.auditRecords.length > 0 && (
        <Card className="p-6">
          <h2 className="text-base font-bold text-[#0F172A] mb-4">
            Ekologik audit ko‘rsatkichlari
          </h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.auditRecords}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar isAnimationActive={false} dataKey="waterLiters" name="Suv (litr)" fill="#0284C7" radius={[6, 6, 0, 0]} />
                <Bar isAnimationActive={false} dataKey="electricityKwh" name="Elektr (kWh)" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {wasteComp.items.length > 0 && (
            <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex flex-wrap gap-4 text-xs text-[#64748B]">
              <span>Jami chiqindi: {formatNumberUz(wasteComp.totalKg)} kg</span>
              {wasteComp.items.map((w) => (
                <span key={w.key}>
                  {w.label}: {w.kg} kg ({w.percent}%)
                </span>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Committee */}
      {data.school.portfolioSettings.showCommittee && data.committeeMembers.length > 0 && (
        <Card className="p-6">
          <h2 className="text-base font-bold text-[#0F172A] mb-4 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#10B981]" />
            Ekologik qo‘mita tarkibi
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.committeeMembers.map((m) => (
              <div key={m.id} className="p-4 rounded-xl border border-[#E2E8F0] bg-slate-50/40">
                <div className="text-sm font-semibold text-[#0F172A]">{m.fullName}</div>
                <div className="text-xs font-medium text-[#14532D] mt-0.5">{m.position}</div>
                <p className="text-xs text-[#64748B] mt-1.5">{m.responsibilities}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Activities & Lessons */}
      {data.school.portfolioSettings.showActivities && data.activities.length > 0 && (
        <Card className="p-6">
          <h2 className="text-base font-bold text-[#0F172A] mb-4">
            Amalga oshirilgan tadbirlar va loyihalar
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.activities.map((a) => (
              <div key={a.id} className="rounded-xl border border-[#E2E8F0] overflow-hidden">
                <SafeImage src={a.imageUrl} alt={a.title} className="w-full h-40 object-cover" />
                <div className="p-4 space-y-1.5">
                  <div className="text-xs text-[#64748B]">
                    {a.category} · {formatUzDate(a.activityDate)} · {a.participantsCount} ishtirokchi
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">{a.title}</div>
                  <p className="text-xs text-[#64748B]">{a.description}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Environmental Code Poster */}
      {data.school.portfolioSettings.showEcoCode && data.environmentalCode && (
        <Card className="p-6 bg-[#ECFDF5]/60 border-[#14532D] print-break-inside-avoid">
          <div className="text-center mb-5">
            <div className="text-xs font-semibold text-[#14532D]">EKOLOGIK KODEKS</div>
            <h2 className="text-xl font-extrabold text-[#0F172A] mt-1">
              “{data.environmentalCode.slogan}”
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
              <div className="font-bold text-[#14532D] mb-2">Tamoyillar</div>
              <ul className="space-y-1 list-disc pl-4">
                {data.environmentalCode.principles.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
              <div className="font-bold text-[#14532D] mb-2">Majburiyatlar</div>
              <ul className="space-y-1 list-disc pl-4">
                {data.environmentalCode.commitments.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
              <div className="font-bold text-[#14532D] mb-2">Qoidalar</div>
              <ul className="space-y-1 list-disc pl-4">
                {data.environmentalCode.rules.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

/**
 * Authenticated Portfolio Management + Live Preview Wrapper
 */
export function SchoolPortfolioModule({
  state,
  selectedYearId,
  schoolId,
  onRefresh,
}: {
  state: WorkspaceState;
  selectedYearId: string;
  schoolId: string;
  onRefresh: () => Promise<void>;
}) {
  const [yearId, setYearId] = useState(selectedYearId);
  const school = state.schools.find((s) => s.id === schoolId);
  const district = state.districts.find((d) => d.id === school?.districtId);

  if (!school) return null;

  async function toggleSetting(key: keyof PortfolioVisibilitySettings) {
    if (!school) return;
    await apiRequest(`/api/schools/${school.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        portfolioSettings: {
          ...school.portfolioSettings,
          [key]: !school.portfolioSettings[key],
        },
      }),
    });
    await onRefresh();
  }

  const payload: PortfolioPayload = {
    school: {
      id: school.id,
      slug: school.slug,
      name: school.name,
      districtName: district?.name || '',
      region: district?.region || 'Navoiy viloyati',
      address: school.address,
      studentCount: school.studentCount,
      hasDormitory: school.hasDormitory,
      techLevel: school.techLevel,
      shiftsCount: school.shiftsCount,
      auditDaysPerMonth: school.auditDaysPerMonth,
      coverImage: school.coverImage,
      logoColor: school.logoColor,
      logoShort: school.logoShort,
      intro: school.intro,
      achievements: school.achievements,
      portfolioSettings: school.portfolioSettings,
    },
    academicYears: state.academicYears,
    activeYearId: yearId,
    stepRequirements: state.stepRequirements.filter((r) => r.academicYearId === yearId),
    stepSubmissions: state.stepSubmissions
      .filter(
        (s) =>
          s.schoolId === school.id &&
          s.academicYearId === yearId &&
          s.status === 'tasdiqlangan'
      )
      .map((s) => ({
        stepNumber: s.stepNumber,
        status: 'tasdiqlangan' as const,
        approvedRequirementIds: s.approvedRequirementIds,
        reviewedAt: s.reviewedAt,
      })),
    committeeMembers: school.portfolioSettings.showCommittee
      ? state.committeeMembers.filter(
          (m) =>
            m.schoolId === school.id &&
            m.academicYearId === yearId &&
            m.isApproved &&
            m.isPublic
        )
      : [],
    auditRecords: school.portfolioSettings.showAuditCharts
      ? state.auditRecords.filter(
          (a) => a.schoolId === school.id && a.academicYearId === yearId && a.isApproved
        )
      : [],
    territory: school.portfolioSettings.showAuditCharts
      ? state.territories.find((t) => t.schoolId === school.id && t.academicYearId === yearId) ||
        null
      : null,
    biodiversityRecords: school.portfolioSettings.showAuditCharts
      ? state.biodiversityRecords.filter(
          (b) => b.schoolId === school.id && b.academicYearId === yearId && b.isApproved
        )
      : [],
    actionPlans: school.portfolioSettings.showActionPlans
      ? state.actionPlans.filter(
          (p) => p.schoolId === school.id && p.academicYearId === yearId && p.isApproved
        )
      : [],
    lessons: school.portfolioSettings.showLessons
      ? state.lessons.filter(
          (l) =>
            l.schoolId === school.id &&
            l.academicYearId === yearId &&
            l.isApproved &&
            l.isPublic
        )
      : [],
    activities: school.portfolioSettings.showActivities
      ? state.activities.filter(
          (a) =>
            a.schoolId === school.id &&
            a.academicYearId === yearId &&
            a.isApproved &&
            a.isPublic
        )
      : [],
    environmentalCode: school.portfolioSettings.showEcoCode
      ? state.environmentalCodes.find(
          (c) =>
            c.schoolId === school.id &&
            c.academicYearId === yearId &&
            c.isApproved &&
            c.isPublic
        ) || null
      : null,
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 no-print">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Portfolio nashr etish va ko‘rinish sozlamalari
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Ommaviy portfolioda faqat tasdiqlangan va ruxsat etilgan bo‘limlar ko‘rsatiladi.
              Shaxsiy hujjatlar va mentor izohlari yopiq qoladi.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <StatusText
              label={school.portfolioSettings.isPublished ? 'Ommaviy nashr etilgan' : 'Yopiq qoralama'}
              tone={school.portfolioSettings.isPublished ? 'emerald' : 'neutral'}
            />
            <Button
              size="sm"
              variant={school.portfolioSettings.isPublished ? 'outline' : 'primary'}
              onClick={() => toggleSetting('isPublished')}
            >
              {school.portfolioSettings.isPublished ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  Yashirish
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5" />
                  Ommaviy nashr etish
                </>
              )}
            </Button>
            {school.portfolioSettings.isPublished && (
              <a
                href={`/maktab/${school.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#14532D] hover:bg-slate-50"
              >
                Ochiq sahifa <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-[#E2E8F0] text-xs">
          {(
            [
              ['showCommittee', 'Ekologik qo‘mita'],
              ['showAuditCharts', 'Ekologik audit grafiklari'],
              ['showActionPlans', 'Harakatlar rejasi'],
              ['showLessons', 'Ekodarslar'],
              ['showActivities', 'Tadbirlar'],
              ['showEcoCode', 'Ekologik kodeks'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={school.portfolioSettings[key]}
                onChange={() => toggleSetting(key)}
              />
              {label}
            </label>
          ))}
        </div>
      </Card>

      <PortfolioRenderer
        data={payload}
        selectedYearId={yearId}
        onYearChange={setYearId}
      />
    </div>
  );
}

/**
 * Standalone Public Portfolio Page (/maktab/:slug)
 */
export function PublicPortfolioPage({ slug }: { slug: string }) {
  const [data, setData] = useState<PortfolioPayload | null>(null);
  const [yearId, setYearId] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const query = yearId ? `?academicYearId=${encodeURIComponent(yearId)}` : '';
    apiRequest<PortfolioPayload>(`/api/public/portfolio/${encodeURIComponent(slug)}${query}`)
      .then((res) => {
        setData(res);
        if (!yearId) setYearId(res.activeYearId);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Portfolio yuklanmadi.');
      })
      .finally(() => setLoading(false));
  }, [slug, yearId]);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="h-16 bg-white border-b border-[#E2E8F0] px-6 flex items-center justify-between no-print">
        <div className="flex items-center gap-3">
          <Wordmark />
          <span className="hidden sm:inline-block h-5 w-px bg-[#E2E8F0]" />
          <div className="hidden sm:flex items-center gap-2">
            <img
              src="/assets/aistudio/eco-schools_logo_860c4fde.png"
              alt="Eco-Schools Uzbekistan"
              className="h-8 w-8 object-contain"
            />
            <span className="text-xs font-semibold text-[#64748B]">Eco-Schools Uzbekistan</span>
          </div>
        </div>
        <a
          href="/"
          className="text-xs font-semibold text-[#14532D] hover:underline"
        >
          Platformaga kirish
        </a>
      </header>
      <main className="max-w-5xl mx-auto p-4 sm:p-8">
        {loading ? (
          <Card className="p-12 text-center text-sm text-[#64748B]">
            Portfolio yuklanmoqda...
          </Card>
        ) : error || !data ? (
          <Card className="p-12 text-center space-y-3">
            <h1 className="text-lg font-bold text-[#0F172A]">Portfolio mavjud emas</h1>
            <p className="text-sm text-[#64748B]">{error}</p>
            <a href="/" className="inline-block text-xs font-semibold text-[#14532D] hover:underline">
              Bosh sahifaga qaytish
            </a>
          </Card>
        ) : (
          <PortfolioRenderer
            data={data}
            selectedYearId={yearId || data.activeYearId}
            onYearChange={setYearId}
          />
        )}
      </main>
    </div>
  );
}
