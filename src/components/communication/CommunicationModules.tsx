import React, { useState } from 'react';
import {
  CheckCircle2,
  Megaphone,
  MessageSquare,
  Paperclip,
  Pin,
  Plus,
  Send,
} from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest, uploadFile } from '../../lib/api';
import { ROLE_LABELS, formatUzDate } from '../../utils/uzbek';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  Select,
  StatusText,
  Textarea,
} from '../ui/primitives';

export function AnnouncementsModule({
  state,
  onRefresh,
}: {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
}) {
  const isMentorOrAdmin =
    state.user.role === 'mentor' || state.user.role === 'administrator';
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [districtIds, setDistrictIds] = useState<string[]>([]);
  const [isPinned, setIsPinned] = useState(false);

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/announcements', {
      method: 'POST',
      body: JSON.stringify({
        title,
        content,
        targetDistrictIds: districtIds,
        isPinned,
      }),
    });
    setTitle('');
    setContent('');
    setDistrictIds([]);
    setOpen(false);
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">E’lonlar</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Mentor va administratorlar tomonidan maktablarga yuborilgan rasmiy xabarnomalar
          </p>
        </div>
        {isMentorOrAdmin && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            E’lon joylash
          </Button>
        )}
      </div>

      {state.announcements.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="E’lonlar mavjud emas"
          description="Hozircha yangi e’lon joylashtirilmagan."
        />
      ) : (
        <div className="space-y-4">
          {state.announcements.map((a) => (
            <Card key={a.id} className="p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                <div className="flex items-center gap-2">
                  {a.isPinned && (
                    <span className="inline-flex items-center gap-1 text-[#14532D] font-semibold">
                      <Pin className="w-3.5 h-3.5" />
                      Muhim
                    </span>
                  )}
                  <span>{a.authorName}</span>
                  <span>·</span>
                  <span>{formatUzDate(a.createdAt)}</span>
                </div>
                <span className="text-[11px]">
                  {a.targetDistrictIds.length === 0
                    ? 'Barcha maktablar uchun'
                    : a.targetDistrictIds
                        .map((id) => state.districts.find((d) => d.id === id)?.name)
                        .filter(Boolean)
                        .join(', ')}
                </span>
              </div>
              <h2 className="text-base font-bold text-[#0F172A]">{a.title}</h2>
              <p className="text-sm text-[#64748B] leading-relaxed">{a.content}</p>
            </Card>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Yangi e’lon yaratish">
        <form onSubmit={publish} className="space-y-3">
          <div>
            <Label>Sarlavha</Label>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div>
            <Label>Matn</Label>
            <Textarea rows={4} required value={content} onChange={(e) => setContent(e.target.value)} />
          </div>
          <div>
            <Label>Tumanlarga yo‘naltirish (bo‘sh qolsa barchaga boradi)</Label>
            <div className="flex flex-wrap gap-3 text-xs pt-1">
              {state.districts.map((d) => (
                <label key={d.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={districtIds.includes(d.id)}
                    onChange={(e) =>
                      setDistrictIds((prev) =>
                        e.target.checked ? [...prev, d.id] : prev.filter((x) => x !== d.id)
                      )
                    }
                  />
                  {d.name}
                </label>
              ))}
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
            Yuqoriga qadab qo‘yish (Muhim)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Chop etish</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SupportModule({
  state,
  onRefresh,
}: {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    state.supportConversations[0]?.id || null
  );
  const [replyText, setReplyText] = useState('');
  const [replyAttachment, setReplyAttachment] = useState<{ url: string; name: string } | null>(
    null
  );
  const [newOpen, setNewOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [firstText, setFirstText] = useState('');
  const [targetSchoolId, setTargetSchoolId] = useState(state.schools[0]?.id || '');

  const activeConvo =
    state.supportConversations.find((c) => c.id === selectedId) ||
    state.supportConversations[0] ||
    null;

  async function createThread(e: React.FormEvent) {
    e.preventDefault();
    const res = await apiRequest<{ conversation: { id: string } }>('/api/support', {
      method: 'POST',
      body: JSON.stringify({
        schoolId: targetSchoolId,
        subject,
        text: firstText,
      }),
    });
    setSubject('');
    setFirstText('');
    setNewOpen(false);
    setSelectedId(res.conversation.id);
    await onRefresh();
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConvo || !replyText.trim()) return;
    await apiRequest(`/api/support/${activeConvo.id}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        text: replyText,
        attachmentUrl: replyAttachment?.url,
        attachmentName: replyAttachment?.name,
      }),
    });
    setReplyText('');
    setReplyAttachment(null);
    await onRefresh();
  }

  async function toggleResolved(id: string, current: 'ochiq' | 'hal_qilingan') {
    await apiRequest(`/api/support/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: current === 'hal_qilingan' ? 'ochiq' : 'hal_qilingan',
      }),
    });
    await onRefresh();
  }

  async function handleAttach(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const att = await uploadFile(file, false);
    setReplyAttachment({ url: att.url, name: att.name });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            {state.user.role === 'coordinator' ? 'Mentor bilan aloqa' : 'Murojaatlar'}
          </h1>
          <p className="text-xs text-[#64748B] mt-1">
            Maktab koordinatorlari va mentor o‘rtasidagi savol-javoblar hamda uslubiy yordam
          </p>
        </div>
        <Button size="sm" onClick={() => setNewOpen(true)}>
          <Plus className="w-3.5 h-3.5" />
          Yangi murojaat
        </Button>
      </div>

      {state.supportConversations.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="Murojaatlar yo‘q"
          description="Savol yoki texnik yordam kerak bo‘lsa, yangi murojaat yarating."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-4 divide-y divide-[#E2E8F0] overflow-hidden">
            {state.supportConversations.map((c) => {
              const school = state.schools.find((s) => s.id === c.schoolId);
              const isSelected = activeConvo?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#ECFDF5]/60' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#14532D] truncate">
                      {school?.name}
                    </span>
                    <StatusText
                      label={c.status === 'hal_qilingan' ? 'Hal qilingan' : 'Ochiq'}
                      tone={c.status === 'hal_qilingan' ? 'emerald' : 'amber'}
                    />
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A] mt-1 line-clamp-1">
                    {c.subject}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-1">
                    {c.messages.length} ta xabar · {formatUzDate(c.updatedAt)}
                  </div>
                </button>
              );
            })}
          </Card>

          {activeConvo && (
            <Card className="lg:col-span-8 p-5 flex flex-col justify-between min-h-[420px]">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                  <div>
                    <h2 className="text-base font-bold text-[#0F172A]">{activeConvo.subject}</h2>
                    <div className="text-xs text-[#64748B]">
                      {state.schools.find((s) => s.id === activeConvo.schoolId)?.name}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleResolved(activeConvo.id, activeConvo.status)}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {activeConvo.status === 'hal_qilingan'
                      ? 'Qayta ochish'
                      : 'Hal qilingan deb belgilash'}
                  </Button>
                </div>

                <div className="py-4 space-y-3 max-h-72 overflow-y-auto">
                  {activeConvo.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border text-xs ${
                        m.senderRole === 'coordinator'
                          ? 'bg-slate-50 border-[#E2E8F0]'
                          : 'bg-[#ECFDF5]/60 border-[#A7F3D0]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F172A]">
                          {m.senderName} ({ROLE_LABELS[m.senderRole]})
                        </span>
                        <span className="text-[11px] text-[#64748B]">
                          {formatUzDate(m.createdAt)}
                        </span>
                      </div>
                      <p className="text-[#0F172A] mt-1.5 leading-relaxed">{m.text}</p>
                      {m.attachmentUrl && (
                        <a
                          href={m.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 mt-2 text-[#14532D] font-semibold hover:underline"
                        >
                          <Paperclip className="w-3 h-3" />
                          {m.attachmentName || 'Fayl'}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={sendReply} className="pt-3 border-t border-[#E2E8F0] space-y-2">
                <Textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Javob yozing..."
                />
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer">
                    <Paperclip className="w-3.5 h-3.5" />
                    {replyAttachment ? replyAttachment.name : 'Fayl biriktirish'}
                    <input type="file" className="hidden" onChange={handleAttach} />
                  </label>
                  <Button type="submit" size="sm">
                    <Send className="w-3.5 h-3.5" />
                    Yuborish
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Yangi murojaat yuborish">
        <form onSubmit={createThread} className="space-y-3">
          {state.user.role !== 'coordinator' && (
            <div>
              <Label>Maktab</Label>
              <Select
                className="w-full"
                value={targetSchoolId}
                onChange={(e) => setTargetSchoolId(e.target.value)}
              >
                {state.schools.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <Label>Mavzu</Label>
            <Input required value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div>
            <Label>Savol yoki murojaat matni</Label>
            <Textarea rows={3} required value={firstText} onChange={(e) => setFirstText(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setNewOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Yuborish</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
