import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Building2,
  Check,
  Copy,
  FileText,
  KeyRound,
  LayoutGrid,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Table2,
  UserPlus,
} from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest, createAdminUser, updateAdminUser } from '../../lib/api';
import { calculateSchoolOverallProgress } from '../../utils/calculations';
import {
  ECO_STEPS,
  STEP_STATUS_META,
  TASK_STATUS_META,
  daysBetween,
  formatNumberUz,
  formatUzDate,
} from '../../utils/uzbek';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Label,
  Modal,
  SafeImage,
  Select,
  StatusText,
  Textarea,
} from '../ui/primitives';
import { SevenStepsModule } from '../steps/SevenStepsModule';
import { EnvironmentalAuditModule } from '../audit/EnvironmentalAuditModule';
import { SchoolPortfolioModule } from '../portfolio/SchoolPortfolioView';

type SchoolTab =
  | 'umumiy'
  | 'portfolio'
  | '7-qadam'
  | 'audit'
  | 'vazifalar'
  | 'faoliyat'
  | 'hujjatlar'
  | 'izohlar';

interface SchoolsModuleProps {
  state: WorkspaceState;
  selectedYearId: string;
  onSelectYear: (id: string) => void;
  initialSchoolId?: string | null;
  initialTab?: string | null;
  onRefresh: () => Promise<void>;
}

