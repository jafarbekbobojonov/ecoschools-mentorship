import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  Kanban,
  LayoutGrid,
  MessageSquare,
  Plus,
  Send,
  Table2,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest, uploadFile } from '../../lib/api';
import type { ActionPlanStatus, StepStatus, UploadedAttachment } from '../../types/domain';
import {
  calculateMonitoringAchievement,
  calculateSchoolOverallProgress,
  calculateStepCompletion,
} from '../../utils/calculations';
import {
  ACTION_PLAN_STATUS_META,
  ECO_STEPS,
  STEP_STATUS_META,
  formatUzDate,
} from '../../utils/uzbek';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  SafeImage,
  Select,
  StatusText,
  Textarea,
} from '../ui/primitives';
import { EnvironmentalAuditModule } from '../audit/EnvironmentalAuditModule';

interface SevenStepsModuleProps {
  state: WorkspaceState;
  selectedYearId: string;
  fixedSchoolId?: string;
  initialStep?: number | null;
  onRefresh: () => Promise<void>;
}

export function SevenStepsModule({
  state,
  selectedYearId,
  fixedSchoolId,
  initialStep,
  onRefresh,
}: SevenStepsModuleProps) {
  const activeSchools = useMemo(
    () => state.schools.filter((s) => !s.archived),
    [state.schools]
  );

  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(
    fixedSchoolId || activeSchools[0]?.id || ''
  );
  const currentSchoolId = fixedSchoolId || selectedSchoolId || activeSchools[0]?.id || '';
  const currentSchool = activeSchools.find((s) => s.id === currentSchoolId);

  // For mentors/admins without fixedSchoolId, show overview matrix toggle
  const [viewMode, setViewMode] = useState<'matrix' | 'detail'>(
    fixedSchoolId || initialStep || state.user.role === 'coordinator' ? 'detail' : 'matrix'
  );
  const [activeStep, setActiveStep] = useState<number>(initialStep || 1);

  const isMentorOrAdmin =
    state.user.role === 'mentor' || state.user.role === 'administrator';

  const currentSub = useMemo(
    () =>
      state.stepSubmissions.find(
        (s) =>
          s.schoolId === currentSchoolId &&
          s.academicYearId === selectedYearId &&
          s.stepNumber === activeStep
      ),
    [activeStep, currentSchoolId, selectedYearId, state.stepSubmissions]
  );

  const stepRequirements = useMemo(
    () =>
      state.stepRequirements.filter(
        (r) => r.stepNumber === activeStep && r.academicYearId === selectedYearId
      ),
    [activeStep, selectedYearId, state.stepRequirements]
  );

  const schoolProgress = useMemo(
    () =>
      calculateSchoolOverallProgress(
        currentSchoolId,
        selectedYearId,
        state.stepSubmissions,
        state.stepRequirements
      ),
    [currentSchoolId, selectedYearId, state.stepSubmissions, state.stepRequirements]
  );

  // Submission notes & comment state
  const [notesDraft, setNotesDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [newReqTitle, setNewReqTitle] = useState('');
  const [newReqDesc, setNewReqDesc] = useState('');
  const [newReqDeadline, setNewReqDeadline] = useState('2026-12-20');

  // Step 1 modals
  const [memberModal, setMemberModal] = useState(false);
  const [memName, setMemName] = useState('');
  const [memGrade, setMemGrade] = useState('10-sinf');
  const [memPos, setMemPos] = useState('');
  const [memResp, setMemResp] = useState('');
  const [meetingModal, setMeetingModal] = useState(false);
  const [meetTitle, setMeetTitle] = useState('');
  const [meetDate, setMeetDate] = useState('2026-12-01');
  const [meetMinutes, setMeetMinutes] = useState('');
  const [meetAttendees, setMeetAttendees] = useState('15');

  // Step 3 Action Plans view & modal
  const [apView, setApView] = useState<'table' | 'kanban' | 'card'>('card');
  const [apModal, setApModal] = useState(false);
  const [apTitle, setApTitle] = useState('');
  const [apProblem, setApProblem] = useState('');
  const [apCategory, setApCategory] = useState('Suv');
  const [apBaseline, setApBaseline] = useState('');
  const [apTarget, setApTarget] = useState('');
  const [apResp, setApResp] = useState('');
  const [apDeadline, setApDeadline] = useState('2027-02-01');
  const [apActivities, setApActivities] = useState('');
  const [apResources, setApResources] = useState('');

  // Step 4 Monitoring modal
  const [monModal, setMonModal] = useState(false);
  const [monName, setMonName] = useState('');
  const [monUnit, setMonUnit] = useState('litr');
  const [monDir, setMonDir] = useState<'kamaytirish' | 'oshirish'>('kamaytirish');
  const [monBase, setMonBase] = useState('');
  const [monTarget, setMonTarget] = useState('');
  const [monCurrent, setMonCurrent] = useState('');
  const [monNote, setMonNote] = useState('');
  const [monBeforeImg, setMonBeforeImg] = useState('');
  const [monAfterImg, setMonAfterImg] = useState('');

  // Step 5 Lessons search & modal
  const [lessonSearch, setLessonSearch] = useState('');
  const [lessonModal, setLessonModal] = useState(false);
  const [lesSubject, setLesSubject] = useState('Biologiya');
  const [lesTeacher, setLesTeacher] = useState('');
  const [lesGrade, setLesGrade] = useState('8-sinf');
  const [lesTitle, setLesTitle] = useState('');
  const [lesDate, setLesDate] = useState('2026-12-01');
  const [lesConnection, setLesConnection] = useState('');
  const [lesOutcomes, setLesOutcomes] = useState('');
  const [lesStudents, setLesStudents] = useState('28');

  // Step 6 Activities modal
  const [actModal, setActModal] = useState(false);
  const [actTitle, setActTitle] = useState('');
  const [actDesc, setActDesc] = useState('');
  const [actDate, setActDate] = useState('2026-12-05');
  const [actCat, setActCat] = useState('Ekologik aksiya');
  const [actCount, setActCount] = useState('60');
  const [actPartners, setActPartners] = useState('');
  const [actLink, setActLink] = useState('');

  // Step 7 Eco Code state
  const existingCode = useMemo(
    () =>
      state.environmentalCodes.find(
        (c) => c.schoolId === currentSchoolId && c.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.environmentalCodes]
  );
  const [codeModal, setCodeModal] = useState(false);
  const [codeSlogan, setCodeSlogan] = useState('');
  const [codePrinciples, setCodePrinciples] = useState('');
  const [codeCommitments, setCodeCommitments] = useState('');
  const [codeRules, setCodeRules] = useState('');
  const [codeProcess, setCodeProcess] = useState('');

  async function toggleCompletedReq(reqId: string) {
    const existing = currentSub?.completedRequirementIds || [];
    const next = existing.includes(reqId)
      ? existing.filter((id) => id !== reqId)
      : [...existing, reqId];
    await apiRequest('/api/steps/submission', {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        stepNumber: activeStep,
        completedRequirementIds: next,
      }),
    });
    await onRefresh();
  }

  async function toggleApprovedReq(reqId: string) {
    const existing = currentSub?.approvedRequirementIds || [];
    const next = existing.includes(reqId)
      ? existing.filter((id) => id !== reqId)
      : [...existing, reqId];
    await apiRequest('/api/steps/submission', {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        stepNumber: activeStep,
        reviewDecision: currentSub?.status === 'tasdiqlangan' ? 'tasdiqlangan' : 'jarayonda',
        approvedRequirementIds: next,
      }),
    });
    await onRefresh();
  }

  async function handleStepFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const att: UploadedAttachment = await uploadFile(file, false);
    const prev = currentSub?.attachments || [];
    await apiRequest('/api/steps/submission', {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        stepNumber: activeStep,
        attachments: [...prev, att],
      }),
    });
    await onRefresh();
  }

  async function submitStepForReview() {
    await apiRequest('/api/steps/submission', {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        stepNumber: activeStep,
        notes: notesDraft || currentSub?.notes || '',
        action: 'submit',
      }),
    });
    await onRefresh();
  }

  async function mentorReviewStep(decision: StepStatus) {
    await apiRequest('/api/steps/submission', {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        stepNumber: activeStep,
        reviewDecision: decision,
        commentText: commentDraft.trim() || undefined,
      }),
    });
    setCommentDraft('');
    await onRefresh();
  }

  async function addStepComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentDraft.trim()) return;
    await apiRequest('/api/steps/submission', {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        stepNumber: activeStep,
        commentText: commentDraft.trim(),
      }),
    });
    setCommentDraft('');
    await onRefresh();
  }

  async function createRequirement(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/steps/requirements', {
      method: 'POST',
      body: JSON.stringify({
        stepNumber: activeStep,
        academicYearId: selectedYearId,
        title: newReqTitle,
        description: newReqDesc,
        deadline: newReqDeadline,
      }),
    });
    setNewReqTitle('');
    setNewReqDesc('');
    setReqModalOpen(false);
    await onRefresh();
  }

  async function deleteRequirement(id: string) {
    await apiRequest(`/api/steps/requirements/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  // Specialized Step Data
  const members = useMemo(
    () =>
      state.committeeMembers.filter(
        (m) => m.schoolId === currentSchoolId && m.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.committeeMembers]
  );
  const meetings = useMemo(
    () =>
      state.committeeMeetings.filter(
        (m) => m.schoolId === currentSchoolId && m.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.committeeMeetings]
  );
  const actionPlans = useMemo(
    () =>
      state.actionPlans.filter(
        (p) => p.schoolId === currentSchoolId && p.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.actionPlans]
  );
  const monitoringRecs = useMemo(
    () =>
      state.monitoringRecords.filter(
        (m) => m.schoolId === currentSchoolId && m.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.monitoringRecords]
  );
  const lessons = useMemo(
    () =>
      state.lessons
        .filter((l) => l.schoolId === currentSchoolId && l.academicYearId === selectedYearId)
        .filter(
          (l) =>
            !lessonSearch.trim() ||
            l.title.toLowerCase().includes(lessonSearch.toLowerCase()) ||
            l.subject.toLowerCase().includes(lessonSearch.toLowerCase())
        ),
    [currentSchoolId, lessonSearch, selectedYearId, state.lessons]
  );
  const activities = useMemo(
    () =>
      state.activities.filter(
        (a) => a.schoolId === currentSchoolId && a.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.activities]
  );
  const totalParticipants = useMemo(
    () => activities.reduce((acc, a) => acc + a.participantsCount, 0),
    [activities]
  );

  // Step 1 handlers
  async function saveMember(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/committee/members', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        fullName: memName,
        grade: memGrade,
        position: memPos,
        responsibilities: memResp,
      }),
    });
    setMemName('');
    setMemPos('');
    setMemResp('');
    setMemberModal(false);
    await onRefresh();
  }

  async function saveMeeting(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/committee/meetings', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        title: meetTitle,
        meetingDate: meetDate,
        minutesSummary: meetMinutes,
        attendeesCount: Number(meetAttendees || 0),
      }),
    });
    setMeetTitle('');
    setMeetMinutes('');
    setMeetingModal(false);
    await onRefresh();
  }

  async function saveActionPlan(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/action-plans', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        title: apTitle,
        problem: apProblem,
        auditCategory: apCategory,
        baselineMeasurement: apBaseline,
        measurableTarget: apTarget,
        responsiblePerson: apResp,
        deadline: apDeadline,
        plannedActivities: apActivities,
        requiredResources: apResources,
      }),
    });
    setApTitle('');
    setApProblem('');
    setApModal(false);
    await onRefresh();
  }

  async function updatePlanStatus(planId: string, status: ActionPlanStatus) {
    await apiRequest(`/api/action-plans/${planId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        progressPercent: status === 'bajarildi' ? 100 : status === 'jarayonda' ? 50 : 10,
      }),
    });
    await onRefresh();
  }

  async function saveMonitoring(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/monitoring', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        indicatorName: monName,
        unit: monUnit,
        direction: monDir,
        baselineValue: monBase,
        targetValue: monTarget,
        currentValue: monCurrent,
        evaluationNote: monNote,
        beforePhotoUrl: monBeforeImg,
        afterPhotoUrl: monAfterImg,
      }),
    });
    setMonName('');
    setMonModal(false);
    await onRefresh();
  }

  async function saveLesson(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/lessons', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        subject: lesSubject,
        teacher: lesTeacher,
        grade: lesGrade,
        title: lesTitle,
        lessonDate: lesDate,
        ecoConnection: lesConnection,
        learningOutcomes: lesOutcomes,
        participatingStudents: Number(lesStudents || 0),
      }),
    });
    setLesTitle('');
    setLessonModal(false);
    await onRefresh();
  }

  async function saveActivity(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/activities', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        title: actTitle,
        description: actDesc,
        activityDate: actDate,
        category: actCat,
        participantsCount: Number(actCount || 0),
        partnerOrganizations: actPartners,
        externalLink: actLink,
      }),
    });
    setActTitle('');
    setActDesc('');
    setActModal(false);
    await onRefresh();
  }

  function openCodeEditor() {
    setCodeSlogan(existingCode?.slogan || '');
    setCodePrinciples((existingCode?.principles || []).join('\n'));
    setCodeCommitments((existingCode?.commitments || []).join('\n'));
    setCodeRules((existingCode?.rules || []).join('\n'));
    setCodeProcess(existingCode?.creationProcess || '');
    setCodeModal(true);
  }

  async function saveEcoCode(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/eco-code', {
      method: 'PUT',
      body: JSON.stringify({
        schoolId: currentSchoolId,
        academicYearId: selectedYearId,
        slogan: codeSlogan,
        principles: codePrinciples.split('\n').map((s) => s.trim()).filter(Boolean),
        commitments: codeCommitments.split('\n').map((s) => s.trim()).filter(Boolean),
        rules: codeRules.split('\n').map((s) => s.trim()).filter(Boolean),
        creationProcess: codeProcess,
      }),
    });
    setCodeModal(false);
    await onRefresh();
  }

  const activeStepDef = ECO_STEPS.find((s) => s.stepNumber === activeStep)!;
  const stepPercent = calculateStepCompletion(
    currentSub,
    state.stepRequirements,
    activeStep,
    selectedYearId
  );

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      {!fixedSchoolId && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Eko-Maktablar 7 qadam
            </h1>
            <p className="text-xs text-[#64748B] mt-1">
              O‘zbekiston Eko-Maktablar metodologiyasi bo‘yicha ichki platforma jarayoni
              (tasdiqlangan majburiy bandlar asosida).
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {isMentorOrAdmin && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setViewMode('matrix')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                    viewMode === 'matrix' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  Umumiy jadval
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('detail')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                    viewMode === 'detail' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B]'
                  }`}
                >
                  Maktab tafsiloti
                </button>
              </div>
            )}

            {viewMode === 'detail' && activeSchools.length > 1 && (
              <Select
                aria-label="Maktab tanlash"
                value={currentSchoolId}
                onChange={(e) => setSelectedSchoolId(e.target.value)}
                className="h-9 text-xs"
              >
                {activeSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}
          </div>
        </div>
      )}

      {/* MENTOR MATRIX VIEW */}
      {viewMode === 'matrix' && isMentorOrAdmin && (
        <Card className="p-5 overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                <th className="py-3 pr-4 font-semibold min-w-[180px]">Maktab</th>
                <th className="py-3 px-2 font-semibold text-center">Umumiy</th>
                {ECO_STEPS.map((s) => (
                  <th key={s.stepNumber} className="py-3 px-2 font-semibold min-w-[110px]">
                    {s.stepNumber}. {s.shortTitle}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {activeSchools.map((school) => {
                const prog = calculateSchoolOverallProgress(
                  school.id,
                  selectedYearId,
                  state.stepSubmissions,
                  state.stepRequirements
                );
                return (
                  <tr key={school.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-semibold text-[#0F172A]">
                      {school.name}
                    </td>
                    <td className="py-3 px-2 text-center font-bold text-[#14532D] tabular-nums">
                      {prog.overallPercent}%
                    </td>
                    {ECO_STEPS.map((step) => {
                      const sub = state.stepSubmissions.find(
                        (x) =>
                          x.schoolId === school.id &&
                          x.academicYearId === selectedYearId &&
                          x.stepNumber === step.stepNumber
                      );
                      const status = sub?.status || 'boshlanmagan';
                      const meta = STEP_STATUS_META[status];
                      const pct = prog.stepPercents[step.stepNumber] ?? 0;
                      return (
                        <td key={step.stepNumber} className="py-2.5 px-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSchoolId(school.id);
                              setActiveStep(step.stepNumber);
                              setViewMode('detail');
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${meta.bg} ${meta.text} ${meta.border}`}
                          >
                            <div className="font-semibold text-[11px] truncate">
                              {meta.label}
                            </div>
                            <div className="text-[10px] opacity-80 tabular-nums">{pct}%</div>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {/* DETAIL 7-STEP WORKSPACE */}
      {viewMode === 'detail' && (
        <div className="space-y-6">
          {/* Step Stepper Navigation */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {ECO_STEPS.map((s) => {
              const sub = state.stepSubmissions.find(
                (x) =>
                  x.schoolId === currentSchoolId &&
                  x.academicYearId === selectedYearId &&
                  x.stepNumber === s.stepNumber
              );
              const status = sub?.status || 'boshlanmagan';
              const meta = STEP_STATUS_META[status];
              const pct = schoolProgress.stepPercents[s.stepNumber] ?? 0;
              const isSelected = activeStep === s.stepNumber;
              return (
                <button
                  key={s.stepNumber}
                  type="button"
                  onClick={() => setActiveStep(s.stepNumber)}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#ECFDF5] border-[#10B981] ring-1 ring-[#10B981]'
                      : 'bg-white border-[#E2E8F0] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
                    <span>{s.stepNumber}-qadam</span>
                    <span className="tabular-nums text-[#14532D]">{pct}%</span>
                  </div>
                  <div className="text-[11px] font-medium text-[#64748B] truncate mt-1">
                    {s.shortTitle}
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

          {/* Active Step Header & Checklist + Review Workflow */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#14532D]">
                    {currentSchool?.name} · {activeStep}-qadam
                  </div>
                  <h2 className="text-lg font-bold text-[#0F172A] mt-0.5">
                    {activeStepDef.title}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-1">{activeStepDef.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusText
                    label={STEP_STATUS_META[currentSub?.status || 'boshlanmagan'].label}
                    tone={
                      currentSub?.status === 'tasdiqlangan'
                        ? 'emerald'
                        : currentSub?.status === 'tekshiruvda'
                        ? 'amber'
                        : currentSub?.status === 'tuzatish_kerak'
                        ? 'rose'
                        : currentSub?.status === 'jarayonda'
                        ? 'blue'
                        : 'neutral'
                    }
                  />
                  <span className="text-sm font-bold text-[#14532D] tabular-nums">
                    {stepPercent}%
                  </span>
                </div>
              </div>

              {/* Checklist Requirements */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-[#0F172A]">
                    Qadam talablari ro‘yxati
                  </h3>
                  {state.user.role === 'administrator' && (
                    <Button size="sm" variant="outline" onClick={() => setReqModalOpen(true)}>
                      <Plus className="w-3.5 h-3.5" />
                      Talab qo‘shish
                    </Button>
                  )}
                </div>

                {stepRequirements.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    Ushbu qadam uchun talablar kiritilmagan.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {stepRequirements.map((req) => {
                      const isDone = (currentSub?.completedRequirementIds || []).includes(req.id);
                      const isApproved = (currentSub?.approvedRequirementIds || []).includes(
                        req.id
                      );
                      return (
                        <div
                          key={req.id}
                          className="p-3.5 rounded-xl border border-[#E2E8F0] bg-slate-50/50 flex items-start justify-between gap-3"
                        >
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              aria-label={req.title}
                              checked={isDone}
                              onChange={() => toggleCompletedReq(req.id)}
                              className="mt-1 rounded border-[#E2E8F0] text-[#14532D] cursor-pointer"
                            />
                            <div>
                              <div className="text-xs font-semibold text-[#0F172A]">
                                {req.title}
                              </div>
                              {req.description && (
                                <p className="text-[11px] text-[#64748B] mt-0.5">
                                  {req.description}
                                </p>
                              )}
                              <div className="text-[11px] text-[#64748B] mt-1">
                                Muddat: {formatUzDate(req.deadline)} ·{' '}
                                {isApproved ? (
                                  <span className="text-[#14532D] font-semibold">
                                    Mentor tasdiqlagan
                                  </span>
                                ) : (
                                  <span>Tasdiq kutilmoqda</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {isMentorOrAdmin && (
                              <button
                                type="button"
                                onClick={() => toggleApprovedReq(req.id)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                                  isApproved
                                    ? 'bg-[#ECFDF5] text-[#14532D] border-[#A7F3D0]'
                                    : 'bg-white text-[#64748B] border-[#E2E8F0]'
                                }`}
                              >
                                {isApproved ? 'Tasdiqlangan ✓' : 'Tasdiqlash'}
                              </button>
                            )}
                            {state.user.role === 'administrator' && (
                              <button
                                type="button"
                                aria-label="Talabni o‘chirish"
                                onClick={() => deleteRequirement(req.id)}
                                className="p-1 text-[#64748B] hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Evidence & Submit */}
              <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                <div>
                  <Label htmlFor="step-notes">Maktab izohi va bajarilgan ishlar</Label>
                  <Textarea
                    id="step-notes"
                    rows={2}
                    value={notesDraft || currentSub?.notes || ''}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Qadam bo‘yicha bajarilgan ishlar haqida qisqacha ma’lumot..."
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-medium cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      Dalil fayl yuklash
                      <input type="file" className="hidden" onChange={handleStepFileUpload} />
                    </label>
                    <span className="text-xs text-[#64748B]">
                      {(currentSub?.attachments || []).length} ta fayl biriktirilgan
                    </span>
                  </div>

                  <Button onClick={submitStepForReview}>
                    <Send className="w-3.5 h-3.5" />
                    Tekshiruvga yuborish
                  </Button>
                </div>

                {(currentSub?.attachments || []).length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {currentSub!.attachments.map((att) => (
                      <a
                        key={att.id}
                        href={att.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-xs text-[#0F172A] hover:underline"
                      >
                        <FileText className="w-3 h-3" />
                        {att.name}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </Card>

            {/* Right: Mentor Review & Comments */}
            <Card className="lg:col-span-5 p-6 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A] flex items-center gap-2 mb-3">
                  <MessageSquare className="w-4 h-4 text-[#10B981]" />
                  Mentor tekshiruvi va izohlar
                </h3>

                <div className="space-y-2.5 max-h-64 overflow-y-auto mb-4">
                  {(currentSub?.comments || []).length === 0 ? (
                    <p className="text-xs text-[#64748B] py-4">
                      Hozircha izohlar mavjud emas.
                    </p>
                  ) : (
                    currentSub!.comments.map((c) => (
                      <div
                        key={c.id}
                        className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#0F172A]">{c.authorName}</span>
                          <span className="text-[11px] text-[#64748B]">
                            {formatUzDate(c.createdAt)}
                          </span>
                        </div>
                        <p className="text-[#64748B] mt-1">{c.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-[#E2E8F0]">
                <form onSubmit={addStepComment} className="space-y-2">
                  <Textarea
                    rows={2}
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder="Izoh yoki tavsiya yozing..."
                  />
                  <Button type="submit" variant="outline" size="sm" className="w-full">
                    Izoh qoldirish
                  </Button>
                </form>

                {isMentorOrAdmin && (
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => mentorReviewStep('tuzatish_kerak')}
                    >
                      Tuzatish so‘rash
                    </Button>
                    <Button size="sm" onClick={() => mentorReviewStep('tasdiqlangan')}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Qadamni tasdiqlash
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* SPECIALIZED STEP INTERFACES (1 TO 7) */}
          {activeStep === 1 && (
            <div className="space-y-6">
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-bold text-[#0F172A]">
                      Ekologik qo‘mita a’zolari
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      O‘quvchilar, o‘qituvchilar va ota-onalar tarkibi
                    </p>
                  </div>
                  <Button size="sm" onClick={() => setMemberModal(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    A’zo qo‘shish
                  </Button>
                </div>

                {members.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title="Qo‘mita a’zolari qo‘shilmagan"
                    description="Birinchi qadamni boshlash uchun qo‘mita a’zolarini kiriting."
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {members.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 rounded-xl border border-[#E2E8F0] bg-slate-50/40 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="h-9 w-9 rounded-full bg-[#14532D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                              {m.fullName.slice(0, 1).toUpperCase()}
                            </div>
                            <span className="text-[11px] text-[#64748B]">{m.grade}</span>
                          </div>
                          <div className="text-sm font-semibold text-[#0F172A] mt-3">
                            {m.fullName}
                          </div>
                          <div className="text-xs font-medium text-[#14532D] mt-0.5">
                            {m.position}
                          </div>
                          <p className="text-xs text-[#64748B] mt-2">{m.responsibilities}</p>
                        </div>
                        <div className="mt-3 pt-2 border-t border-[#E2E8F0] text-[11px] text-[#64748B]">
                          {m.isPublic ? 'Portfolioda ko‘rinadi' : 'Faqat ichki foydalanish'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-bold text-[#0F172A]">
                      Qo‘mita yig‘ilishlari va bayonnomalar
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      O‘tkazilgan yig‘ilish sanalari va qarorlari
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setMeetingModal(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    Yig‘ilish qo‘shish
                  </Button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {meetings.map((meet) => (
                    <div
                      key={meet.id}
                      className="p-4 rounded-xl border border-[#E2E8F0] space-y-2"
                    >
                      {meet.groupPhotoUrl && (
                        <SafeImage
                          src={meet.groupPhotoUrl}
                          alt={meet.title}
                          className="w-full h-36 object-cover rounded-lg mb-2"
                        />
                      )}
                      <div className="flex items-center justify-between text-xs text-[#64748B]">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatUzDate(meet.meetingDate)}
                        </span>
                        <span>{meet.attendeesCount} ishtirokchi</span>
                      </div>
                      <div className="text-sm font-semibold text-[#0F172A]">{meet.title}</div>
                      <p className="text-xs text-[#64748B]">{meet.minutesSummary}</p>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {activeStep === 2 && (
            <EnvironmentalAuditModule
              state={state}
              selectedYearId={selectedYearId}
              fixedSchoolId={currentSchoolId}
              onRefresh={onRefresh}
            />
          )}

          {activeStep === 3 && (
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Harakatlar rejasi boshqaruvi
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Ekologik audit asosida belgilangan loyihalar va maqsadli rejalar
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setApView('card')}
                      aria-label="Kartochka ko‘rinishi"
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        apView === 'card' ? 'bg-white shadow-xs' : 'text-[#64748B]'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setApView('kanban')}
                      aria-label="Kanban ko‘rinishi"
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        apView === 'kanban' ? 'bg-white shadow-xs' : 'text-[#64748B]'
                      }`}
                    >
                      <Kanban className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setApView('table')}
                      aria-label="Jadval ko‘rinishi"
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        apView === 'table' ? 'bg-white shadow-xs' : 'text-[#64748B]'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <Button size="sm" onClick={() => setApModal(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    Yangi reja
                  </Button>
                </div>
              </div>

              {actionPlans.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="Harakatlar rejasi mavjud emas"
                  description="Audit natijalari asosida birinchi ekologik harakatlar rejasini yarating."
                />
              ) : apView === 'table' ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                      <tr>
                        <th className="py-2.5 pr-4 font-semibold">Loyiha nomi</th>
                        <th className="py-2.5 px-3 font-semibold">Audit bo‘limi</th>
                        <th className="py-2.5 px-3 font-semibold">Maqsad</th>
                        <th className="py-2.5 px-3 font-semibold">Mas’ul</th>
                        <th className="py-2.5 px-3 font-semibold">Muddat</th>
                        <th className="py-2.5 px-3 font-semibold">Holat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0]">
                      {actionPlans.map((p) => (
                        <tr key={p.id}>
                          <td className="py-3 pr-4 font-semibold text-[#0F172A]">{p.title}</td>
                          <td className="py-3 px-3 text-[#64748B]">{p.auditCategory}</td>
                          <td className="py-3 px-3">{p.measurableTarget}</td>
                          <td className="py-3 px-3 text-[#64748B]">{p.responsiblePerson}</td>
                          <td className="py-3 px-3">{formatUzDate(p.deadline)}</td>
                          <td className="py-3 px-3">
                            <Select
                              value={p.status}
                              onChange={(e) =>
                                updatePlanStatus(p.id, e.target.value as ActionPlanStatus)
                              }
                              className="h-8 text-xs"
                            >
                              <option value="rejalashtirilgan">Rejalashtirilgan</option>
                              <option value="jarayonda">Jarayonda</option>
                              <option value="bajarildi">Bajarildi</option>
                              <option value="kechikkan">Kechikkan</option>
                            </Select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : apView === 'kanban' ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(['rejalashtirilgan', 'jarayonda', 'bajarildi'] as const).map((col) => {
                    const items = actionPlans.filter((p) => p.status === col);
                    return (
                      <div
                        key={col}
                        className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-3"
                      >
                        <div className="text-xs font-semibold text-[#0F172A] flex justify-between">
                          <span>{ACTION_PLAN_STATUS_META[col].label}</span>
                          <span className="tabular-nums text-[#64748B]">{items.length}</span>
                        </div>
                        {items.map((p) => (
                          <div
                            key={p.id}
                            className="p-3 rounded-xl bg-white border border-[#E2E8F0] space-y-2"
                          >
                            <div className="text-xs font-semibold text-[#0F172A]">{p.title}</div>
                            <div className="text-[11px] text-[#64748B]">{p.measurableTarget}</div>
                            <div className="flex justify-between items-center text-[11px] pt-1">
                              <span className="text-[#64748B]">{formatUzDate(p.deadline)}</span>
                              <span className="font-semibold text-[#14532D] tabular-nums">
                                {p.progressPercent}%
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {actionPlans.map((p) => {
                    const meta = ACTION_PLAN_STATUS_META[p.status];
                    return (
                      <div
                        key={p.id}
                        className="p-4 rounded-xl border border-[#E2E8F0] space-y-2.5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#64748B]">{p.auditCategory}</span>
                            <span className={`px-2 py-0.5 rounded font-medium ${meta.bg} ${meta.text}`}>
                              {meta.label}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-[#0F172A] mt-2">
                            {p.title}
                          </div>
                          <p className="text-xs text-[#64748B] mt-1">{p.problem}</p>
                          <div className="text-xs mt-2">
                            <span className="text-[#64748B]">Maqsad: </span>
                            <span className="font-medium text-[#0F172A]">{p.measurableTarget}</span>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-xs">
                          <span className="text-[#64748B]">Muddat: {formatUzDate(p.deadline)}</span>
                          <span className="font-bold text-[#14532D] tabular-nums">
                            {p.progressPercent}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          )}

          {activeStep === 4 && (
            <Card className="p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Monitoring va baholash (Audit va Harakatlar rejasi natijalari)
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Kamaytirish va oshirish maqsadlari bo‘yicha erishilgan natija foizi
                  </p>
                </div>
                <Button size="sm" onClick={() => setMonModal(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  O‘lchov qo‘shish
                </Button>
              </div>

              {monitoringRecs.length === 0 ? (
                <EmptyState
                  icon={Check}
                  title="Monitoring yozuvlari yo‘q"
                  description="Boshlang‘ich holat, maqsad va joriy natijani solishtirish uchun indikator qo‘shing."
                />
              ) : (
                <>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={monitoringRecs.map((r) => ({
                          nomi: r.indicatorName,
                          erishildi: calculateMonitoringAchievement(r) ?? 0,
                        }))}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="nomi" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => [`${v}%`, 'Maqsad bajarilishi']} />
                        <Bar isAnimationActive={false} dataKey="erishildi" fill="#10B981" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {monitoringRecs.map((r) => {
                      const pct = calculateMonitoringAchievement(r);
                      return (
                        <div key={r.id} className="p-4 rounded-xl border border-[#E2E8F0] space-y-2">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-[#64748B]">
                              {r.direction === 'kamaytirish' ? 'Kamaytirish maqsadi' : 'Oshirish maqsadi'}
                            </span>
                            <span className="font-bold text-[#14532D] tabular-nums">
                              {pct !== null ? `${pct}%` : '—'}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-[#0F172A]">
                            {r.indicatorName}
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-lg tabular-nums">
                            <div>
                              <div className="text-[#64748B]">Boshlang‘ich</div>
                              <div className="font-semibold">{r.baselineValue} {r.unit}</div>
                            </div>
                            <div>
                              <div className="text-[#64748B]">Maqsad</div>
                              <div className="font-semibold">{r.targetValue} {r.unit}</div>
                            </div>
                            <div>
                              <div className="text-[#64748B]">Joriy</div>
                              <div className="font-bold text-[#14532D]">{r.currentValue} {r.unit}</div>
                            </div>
                          </div>
                          {r.evaluationNote && (
                            <p className="text-xs text-[#64748B]">{r.evaluationNote}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </Card>
          )}

          {activeStep === 5 && (
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    O‘quv rejasiga bog‘langan ekologik darslar galereyasi
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Jami {lessons.length} ta integratsiyalashgan dars ishlanmasi
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    value={lessonSearch}
                    onChange={(e) => setLessonSearch(e.target.value)}
                    placeholder="Fan yoki mavzu bo‘yicha qidirish..."
                    className="h-9 w-56 text-xs"
                  />
                  <Button size="sm" onClick={() => setLessonModal(true)}>
                    <Plus className="w-3.5 h-3.5" />
                    Dars qo‘shish
                  </Button>
                </div>
              </div>

              {lessons.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="Darslar topilmadi"
                  description="Fan darslariga ekologik mavzu bog‘langan dars ishlanmasini qo‘shing."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {lessons.map((l) => (
                    <div
                      key={l.id}
                      className="rounded-xl border border-[#E2E8F0] overflow-hidden bg-white flex flex-col"
                    >
                      <SafeImage
                        src={l.photoUrl}
                        alt={l.title}
                        className="w-full h-40 object-cover"
                      />
                      <div className="p-4 space-y-2 flex-1">
                        <div className="text-xs text-[#64748B]">
                          {l.subject} · {l.grade} · {formatUzDate(l.lessonDate)}
                        </div>
                        <div className="text-sm font-semibold text-[#0F172A]">{l.title}</div>
                        <p className="text-xs text-[#64748B]">{l.ecoConnection}</p>
                        <div className="text-[11px] font-medium text-[#14532D] pt-1">
                          Qatnashdi: {l.participatingStudents} nafar o‘quvchi
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {activeStep === 6 && (
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Xabardor qilish va jalb etish lentasi
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Jami tadbirlar: <strong className="text-[#0F172A]">{activities.length} ta</strong> ·
                    Qayd etilgan ishtirokchilar: <strong className="text-[#14532D]">{totalParticipants} nafar</strong>
                  </p>
                </div>
                <Button size="sm" onClick={() => setActModal(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  Tadbir e’lon qilish
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activities.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-xl border border-[#E2E8F0] overflow-hidden bg-white"
                  >
                    <SafeImage
                      src={a.imageUrl}
                      alt={a.title}
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#64748B]">
                        <span>{a.category} · {formatUzDate(a.activityDate)}</span>
                        <span className="font-semibold text-[#14532D] tabular-nums">
                          {a.participantsCount} ishtirokchi
                        </span>
                      </div>
                      <h4 className="text-sm font-bold text-[#0F172A]">{a.title}</h4>
                      <p className="text-xs text-[#64748B] leading-relaxed">{a.description}</p>
                      {a.partnerOrganizations && (
                        <div className="text-[11px] text-[#64748B]">
                          Hamkorlar: {a.partnerOrganizations}
                        </div>
                      )}
                      {a.externalLink && (
                        <a
                          href={a.externalLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#14532D] hover:underline pt-1"
                        >
                          Telegram / Instagram havola <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {activeStep === 7 && (
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#0F172A]">
                    Maktab Ekologik kodeksi va raqamli poster
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Kiritilgan kodeks asosida avtomatik yaratiladigan raqamli poster
                  </p>
                </div>
                <Button size="sm" onClick={openCodeEditor}>
                  {existingCode ? 'Kodeksni tahrirlash' : 'Kodeks yaratish'}
                </Button>
              </div>

              {!existingCode ? (
                <EmptyState
                  icon={FileText}
                  title="Ekologik kodeks yaratilmagan"
                  description="Maktab shiori, tamoyillari va qoidalarini kiritib raqamli poster yarating."
                />
              ) : (
                <div className="rounded-2xl border-2 border-[#14532D] bg-[#ECFDF5]/60 p-6 sm:p-8 space-y-6">
                  <div className="text-center border-b border-[#A7F3D0] pb-5">
                    <div className="text-xs font-semibold text-[#14532D]">
                      {currentSchool?.name} · EKOLOGIK KODEKS
                    </div>
                    <h4 className="text-2xl font-extrabold text-[#0F172A] mt-2 text-balance">
                      “{existingCode.slogan}”
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
                      <div className="text-xs font-bold text-[#14532D] mb-2">
                        Asosiy tamoyillarimiz
                      </div>
                      <ul className="space-y-1.5 text-xs text-[#0F172A] list-disc pl-4">
                        {existingCode.principles.map((p, i) => (
                          <li key={i}>{p}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
                      <div className="text-xs font-bold text-[#14532D] mb-2">
                        Majburiyatlarimiz
                      </div>
                      <ul className="space-y-1.5 text-xs text-[#0F172A] list-disc pl-4">
                        {existingCode.commitments.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-white p-4 rounded-xl border border-[#E2E8F0]">
                      <div className="text-xs font-bold text-[#14532D] mb-2">
                        Kundalik qoidalar
                      </div>
                      <ul className="space-y-1.5 text-xs text-[#0F172A] list-disc pl-4">
                        {existingCode.rules.map((r, i) => (
                          <li key={i}>{r}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}

      {/* MODALS */}
      <Modal open={reqModalOpen} onClose={() => setReqModalOpen(false)} title="Yangi qadam talabi">
        <form onSubmit={createRequirement} className="space-y-3">
          <div>
            <Label htmlFor="req-title">Talab nomi</Label>
            <Input
              id="req-title"
              required
              value={newReqTitle}
              onChange={(e) => setNewReqTitle(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="req-desc">Tavsif</Label>
            <Textarea
              id="req-desc"
              rows={2}
              value={newReqDesc}
              onChange={(e) => setNewReqDesc(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="req-dl">Muddat</Label>
            <Input
              id="req-dl"
              type="date"
              value={newReqDeadline}
              onChange={(e) => setNewReqDeadline(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setReqModalOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Qo‘shish</Button>
          </div>
        </form>
      </Modal>

      <Modal open={memberModal} onClose={() => setMemberModal(false)} title="Qo‘mita a’zosi qo‘shish">
        <form onSubmit={saveMember} className="space-y-3">
          <div>
            <Label>A’zo nomi / vakilligi</Label>
            <Input required value={memName} onChange={(e) => setMemName(e.target.value)} placeholder="Masalan: 10-A sinf ekologiya sardori" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Sinf / Maqomi</Label>
              <Input value={memGrade} onChange={(e) => setMemGrade(e.target.value)} />
            </div>
            <div>
              <Label>Lavozimi</Label>
              <Input required value={memPos} onChange={(e) => setMemPos(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Vazifalari</Label>
            <Textarea rows={2} value={memResp} onChange={(e) => setMemResp(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setMemberModal(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={meetingModal} onClose={() => setMeetingModal(false)} title="Yig‘ilish qayd etish">
        <form onSubmit={saveMeeting} className="space-y-3">
          <div>
            <Label>Yig‘ilish mavzusi</Label>
            <Input required value={meetTitle} onChange={(e) => setMeetTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Sana</Label>
              <Input type="date" value={meetDate} onChange={(e) => setMeetDate(e.target.value)} />
            </div>
            <div>
              <Label>Ishtirokchilar soni</Label>
              <Input type="number" value={meetAttendees} onChange={(e) => setMeetAttendees(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Bayonnoma xulosasi</Label>
            <Textarea rows={3} value={meetMinutes} onChange={(e) => setMeetMinutes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setMeetingModal(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={apModal} onClose={() => setApModal(false)} title="Yangi harakatlar rejasi">
        <form onSubmit={saveActionPlan} className="space-y-3">
          <div>
            <Label>Loyiha nomi</Label>
            <Input required value={apTitle} onChange={(e) => setApTitle(e.target.value)} />
          </div>
          <div>
            <Label>Aniqlangan muammo</Label>
            <Textarea rows={2} required value={apProblem} onChange={(e) => setApProblem(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Audit bo‘limi</Label>
              <Select className="w-full" value={apCategory} onChange={(e) => setApCategory(e.target.value)}>
                <option value="Suv">Suv</option>
                <option value="Elektr energiyasi">Elektr energiyasi</option>
                <option value="Chiqindilar">Chiqindilar</option>
                <option value="Bioxilma-xillik">Bioxilma-xillik</option>
                <option value="Maktab hududi">Maktab hududi</option>
                <option value="Sog‘lom turmush tarzi">Sog‘lom turmush tarzi</option>
              </Select>
            </div>
            <div>
              <Label>Muddat</Label>
              <Input type="date" value={apDeadline} onChange={(e) => setApDeadline(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Boshlang‘ich o‘lchov</Label>
              <Input value={apBaseline} onChange={(e) => setApBaseline(e.target.value)} />
            </div>
            <div>
              <Label>O‘lchanadigan maqsad</Label>
              <Input value={apTarget} onChange={(e) => setApTarget(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Mas’ul shaxs</Label>
            <Input value={apResp} onChange={(e) => setApResp(e.target.value)} />
          </div>
          <div>
            <Label>Rejalashtirilgan tadbirlar</Label>
            <Textarea rows={2} value={apActivities} onChange={(e) => setApActivities(e.target.value)} />
          </div>
          <div>
            <Label>Kerakli resurslar</Label>
            <Input value={apResources} onChange={(e) => setApResources(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setApModal(false)}>Bekor qilish</Button>
            <Button type="submit">Yaratish</Button>
          </div>
        </form>
      </Modal>

      <Modal open={monModal} onClose={() => setMonModal(false)} title="Monitoring o‘lchovini qo‘shish">
        <form onSubmit={saveMonitoring} className="space-y-3">
          <div>
            <Label>Indikator nomi</Label>
            <Input required value={monName} onChange={(e) => setMonName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Yo‘nalish</Label>
              <Select className="w-full" value={monDir} onChange={(e) => setMonDir(e.target.value as 'kamaytirish' | 'oshirish')}>
                <option value="kamaytirish">Kamaytirish maqsadi</option>
                <option value="oshirish">Oshirish maqsadi</option>
              </Select>
            </div>
            <div>
              <Label>O‘lchov birligi</Label>
              <Input value={monUnit} onChange={(e) => setMonUnit(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>Boshlang‘ich</Label>
              <Input type="number" value={monBase} onChange={(e) => setMonBase(e.target.value)} />
            </div>
            <div>
              <Label>Maqsad</Label>
              <Input type="number" value={monTarget} onChange={(e) => setMonTarget(e.target.value)} />
            </div>
            <div>
              <Label>Joriy natija</Label>
              <Input type="number" value={monCurrent} onChange={(e) => setMonCurrent(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Baholash xulosasi</Label>
            <Textarea rows={2} value={monNote} onChange={(e) => setMonNote(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setMonModal(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={lessonModal} onClose={() => setLessonModal(false)} title="Ekologik dars qo‘shish">
        <form onSubmit={saveLesson} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Fan</Label>
              <Input required value={lesSubject} onChange={(e) => setLesSubject(e.target.value)} />
            </div>
            <div>
              <Label>Sinf</Label>
              <Input value={lesGrade} onChange={(e) => setLesGrade(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Dars mavzusi</Label>
            <Input required value={lesTitle} onChange={(e) => setLesTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>O‘qituvchi</Label>
              <Input value={lesTeacher} onChange={(e) => setLesTeacher(e.target.value)} />
            </div>
            <div>
              <Label>Qatnashgan o‘quvchilar</Label>
              <Input type="number" value={lesStudents} onChange={(e) => setLesStudents(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Ekologik bog‘liqlik</Label>
            <Textarea rows={2} value={lesConnection} onChange={(e) => setLesConnection(e.target.value)} />
          </div>
          <div>
            <Label>Ta’limiy natija</Label>
            <Input value={lesOutcomes} onChange={(e) => setLesOutcomes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setLessonModal(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>

      <Modal open={actModal} onClose={() => setActModal(false)} title="Yangi tadbir e’lon qilish">
        <form onSubmit={saveActivity} className="space-y-3">
          <div>
            <Label>Tadbir nomi</Label>
            <Input required value={actTitle} onChange={(e) => setActTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Kategoriya</Label>
              <Select className="w-full" value={actCat} onChange={(e) => setActCat(e.target.value)}>
                <option value="Ekologik aksiya">Ekologik aksiya</option>
                <option value="Seminar va trening">Seminar va trening</option>
                <option value="Ekologik festival">Ekologik festival</option>
                <option value="Jamoatchilik tadbiri">Jamoatchilik tadbiri</option>
                <option value="Volontyorlik">Volontyorlik</option>
                <option value="OAV chiqishi">OAV chiqishi</option>
              </Select>
            </div>
            <div>
              <Label>Ishtirokchilar soni</Label>
              <Input type="number" value={actCount} onChange={(e) => setActCount(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Tavsif</Label>
            <Textarea rows={2} required value={actDesc} onChange={(e) => setActDesc(e.target.value)} />
          </div>
          <div>
            <Label>Hamkor tashkilotlar</Label>
            <Input value={actPartners} onChange={(e) => setActPartners(e.target.value)} />
          </div>
          <div>
            <Label>Telegram / Instagram havola</Label>
            <Input value={actLink} onChange={(e) => setActLink(e.target.value)} placeholder="https://t.me/..." />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setActModal(false)}>Bekor qilish</Button>
            <Button type="submit">Joylashtirish</Button>
          </div>
        </form>
      </Modal>

      <Modal open={codeModal} onClose={() => setCodeModal(false)} title="Ekologik kodeksni tahrirlash">
        <form onSubmit={saveEcoCode} className="space-y-3">
          <div>
            <Label>Maktab shiori</Label>
            <Input required value={codeSlogan} onChange={(e) => setCodeSlogan(e.target.value)} />
          </div>
          <div>
            <Label>Tamoyillar (har bir qatorda bittadan)</Label>
            <Textarea rows={3} value={codePrinciples} onChange={(e) => setCodePrinciples(e.target.value)} />
          </div>
          <div>
            <Label>Majburiyatlar (har bir qatorda bittadan)</Label>
            <Textarea rows={3} value={codeCommitments} onChange={(e) => setCodeCommitments(e.target.value)} />
          </div>
          <div>
            <Label>Kundalik qoidalar (har bir qatorda bittadan)</Label>
            <Textarea rows={3} value={codeRules} onChange={(e) => setCodeRules(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCodeModal(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
