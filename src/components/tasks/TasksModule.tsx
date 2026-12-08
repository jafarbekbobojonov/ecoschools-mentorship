import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  History,
  Plus,
  Send,
  Upload,
} from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest, uploadFile } from '../../lib/api';
import type { TaskPriority, TaskStatus, UploadedAttachment } from '../../types/domain';
import {
  PRIORITY_META,
  TASK_STATUS_META,
  formatUzDate,
} from '../../utils/uzbek';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
  Textarea,
} from '../ui/primitives';

interface TasksModuleProps {
  state: WorkspaceState;
  selectedYearId: string;
  onRefresh: () => Promise<void>;
}

export function TasksModule({ state, selectedYearId, onRefresh }: TasksModuleProps) {
  const isMentorOrAdmin =
    state.user.role === 'mentor' || state.user.role === 'administrator';
  const activeSchools = useMemo(
    () => state.schools.filter((s) => !s.archived),
    [state.schools]
  );

  const [statusFilter, setStatusFilter] = useState('all');
  const [schoolFilter, setSchoolFilter] = useState('all');

  // Create Task Modal (Mentor/Admin)
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [stepNumber, setStepNumber] = useState(2);
  const [deadline, setDeadline] = useState('2026-12-25');
  const [priority, setPriority] = useState<TaskPriority>('orta');
  const [requiredEvidence, setRequiredEvidence] = useState('');
  const [targetType, setTargetType] = useState<'barchasi' | 'tuman' | 'maktablar'>('barchasi');
  const [targetDistrictIds, setTargetDistrictIds] = useState<string[]>([]);
  const [assignedSchoolIds, setAssignedSchoolIds] = useState<string[]>([]);
  const [taskAttachments, setTaskAttachments] = useState<UploadedAttachment[]>([]);

  // Submit / Review Modal
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [subText, setSubText] = useState('');
  const [subLink, setSubLink] = useState('');
  const [subActivityId, setSubActivityId] = useState('');
  const [subFiles, setSubFiles] = useState<UploadedAttachment[]>([]);
  const [mentorFeedback, setMentorFeedback] = useState('');
  const [extendDeadline, setExtendDeadline] = useState('');

  const assignmentRows = useMemo(() => {
    return state.taskAssignments
      .map((ta) => {
        const task = state.tasks.find((t) => t.id === ta.taskId);
        const school = state.schools.find((s) => s.id === ta.schoolId);
        return { assignment: ta, task, school };
      })
      .filter((row) => row.task && row.school && row.task.academicYearId === selectedYearId)
      .filter((row) => {
        if (statusFilter !== 'all' && row.assignment.status !== statusFilter) return false;
        if (schoolFilter !== 'all' && row.assignment.schoolId !== schoolFilter) return false;
        return true;
      })
      .sort((a, b) => b.assignment.updatedAt.localeCompare(a.assignment.updatedAt));
  }, [schoolFilter, selectedYearId, state.schools, state.taskAssignments, state.tasks, statusFilter]);

  const activeRow = assignmentRows.find((r) => r.assignment.id === selectedAssignmentId) || null;

  function openAssignmentModal(assignmentId: string) {
    const row = assignmentRows.find((r) => r.assignment.id === assignmentId);
    if (!row) return;
    setSelectedAssignmentId(assignmentId);
    setSubText(row.assignment.currentText || '');
    setSubLink(row.assignment.currentLinkUrl || '');
    setSubActivityId(row.assignment.linkedActivityId || '');
    setSubFiles(row.assignment.attachments || []);
    setMentorFeedback(row.assignment.mentorFeedback || '');
    setExtendDeadline(row.assignment.deadlineOverride || row.task?.deadline || '');
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        stepNumber,
        deadline,
        priority,
        requiredEvidence,
        attachments: taskAttachments,
        targetType,
        targetDistrictIds,
        assignedSchoolIds,
        academicYearId: selectedYearId,
      }),
    });
    setTitle('');
    setDescription('');
    setRequiredEvidence('');
    setTaskAttachments([]);
    setCreateOpen(false);
    await onRefresh();
  }

  async function markInProgress(assignmentId: string) {
    await apiRequest(`/api/task-assignments/${assignmentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action: 'start' }),
    });
    await onRefresh();
  }

  async function submitWork(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRow) return;
    await apiRequest(`/api/task-assignments/${activeRow.assignment.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'submit',
        text: subText,
        linkUrl: subLink,
        linkedActivityId: subActivityId || null,
        attachments: subFiles,
      }),
    });
    setSelectedAssignmentId(null);
    await onRefresh();
  }

  async function reviewWork(decision: TaskStatus) {
    if (!activeRow) return;
    await apiRequest(`/api/task-assignments/${activeRow.assignment.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        action: 'review',
        decision,
        mentorFeedback,
        deadlineOverride: extendDeadline || undefined,
      }),
    });
    setSelectedAssignmentId(null);
    await onRefresh();
  }

  async function handleFileAttach(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<UploadedAttachment[]>>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const att = await uploadFile(file, false);
    setter((prev) => [...prev, att]);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {isMentorOrAdmin ? 'Vazifalar boshqaruvi' : 'Vazifalarim'}
          </h1>
          <p className="text-xs text-[#64748B] mt-1">
            Tayinlangan → Jarayonda → Topshirildi → Tasdiqlangan / Tuzatish so‘raldi → Qayta topshirildi
          </p>
        </div>
        {isMentorOrAdmin && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Yangi vazifa yaratish
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <Select
          aria-label="Holat filtri"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">Barcha holatlar</option>
          {(Object.keys(TASK_STATUS_META) as TaskStatus[]).map((st) => (
            <option key={st} value={st}>
              {TASK_STATUS_META[st].label}
            </option>
          ))}
        </Select>

        {isMentorOrAdmin && (
          <Select
            aria-label="Maktab filtri"
            value={schoolFilter}
            onChange={(e) => setSchoolFilter(e.target.value)}
            className="h-9 text-xs"
          >
            <option value="all">Barcha maktablar</option>
            {activeSchools.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
      </Card>

      {/* Task List */}
      {assignmentRows.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Vazifalar topilmadi"
          description="Tanlangan filtrlar bo‘yicha topshiriqlar mavjud emas."
        />
      ) : (
        <div className="space-y-3">
          {assignmentRows.map(({ assignment, task, school }) => {
            if (!task || !school) return null;
            const statusMeta = TASK_STATUS_META[assignment.status];
            const prioMeta = PRIORITY_META[task.priority];
            const dl = assignment.deadlineOverride || task.deadline;
            return (
              <Card key={assignment.id} className="p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#14532D]">{school.name}</span>
                      <span>·</span>
                      <span>{task.stepNumber}-qadam</span>
                      <span>·</span>
                      <span className={`font-semibold ${prioMeta.color}`}>
                        Muhimlik: {prioMeta.label}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Muddat: {formatUzDate(dl)}
                      </span>
                    </div>
                    <h2 className="text-base font-semibold text-[#0F172A]">{task.title}</h2>
                    <p className="text-xs text-[#64748B]">{task.description}</p>
                    {assignment.mentorFeedback && (
                      <div className="text-xs bg-amber-50/70 border border-amber-200 rounded-lg px-3 py-1.5 text-amber-900">
                        Mentor izohi: {assignment.mentorFeedback}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border whitespace-nowrap ${statusMeta.bg} ${statusMeta.text} ${statusMeta.border}`}
                    >
                      {statusMeta.label}
                    </span>
                    {!isMentorOrAdmin && assignment.status === 'tayinlangan' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markInProgress(assignment.id)}
                      >
                        Boshlash
                      </Button>
                    )}
                    <Button size="sm" onClick={() => openAssignmentModal(assignment.id)}>
                      {isMentorOrAdmin ? 'Tekshirish / Boshqarish' : 'Topshirish / Ko‘rish'}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal: Create Task */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Yangi vazifa yaratish"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={createTask} className="space-y-3">
          <div>
            <Label>Vazifa sarlavhasi</Label>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label>Tavsif va ko‘rsatmalar</Label>
            <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label>Bog‘liq qadam</Label>
              <Select
                className="w-full"
                value={stepNumber}
                onChange={(e) => setStepNumber(Number(e.target.value))}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n}>
                    {n}-qadam
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Muddat</Label>
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div>
              <Label>Muhimlik</Label>
              <Select
                className="w-full"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
              >
                <option value="yuqori">Yuqori</option>
                <option value="orta">O‘rta</option>
                <option value="past">Past</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Talab etiladigan dalil</Label>
            <Input
              value={requiredEvidence}
              onChange={(e) => setRequiredEvidence(e.target.value)}
              placeholder="Masalan: Hisoblagich surati va PDF dalolatnoma"
            />
          </div>

          <div>
            <Label>Qabul qiluvchi maktablar</Label>
            <Select
              className="w-full mb-2"
              value={targetType}
              onChange={(e) =>
                setTargetType(e.target.value as 'barchasi' | 'tuman' | 'maktablar')
              }
            >
              <option value="barchasi">Barcha biriktirilgan maktablar</option>
              <option value="tuman">Tanlangan tumanlar bo‘yicha</option>
              <option value="maktablar">Alohida tanlangan maktablar</option>
            </Select>

            {targetType === 'tuman' && (
              <div className="flex flex-wrap gap-3 p-3 rounded-xl border border-[#E2E8F0] text-xs">
                {state.districts.map((d) => (
                  <label key={d.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={targetDistrictIds.includes(d.id)}
                      onChange={(e) =>
                        setTargetDistrictIds((prev) =>
                          e.target.checked ? [...prev, d.id] : prev.filter((x) => x !== d.id)
                        )
                      }
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            )}

            {targetType === 'maktablar' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl border border-[#E2E8F0] text-xs max-h-40 overflow-y-auto">
                {activeSchools.map((s) => (
                  <label key={s.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={assignedSchoolIds.includes(s.id)}
                      onChange={(e) =>
                        setAssignedSchoolIds((prev) =>
                          e.target.checked ? [...prev, s.id] : prev.filter((x) => x !== s.id)
                        )
                      }
                    />
                    {s.name}
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit">Vazifani yuborish</Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Submit or Review Task */}
      <Modal
        open={activeRow !== null}
        onClose={() => setSelectedAssignmentId(null)}
        title={activeRow?.task?.title || 'Vazifa tafsiloti'}
        description={activeRow?.school?.name}
        maxWidth="max-w-2xl"
      >
        {activeRow && activeRow.task && (
          <div className="space-y-5">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] text-xs space-y-1">
              <div className="font-semibold text-[#0F172A]">Topshiriq sharti:</div>
              <p className="text-[#64748B]">{activeRow.task.description}</p>
              {activeRow.task.requiredEvidence && (
                <div className="text-[#14532D] pt-1">
                  Talab qilinadigan dalil: {activeRow.task.requiredEvidence}
                </div>
              )}
            </div>

            {/* Submission Form */}
            <form onSubmit={submitWork} className="space-y-3">
              <div>
                <Label>Bajarilgan ish hisoboti (matn)</Label>
                <Textarea
                  rows={3}
                  value={subText}
                  onChange={(e) => setSubText(e.target.value)}
                  placeholder="Vazifa bajarilishi haqida batafsil yozing..."
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Tashqi havola (Telegram/Drive, ixtiyoriy)</Label>
                  <Input
                    value={subLink}
                    onChange={(e) => setSubLink(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <Label>Mavjud tadbirni bog‘lash (ixtiyoriy)</Label>
                  <Select
                    className="w-full"
                    value={subActivityId}
                    onChange={(e) => setSubActivityId(e.target.value)}
                  >
                    <option value="">Tanlanmagan</option>
                    {state.activities
                      .filter((a) => a.schoolId === activeRow.assignment.schoolId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title}
                        </option>
                      ))}
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium cursor-pointer hover:bg-slate-50">
                  <Upload className="w-3.5 h-3.5" />
                  Fayl biriktirish
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => handleFileAttach(e, setSubFiles)}
                  />
                </label>

                {!isMentorOrAdmin && (
                  <Button type="submit">
                    <Send className="w-3.5 h-3.5" />
                    {activeRow.assignment.status === 'tuzatish_soraldi'
                      ? 'Qayta topshirish'
                      : 'Tekshiruvga topshirish'}
                  </Button>
                )}
              </div>

              {subFiles.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {subFiles.map((f) => (
                    <a
                      key={f.id}
                      href={f.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-xs hover:underline"
                    >
                      <FileText className="w-3 h-3" />
                      {f.name}
                    </a>
                  ))}
                </div>
              )}
            </form>

            {/* Previous Versions */}
            {activeRow.assignment.versions.length > 0 && (
              <div className="pt-3 border-t border-[#E2E8F0]">
                <div className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5 mb-2">
                  <History className="w-3.5 h-3.5" />
                  Avvalgi topshirish tarixi ({activeRow.assignment.versions.length})
                </div>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {activeRow.assignment.versions.map((v) => (
                    <div
                      key={v.version}
                      className="p-2.5 rounded-lg bg-slate-50 border border-[#E2E8F0] text-xs"
                    >
                      <div className="font-semibold text-[#0F172A]">
                        {v.version}-versiya · {formatUzDate(v.submittedAt)}
                      </div>
                      <p className="text-[#64748B] mt-0.5">{v.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Mentor Review Section */}
            {isMentorOrAdmin && (
              <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label>Muddatni uzaytirish (ixtiyoriy)</Label>
                    <Input
                      type="date"
                      value={extendDeadline}
                      onChange={(e) => setExtendDeadline(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label>Mentor izohi va fikri</Label>
                  <Textarea
                    rows={2}
                    value={mentorFeedback}
                    onChange={(e) => setMentorFeedback(e.target.value)}
                    placeholder="Maktabga fikr-mulohaza yozing..."
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => reviewWork('tuzatish_soraldi')}
                  >
                    Tuzatish so‘rash
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => reviewWork('tasdiqlangan')}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tasdiqlash
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