export function SchoolsModule({
  state,
  selectedYearId,
  onSelectYear,
  initialSchoolId,
  initialTab,
  onRefresh,
}: SchoolsModuleProps) {
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(
    initialSchoolId || (state.user.role === 'coordinator' ? state.schools[0]?.id || null : null)
  );
  const [activeTab, setActiveTab] = useState<SchoolTab>(
    (initialTab as SchoolTab) || 'umumiy'
  );

  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [progressFilter, setProgressFilter] = useState('all');
  const [activityFilter, setActivityFilter] = useState('all');

  // Create/Edit School Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDistrict, setNewDistrict] = useState(state.districts[0]?.id || '');
  const [newAddress, setNewAddress] = useState('');
  const [newStudents, setNewStudents] = useState('');
  const [newHasDormitory, setNewHasDormitory] = useState(false);
  const [newTechLevel, setNewTechLevel] = useState<'orta' | 'texnik_taminlangan'>('texnik_taminlangan');
  const [newShiftsCount, setNewShiftsCount] = useState<1 | 2>(1);
  const [newCoord, setNewCoord] = useState('');
  const [newCoordLogin, setNewCoordLogin] = useState('');
  const [newCoordPass, setNewCoordPass] = useState('');
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<string | null>(null);

  // School Profile Admin Credentials Modal & Receipt
  const [credModalOpen, setCredModalOpen] = useState(false);
  const [credMode, setCredMode] = useState<'create' | 'reset'>('create');
  const [credUserId, setCredUserId] = useState<string | null>(null);
  const [credFullName, setCredFullName] = useState('');
  const [credLogin, setCredLogin] = useState('');
  const [credPass, setCredPass] = useState('');
  const [credErr, setCredErr] = useState<string | null>(null);
  const [issuedCred, setIssuedCred] = useState<{
    schoolName: string;
    login: string;
    password: string;
  } | null>(null);
  const [copiedCred, setCopiedCred] = useState(false);

  // Edit current school general info
  const [editInfoOpen, setEditInfoOpen] = useState(false);
  const [editAddress, setEditAddress] = useState('');
  const [editCoord, setEditCoord] = useState('');
  const [editStudents, setEditStudents] = useState('');
  const [editHasDormitory, setEditHasDormitory] = useState(false);
  const [editTechLevel, setEditTechLevel] = useState<'orta' | 'texnik_taminlangan'>('texnik_taminlangan');
  const [editShiftsCount, setEditShiftsCount] = useState<1 | 2>(1);
  const [editIntro, setEditIntro] = useState('');

  const isAdmin = state.user.role === 'administrator';

  function makeRandomPass(len = 10) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
    let out = '';
    for (let i = 0; i < len; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  const enrichedSchools = useMemo(() => {
    return state.schools
      .filter((s) => !s.archived)
      .map((s) => {
        const district = state.districts.find((d) => d.id === s.districtId);
        const progress = calculateSchoolOverallProgress(
          s.id,
          selectedYearId,
          state.stepSubmissions,
          state.stepRequirements
        );
        const subs = state.stepSubmissions.filter(
          (x) => x.schoolId === s.id && x.academicYearId === selectedYearId
        );
        const pendingCount = subs.filter((x) => x.status === 'tekshiruvda').length;
        const revisionCount = subs.filter((x) => x.status === 'tuzatish_kerak').length;
        const inactiveDays = daysBetween(s.lastActivityAt);
        const isActive = inactiveDays < state.alertSettings.inactivityDaysThreshold;

        return {
          school: s,
          districtName: district?.name || '',
          progress,
          subs,
          pendingCount,
          revisionCount,
          isActive,
        };
      })
      .filter((item) => {
        if (
          search.trim() &&
          !item.school.name.toLowerCase().includes(search.toLowerCase()) &&
          !item.districtName.toLowerCase().includes(search.toLowerCase())
        ) {
          return false;
        }
        if (districtFilter !== 'all' && item.school.districtId !== districtFilter) return false;
        if (progressFilter === 'low' && item.progress.overallPercent > 30) return false;
        if (
          progressFilter === 'mid' &&
          (item.progress.overallPercent <= 30 || item.progress.overallPercent > 70)
        ) {
          return false;
        }
        if (progressFilter === 'high' && item.progress.overallPercent <= 70) return false;
        if (activityFilter === 'active' && !item.isActive) return false;
        if (activityFilter === 'inactive' && item.isActive) return false;
        return true;
      });
  }, [
    activityFilter,
    districtFilter,
    progressFilter,
    search,
    selectedYearId,
    state.alertSettings.inactivityDaysThreshold,
    state.districts,
    state.schools,
    state.stepRequirements,
    state.stepSubmissions,
  ]);

  const currentItem = enrichedSchools.find((x) => x.school.id === selectedSchoolId) ||
    (selectedSchoolId
      ? (() => {
          const s = state.schools.find((x) => x.id === selectedSchoolId);
          if (!s) return null;
          return {
            school: s,
            districtName: state.districts.find((d) => d.id === s.districtId)?.name || '',
            progress: calculateSchoolOverallProgress(
              s.id,
              selectedYearId,
              state.stepSubmissions,
              state.stepRequirements
            ),
            subs: state.stepSubmissions.filter(
              (x) => x.schoolId === s.id && x.academicYearId === selectedYearId
            ),
            pendingCount: 0,
            revisionCount: 0,
            isActive: true,
          };
        })()
      : null);

  async function createSchool(e: React.FormEvent) {
    e.preventDefault();
    setCreateErr(null);
    try {
      const res = await apiRequest<{
        school: { name: string };
        coordinatorUser?: { email: string } | null;
      }>('/api/schools', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          districtId: newDistrict,
          address: newAddress,
          studentCount: newStudents ? Number(newStudents) : null,
          hasDormitory: newHasDormitory,
          techLevel: newTechLevel,
          shiftsCount: newShiftsCount,
          coordinatorName: newCoord || 'Maktab koordinatori',
          coordinatorLogin: newCoordLogin.trim() || undefined,
          coordinatorPassword: newCoordPass || undefined,
        }),
      });
      if (res.coordinatorUser && newCoordPass) {
        setIssuedCred({
          schoolName: res.school.name,
          login: res.coordinatorUser.email,
          password: newCoordPass,
        });
        setCopiedCred(false);
      }
      setNewName('');
      setNewAddress('');
      setNewStudents('');
      setNewHasDormitory(false);
      setNewTechLevel('texnik_taminlangan');
      setNewShiftsCount(1);
      setNewCoord('');
      setNewCoordLogin('');
      setNewCoordPass('');
      setCreateOpen(false);
      await onRefresh();
    } catch (err) {
      setCreateErr(err instanceof Error ? err.message : 'Maktab qo‘shishda xatolik.');
    }
  }

  async function archiveSchool(id: string) {
    await apiRequest(`/api/schools/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ archived: true }),
    });
    if (selectedSchoolId === id) setSelectedSchoolId(null);
    await onRefresh();
  }

  function openEditCurrent() {
    if (!currentItem) return;
    setEditAddress(currentItem.school.address);
    setEditCoord(currentItem.school.coordinatorName);
    setEditStudents(
      currentItem.school.studentCount != null ? String(currentItem.school.studentCount) : ''
    );
    setEditHasDormitory(Boolean(currentItem.school.hasDormitory));
    setEditTechLevel(
      currentItem.school.techLevel === 'orta' ? 'orta' : 'texnik_taminlangan'
    );
    setEditShiftsCount(currentItem.school.shiftsCount === 2 ? 2 : 1);
    setEditIntro(currentItem.school.intro);
    setEditInfoOpen(true);
  }

  async function saveEditCurrent(e: React.FormEvent) {
    e.preventDefault();
    if (!currentItem) return;
    await apiRequest(`/api/schools/${currentItem.school.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        address: editAddress,
        coordinatorName: editCoord,
        studentCount: editStudents ? Number(editStudents) : null,
        hasDormitory: editHasDormitory,
        techLevel: editTechLevel,
        shiftsCount: editShiftsCount,
        intro: editIntro,
      }),
    });
    setEditInfoOpen(false);
    await onRefresh();
  }

  // ============================================================================
  // INDIVIDUAL SCHOOL PROFILE VIEW
  // ============================================================================
  if (currentItem) {
    const s = currentItem.school;
    const schoolTasks = state.taskAssignments
      .filter((ta) => ta.schoolId === s.id)
      .map((ta) => ({
        assignment: ta,
        task: state.tasks.find((t) => t.id === ta.taskId),
      }))
      .filter((x) => x.task);

    const schoolLogs = state.activityLogs.filter((l) => l.schoolId === s.id);
    const schoolDocs = [
      ...state.stepSubmissions
        .filter((sub) => sub.schoolId === s.id)
        .flatMap((sub) =>
          sub.attachments.map((att) => ({
            ...att,
            source: `${sub.stepNumber}-qadam`,
          }))
        ),
      ...state.taskAssignments
        .filter((ta) => ta.schoolId === s.id)
        .flatMap((ta) =>
          ta.attachments.map((att) => ({
            ...att,
            source: 'Vazifa topshirig‘i',
          }))
        ),
    ];

    const mentorComments = [
      ...state.stepSubmissions
        .filter((sub) => sub.schoolId === s.id)
        .flatMap((sub) =>
          sub.comments
            .filter((c) => c.authorRole !== 'coordinator')
            .map((c) => ({
              id: c.id,
              source: `${sub.stepNumber}-qadam`,
              author: c.authorName,
              text: c.text,
              date: c.createdAt,
            }))
        ),
      ...state.taskAssignments
        .filter((ta) => ta.schoolId === s.id && ta.mentorFeedback)
        .map((ta) => ({
          id: `fb-${ta.id}`,
          source: state.tasks.find((t) => t.id === ta.taskId)?.title || 'Vazifa',
          author: 'Mentor izohi',
          text: ta.mentorFeedback,
          date: ta.updatedAt,
        })),
    ];

    const tabs: Array<{ id: SchoolTab; label: string }> = [
      { id: 'umumiy', label: 'Umumiy ma’lumot' },
      { id: 'portfolio', label: 'Portfolio' },
      { id: '7-qadam', label: '7 qadam' },
      { id: 'audit', label: 'Ekologik audit' },
      { id: 'vazifalar', label: 'Vazifalar' },
      { id: 'faoliyat', label: 'Faoliyat tarixi' },
      { id: 'hujjatlar', label: 'Hujjatlar' },
      { id: 'izohlar', label: 'Mentor izohlari' },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {state.user.role !== 'coordinator' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedSchoolId(null)}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Maktablar
              </Button>
            )}
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">{s.name}</h1>
              <p className="text-xs text-[#64748B]">
                {currentItem.districtName} · Ichki platforma jarayoni:{' '}
                <strong className="text-[#14532D] tabular-nums">
                  {currentItem.progress.overallPercent}%
                </strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={openEditCurrent}>
              Ma’lumotlarni tahrirlash
            </Button>
            {isAdmin && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setArchiveTarget(s.id)}
              >
                <Archive className="w-3.5 h-3.5" />
                Arxivlash
              </Button>
            )}
          </div>
        </div>

        {/* School Profile Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-[#E2E8F0]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-xl whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === t.id
                  ? 'bg-white text-[#14532D] border border-b-white border-[#E2E8F0] -mb-px'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === 'umumiy' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="overflow-hidden lg:col-span-2">
              <SafeImage
                src={s.coverImage}
                alt={s.name}
                className="w-full h-56 object-cover"
              />
              <div className="p-6 space-y-4">
                <h2 className="text-base font-bold text-[#0F172A]">Maktab haqida</h2>
                <p className="text-sm text-[#64748B] leading-relaxed">{s.intro}</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-3 border-t border-[#E2E8F0] text-xs">
                  <div>
                    <div className="text-[#64748B]">Tuman / Shahar</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">
                      {currentItem.districtName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Koordinator</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">
                      {s.coordinatorName}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">O‘quvchilar soni</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5 tabular-nums">
                      {s.studentCount ? `${formatNumberUz(s.studentCount)} nafar` : 'Kiritilmagan'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Maktab turi</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">
                      {s.hasDormitory ? 'Yotoqxonasi bor' : 'Kunduzgi maktab'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">Texnik ta’minlanganlik</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">
                      {s.techLevel === 'orta' ? 'O‘rta darajadagi' : 'Texnik ta’minlangan'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#64748B]">O‘quv smenasi</div>
                    <div className="font-semibold text-[#0F172A] mt-0.5">
                      {s.shiftsCount === 2 ? '2 smenalik' : '1 smenalik'}
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            <div className="space-y-6">
              <Card className="p-5 space-y-4">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  7 qadam holati
                </h3>
                <div className="space-y-2.5">
                  {ECO_STEPS.map((step) => {
                    const sub = currentItem.subs.find((x) => x.stepNumber === step.stepNumber);
                    const status = sub?.status || 'boshlanmagan';
                    const meta = STEP_STATUS_META[status];
                    const pct = currentItem.progress.stepPercents[step.stepNumber] ?? 0;
                    return (
                      <div key={step.stepNumber} className="flex items-center justify-between text-xs">
                        <span className="text-[#0F172A] truncate pr-2">
                          {step.stepNumber}. {step.shortTitle}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="tabular-nums font-semibold">{pct}%</span>
                          <span className={`px-2 py-0.5 rounded ${meta.bg} ${meta.text}`}>
                            {meta.label}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              {isAdmin && (
                <Card className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#10B981]" />
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        Maktab kirish hisobi
                      </h3>
                    </div>
                  </div>
                  {(() => {
                    const schoolUsers = state.users.filter((u) => u.schoolId === s.id);
                    return schoolUsers.length === 0 ? (
                      <div className="space-y-2.5">
                        <p className="text-xs text-[#64748B]">
                          Bu maktab uchun hali koordinator login va paroli yaratilmagan.
                        </p>
                        <Button
                          size="sm"
                          onClick={() => {
                            setCredMode('create');
                            setCredUserId(null);
                            setCredFullName(`Maktab koordinatori — ${s.name}`);
                            setCredLogin(`${s.slug.replace(/[^a-z0-9]/gi, '')}@greennavoiy.uz`);
                            setCredPass(makeRandomPass(10));
                            setCredErr(null);
                            setCredModalOpen(true);
                          }}
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          Login-parol yaratish
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {schoolUsers.map((u) => (
                          <div
                            key={u.id}
                            className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-1.5 text-xs"
                          >
                            <div className="font-semibold text-[#0F172A]">{u.fullName}</div>
                            <div className="font-mono text-[#64748B]">Login: {u.email}</div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setCredMode('reset');
                                setCredUserId(u.id);
                                setCredFullName(u.fullName);
                                setCredLogin(u.email);
                                setCredPass(makeRandomPass(10));
                                setCredErr(null);
                                setCredModalOpen(true);
                              }}
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              Parolni yangilash
                            </Button>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                  {issuedCred && issuedCred.schoolName === s.name && (
                    <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#10B981] text-xs space-y-1.5">
                      <div className="font-bold text-[#14532D]">Yangi kirish ma’lumotlari:</div>
                      <div className="font-mono text-[#0F172A]">
                        Login: <strong>{issuedCred.login}</strong>
                        <br />
                        Parol: <strong>{issuedCred.password}</strong>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(
                            `Login: ${issuedCred.login}\nParol: ${issuedCred.password}`
                          );
                          setCopiedCred(true);
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#14532D] hover:underline cursor-pointer"
                      >
                        {copiedCred ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedCred ? 'Nusxalandi' : 'Nusxalash'}
                      </button>
                    </div>
                  )}
                </Card>
              )}
            </div>
          </div>
        )}

        {activeTab === 'portfolio' && (
          <SchoolPortfolioModule
            state={state}
            selectedYearId={selectedYearId}
            schoolId={s.id}
            onRefresh={onRefresh}
          />
        )}

        {activeTab === '7-qadam' && (
          <SevenStepsModule
            state={state}
            selectedYearId={selectedYearId}
            fixedSchoolId={s.id}
            onRefresh={onRefresh}
          />
        )}

        {activeTab === 'audit' && (
          <EnvironmentalAuditModule
            state={state}
            selectedYearId={selectedYearId}
            fixedSchoolId={s.id}
            onRefresh={onRefresh}
          />
        )}

        {activeTab === 'vazifalar' && (
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-4">
              Maktabga biriktirilgan vazifalar
            </h3>
            {schoolTasks.length === 0 ? (
              <p className="text-xs text-[#64748B]">Vazifalar mavjud emas.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {schoolTasks.map(({ assignment, task }) => {
                  if (!task) return null;
                  const meta = TASK_STATUS_META[assignment.status];
                  return (
                    <div key={assignment.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-[#0F172A]">{task.title}</div>
                        <div className="text-xs text-[#64748B]">
                          {task.stepNumber}-qadam · Muddat: {formatUzDate(assignment.deadlineOverride || task.deadline)}
                        </div>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-md text-xs font-medium border ${meta.bg} ${meta.text} ${meta.border}`}>
                        {meta.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        )}

        {activeTab === 'faoliyat' && (
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-4">Faoliyat tarixi</h3>
            {schoolLogs.length === 0 ? (
              <p className="text-xs text-[#64748B]">Faoliyat tarixi yozuvlari yo‘q.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {schoolLogs.map((l) => (
                  <div key={l.id} className="py-3 flex justify-between gap-3 text-xs">
                    <div>
                      <span className="font-semibold text-[#0F172A]">{l.actorName}</span>
                      <span className="text-[#64748B] ml-2">— {l.action}</span>
                    </div>
                    <span className="text-[#64748B] shrink-0">{formatUzDate(l.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {activeTab === 'hujjatlar' && (
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-4">Yuklangan hujjatlar</h3>
            {schoolDocs.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="Hujjatlar yuklanmagan"
                description="7 qadam va vazifalar bo‘limlarida yuklangan fayllar shu yerda jamlanadi."
              />
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {schoolDocs.map((d) => (
                  <div key={d.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-[#0F172A]">{d.name}</div>
                      <div className="text-[#64748B]">{d.source} · {formatUzDate(d.uploadedAt)}</div>
                    </div>
                    <a
                      href={d.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#14532D] hover:underline"
                    >
                      Yuklab olish
                    </a>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {activeTab === 'izohlar' && (
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-[#0F172A] mb-4">Mentor izohlari</h3>
            {mentorComments.length === 0 ? (
              <EmptyState
                icon={MessageSquare}
                title="Mentor izohlari mavjud emas"
                description="Mentorlar tomonidan qoldirilgan fikr va tavsiyalar shu yerda ko‘rinadi."
              />
            ) : (
              <div className="space-y-3">
                {mentorComments.map((c) => (
                  <div key={c.id} className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs">
                    <div className="flex justify-between font-semibold text-[#0F172A]">
                      <span>{c.source} · {c.author}</span>
                      <span className="text-[#64748B] font-normal">{formatUzDate(c.date)}</span>
                    </div>
                    <p className="text-[#64748B] mt-1">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        <Modal open={editInfoOpen} onClose={() => setEditInfoOpen(false)} title="Maktab ma’lumotlarini tahrirlash">
          <form onSubmit={saveEditCurrent} className="space-y-3">
            <div>
              <Label>Manzil</Label>
              <Input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Koordinator</Label>
                <Input value={editCoord} onChange={(e) => setEditCoord(e.target.value)} />
              </div>
              <div>
                <Label>O‘quvchilar soni</Label>
                <Input type="number" min={1} value={editStudents} onChange={(e) => setEditStudents(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Texnik ta’minlanganlik</Label>
                <Select
                  className="w-full"
                  value={editTechLevel}
                  onChange={(e) => setEditTechLevel(e.target.value as 'orta' | 'texnik_taminlangan')}
                >
                  <option value="texnik_taminlangan">Texnik ta’minlangan</option>
                  <option value="orta">O‘rta darajadagi</option>
                </Select>
              </div>
              <div>
                <Label>O‘quv smenasi</Label>
                <Select
                  className="w-full"
                  value={editShiftsCount}
                  onChange={(e) => setEditShiftsCount(Number(e.target.value) === 2 ? 2 : 1)}
                >
                  <option value={1}>1 smenalik</option>
                  <option value={2}>2 smenalik</option>
                </Select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
              <input
                type="checkbox"
                checked={editHasDormitory}
                onChange={(e) => setEditHasDormitory(e.target.checked)}
              />
              Yotoqxonasi bor ta’lim muassasasi (internat)
            </label>
            <div>
              <Label>Maktab haqida qisqacha</Label>
              <Textarea rows={3} value={editIntro} onChange={(e) => setEditIntro(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setEditInfoOpen(false)}>Bekor qilish</Button>
              <Button type="submit">Saqlash</Button>
            </div>
          </form>
        </Modal>

        <Modal
          open={credModalOpen}
          onClose={() => setCredModalOpen(false)}
          title={
            credMode === 'create'
              ? `${s.name} uchun login-parol yaratish`
              : `${s.name} koordinatori parolini yangilash`
          }
          maxWidth="max-w-md"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCredErr(null);
              try {
                if (credMode === 'create') {
                  await createAdminUser({
                    fullName: credFullName,
                    email: credLogin,
                    password: credPass,
                    role: 'coordinator',
                    schoolId: s.id,
                  });
                } else if (credUserId) {
                  await updateAdminUser(credUserId, { newPassword: credPass });
                }
                setIssuedCred({
                  schoolName: s.name,
                  login: credLogin,
                  password: credPass,
                });
                setCopiedCred(false);
                setCredModalOpen(false);
                await onRefresh();
              } catch (err) {
                setCredErr(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
              }
            }}
            className="space-y-3"
          >
            {credErr && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">{credErr}</div>
            )}
            {credMode === 'create' && (
              <>
                <div>
                  <Label>Koordinator F.I.Sh.</Label>
                  <Input
                    required
                    value={credFullName}
                    onChange={(e) => setCredFullName(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Login / Elektron pochta</Label>
                  <Input
                    required
                    minLength={3}
                    value={credLogin}
                    onChange={(e) => setCredLogin(e.target.value)}
                  />
                </div>
              </>
            )}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <Label className="mb-0">Parol</Label>
                <button
                  type="button"
                  onClick={() => setCredPass(makeRandomPass(10))}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Avto-parol
                </button>
              </div>
              <Input
                required
                minLength={6}
                value={credPass}
                onChange={(e) => setCredPass(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setCredModalOpen(false)}>
                Bekor qilish
              </Button>
              <Button type="submit">Saqlash</Button>
            </div>
          </form>
        </Modal>

        <ConfirmDialog
          open={archiveTarget !== null}
          onClose={() => setArchiveTarget(null)}
          onConfirm={() => archiveTarget && archiveSchool(archiveTarget)}
          title="Maktabni arxivlash"
          message="Ushbu maktabni faol ro‘yxatdan arxivga o‘tkazishni tasdiqlaysizmi?"
        />
      </div>
    );
  }

  // ============================================================================
  // SEARCHABLE SCHOOL DIRECTORY (CARD + TABLE VIEWS)
  // ============================================================================
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Maktablar</h1>
          <p className="text-xs text-[#64748B] mt-1">
            {enrichedSchools.length} ta maktab · Navoiy viloyati Eko-Maktablar tarmog‘i
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('card')}
              aria-label="Kartochka ko‘rinishi"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'card' ? 'bg-white shadow-xs' : 'text-[#64748B]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="Jadval ko‘rinishi"
              className={`p-1.5 rounded-lg cursor-pointer ${
                viewMode === 'table' ? 'bg-white shadow-xs' : 'text-[#64748B]'
              }`}
            >
              <Table2 className="w-4 h-4" />
            </button>
          </div>
          {isAdmin && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="w-3.5 h-3.5" />
              Maktab qo‘shish
            </Button>
          )}
        </div>
      </div>

      {issuedCred && (
        <Card className="p-4 bg-[#ECFDF5] border-[#10B981] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <span className="font-bold text-[#14532D]">
              {issuedCred.schoolName} uchun kirish ma’lumotlari yaratildi:
            </span>{' '}
            <span className="font-mono text-[#0F172A]">
              Login: <strong>{issuedCred.login}</strong> · Parol:{' '}
              <strong>{issuedCred.password}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => {
                navigator.clipboard?.writeText(
                  `Login: ${issuedCred.login}\nParol: ${issuedCred.password}`
                );
                setCopiedCred(true);
              }}
            >
              {copiedCred ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCred ? 'Nusxalandi' : 'Nusxalash'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setIssuedCred(null)}>
              Yopish
            </Button>
          </div>
        </Card>
      )}

      {/* Filters */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Maktab nomi yoki tuman bo‘yicha qidirish..."
            className="pl-9 h-9 text-xs"
          />
        </div>
        <Select
          aria-label="Tuman filtri"
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">Barcha tumanlar</option>
          {state.districts.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </Select>
        <Select
          aria-label="Jarayon filtri"
          value={progressFilter}
          onChange={(e) => setProgressFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">Barcha darajalar</option>
          <option value="high">71–100%</option>
          <option value="mid">31–70%</option>
          <option value="low">0–30%</option>
        </Select>
        <Select
          aria-label="Faollik filtri"
          value={activityFilter}
          onChange={(e) => setActivityFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">Barcha holatlar</option>
          <option value="active">Faol</option>
          <option value="inactive">Nofaol</option>
        </Select>
        <Select
          aria-label="O‘quv yili"
          value={selectedYearId}
          onChange={(e) => onSelectYear(e.target.value)}
          className="h-9 text-xs"
        >
          {state.academicYears.map((y) => (
            <option key={y.id} value={y.id}>{y.label}</option>
          ))}
        </Select>
      </Card>

      {enrichedSchools.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Maktab topilmadi"
          description="Qidiruv so‘rovi yoki filtrlarni o‘zgartirib ko‘ring."
        />
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {enrichedSchools.map(({ school, districtName, progress, pendingCount, revisionCount, isActive }) => (
            <Card key={school.id} className="overflow-hidden flex flex-col justify-between">
              <div>
                <div className="relative h-36">
                  <SafeImage
                    src={school.coverImage}
                    alt={school.name}
                    className="w-full h-full object-cover"
                  />
                  <div
                    className="absolute -bottom-5 left-4 h-11 w-11 rounded-xl flex items-center justify-center text-white font-bold text-sm border-2 border-white shadow-xs"
                    style={{ backgroundColor: school.logoColor }}
                  >
                    {school.logoShort}
                  </div>
                </div>

                <div className="pt-7 px-5 pb-4 space-y-3">
                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedSchoolId(school.id)}
                      className="text-left text-base font-bold text-[#0F172A] hover:text-[#14532D] cursor-pointer"
                    >
                      {school.name}
                    </button>
                    <div className="text-xs text-[#64748B] mt-0.5">
                      {districtName} · {school.coordinatorName}
                    </div>
                  </div>

                  {/* 7-step progress indicator */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-[#64748B]">Ichki jarayon</span>
                      <span className="font-bold text-[#14532D] tabular-nums">
                        {progress.overallPercent}%
                      </span>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {ECO_STEPS.map((st) => {
                        const pct = progress.stepPercents[st.stepNumber] ?? 0;
                        return (
                          <div
                            key={st.stepNumber}
                            title={`${st.stepNumber}-qadam: ${pct}%`}
                            className={`h-2 rounded-sm ${
                              pct === 100
                                ? 'bg-[#10B981]'
                                : pct > 0
                                ? 'bg-blue-400'
                                : 'bg-slate-200'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[#64748B] pt-1">
                    <span>So‘nggi faollik: {formatUzDate(school.lastActivityAt)}</span>
                    <StatusText
                      label={
                        pendingCount > 0
                          ? `${pendingCount} tekshiruvda`
                          : revisionCount > 0
                          ? 'Tuzatish kerak'
                          : isActive
                          ? 'Faol'
                          : 'Nofaol'
                      }
                      tone={
                        pendingCount > 0
                          ? 'amber'
                          : revisionCount > 0
                          ? 'rose'
                          : isActive
                          ? 'emerald'
                          : 'neutral'
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-[#E2E8F0] bg-slate-50/40 flex items-center justify-between">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSelectedSchoolId(school.id);
                    setActiveTab('umumiy');
                  }}
                >
                  Profilni ochish
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSchoolId(school.id);
                    setActiveTab('audit');
                  }}
                  className="text-xs font-semibold text-[#14532D] hover:underline cursor-pointer"
                >
                  Audit ko‘rish
                </button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card className="p-4 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-[#E2E8F0] text-[#64748B]">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Maktab</th>
                <th className="py-2.5 px-3 font-semibold">Tuman</th>
                <th className="py-2.5 px-3 font-semibold">Koordinator</th>
                <th className="py-2.5 px-3 font-semibold text-right">Jarayon</th>
                <th className="py-2.5 px-3 font-semibold">So‘nggi faollik</th>
                <th className="py-2.5 pl-3 text-right font-semibold">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {enrichedSchools.map(({ school, districtName, progress }) => (
                <tr key={school.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 font-semibold text-[#0F172A]">{school.name}</td>
                  <td className="py-3 px-3 text-[#64748B]">{districtName}</td>
                  <td className="py-3 px-3 text-[#64748B]">{school.coordinatorName}</td>
                  <td className="py-3 px-3 text-right font-bold text-[#14532D] tabular-nums">
                    {progress.overallPercent}%
                  </td>
                  <td className="py-3 px-3 text-[#64748B]">{formatUzDate(school.lastActivityAt)}</td>
                  <td className="py-3 pl-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedSchoolId(school.id)}
                    >
                      Ochish
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Modal: Create School (Admin) */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Yangi maktab qo‘shish">
        <form onSubmit={createSchool} className="space-y-3">
          {createErr && (
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">{createErr}</div>
          )}
          <div>
            <Label>Maktab nomi</Label>
            <Input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Masalan: Navoiy shahar 12-maktab"
            />
          </div>
          <div>
            <Label>Tuman / Shahar</Label>
            <Select className="w-full" value={newDistrict} onChange={(e) => setNewDistrict(e.target.value)}>
              {state.districts.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Manzil</Label>
            <Input value={newAddress} onChange={(e) => setNewAddress(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>O‘quvchilar soni</Label>
              <Input type="number" min={1} value={newStudents} onChange={(e) => setNewStudents(e.target.value)} />
            </div>
            <div>
              <Label>Koordinator F.I.Sh.</Label>
              <Input value={newCoord} onChange={(e) => setNewCoord(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Texnik ta’minlanganlik</Label>
              <Select
                className="w-full"
                value={newTechLevel}
                onChange={(e) => setNewTechLevel(e.target.value as 'orta' | 'texnik_taminlangan')}
              >
                <option value="texnik_taminlangan">Texnik ta’minlangan</option>
                <option value="orta">O‘rta darajadagi</option>
              </Select>
            </div>
            <div>
              <Label>O‘quv smenasi</Label>
              <Select
                className="w-full"
                value={newShiftsCount}
                onChange={(e) => setNewShiftsCount(Number(e.target.value) === 2 ? 2 : 1)}
              >
                <option value={1}>1 smenalik</option>
                <option value={2}>2 smenalik</option>
              </Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={newHasDormitory}
              onChange={(e) => setNewHasDormitory(e.target.checked)}
            />
            Yotoqxonasi bor ta’lim muassasasi (internat)
          </label>

          <div className="pt-3 border-t border-[#E2E8F0] space-y-2.5">
            <div className="text-xs font-semibold text-[#14532D]">
              Koordinator uchun kirish login va paroli (ixtiyoriy)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label>Login / Email</Label>
                <Input
                  value={newCoordLogin}
                  onChange={(e) => setNewCoordLogin(e.target.value)}
                  placeholder="Masalan: navoiy12@greennavoiy.uz"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <Label className="mb-0">Parol</Label>
                  <button
                    type="button"
                    onClick={() => setNewCoordPass(makeRandomPass(10))}
                    className="text-[11px] font-semibold text-[#14532D] hover:underline cursor-pointer"
                  >
                    Avto-parol
                  </button>
                </div>
                <Input
                  value={newCoordPass}
                  onChange={(e) => setNewCoordPass(e.target.value)}
                  placeholder="Kamida 6 ta belgi"
                  className="font-mono"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Yaratish</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
