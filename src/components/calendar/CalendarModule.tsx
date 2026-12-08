import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest } from '../../lib/api';
import { Button, Card, Input, Label, Modal, Select, Textarea } from '../ui/primitives';

const EVENT_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  muddat: { label: 'Vazifa muddati', color: 'bg-rose-50 text-rose-700 border-rose-200' },
  tadbir: { label: 'Maktab tadbiri', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  yigilish: { label: 'Mentor yig‘ilishi', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  trening: { label: 'Trening', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  ekologik_sana: { label: 'Ekologik sana', color: 'bg-teal-50 text-teal-800 border-teal-200' },
  audit: { label: 'Audit muddati', color: 'bg-amber-50 text-amber-800 border-amber-200' },
};

const UZ_CALENDAR_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

const UZ_WEEKDAYS = ['Dush', 'Sesh', 'Chor', 'Pay', 'Jum', 'Shan', 'Yak'];

export function CalendarModule({
  state,
  onRefresh,
}: {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
}) {
  const [view, setView] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(() => new Date('2026-12-07T00:00:00'));
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-12');
  const [eventType, setEventType] = useState('tadbir');

  // Combine explicit calendar events + task deadlines + school activities
  const allEvents = useMemo(() => {
    const items = [
      ...state.calendarEvents.map((e) => ({
        id: e.id,
        date: e.eventDate,
        title: e.title,
        type: e.eventType,
        description: e.description,
      })),
      ...state.tasks.map((t) => ({
        id: `task-${t.id}`,
        date: t.deadline,
        title: `Muddat: ${t.title}`,
        type: 'muddat',
        description: t.description,
      })),
      ...state.activities.map((a) => ({
        id: `act-${a.id}`,
        date: a.activityDate,
        title: a.title,
        type: 'tadbir',
        description: a.description,
      })),
    ];
    return items;
  }, [state.activities, state.calendarEvents, state.tasks]);

  const monthDays = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ dateStr: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [cursor]);

  const weekDays = useMemo(() => {
    const start = new Date(cursor);
    const offset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - offset);
    return Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + idx);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      return { dateStr, dayNum: d.getDate(), label: UZ_WEEKDAYS[idx] };
    });
  }, [cursor]);

  async function saveEvent(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/calendar', {
      method: 'POST',
      body: JSON.stringify({ title, description, eventDate, eventType }),
    });
    setTitle('');
    setDescription('');
    setModalOpen(false);
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Kalendar</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Vazifa muddatlari, ekologik sanalar, treninglar va maktab tadbirlari jadvali
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setView('month')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                view === 'month' ? 'bg-white shadow-xs text-[#0F172A]' : 'text-[#64748B]'
              }`}
            >
              Oylik
            </button>
            <button
              type="button"
              onClick={() => setView('week')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                view === 'week' ? 'bg-white shadow-xs text-[#0F172A]' : 'text-[#64748B]'
              }`}
            >
              Haftalik
            </button>
          </div>

          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Tadbir qo‘shish
          </Button>
        </div>
      </div>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#14532D]" />
            <h2 className="text-base font-bold text-[#0F172A]">
              {UZ_CALENDAR_MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              aria-label="Oldingi davr"
              onClick={() => {
                const d = new Date(cursor);
                if (view === 'month') d.setMonth(d.getMonth() - 1);
                else d.setDate(d.getDate() - 7);
                setCursor(d);
              }}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-label="Keyingi davr"
              onClick={() => {
                const d = new Date(cursor);
                if (view === 'month') d.setMonth(d.getMonth() + 1);
                else d.setDate(d.getDate() + 7);
                setCursor(d);
              }}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {view === 'month' ? (
          <div className="grid grid-cols-7 gap-2">
            {UZ_WEEKDAYS.map((w) => (
              <div key={w} className="text-[11px] font-semibold text-[#64748B] text-center py-1">
                {w}
              </div>
            ))}
            {monthDays.map((cell, idx) => {
              const dayEvents = cell.dateStr
                ? allEvents.filter((e) => e.date === cell.dateStr)
                : [];
              return (
                <div
                  key={idx}
                  className={`min-h-[92px] p-2 rounded-xl border text-xs ${
                    cell.dateStr
                      ? 'bg-white border-[#E2E8F0]'
                      : 'bg-slate-50/40 border-transparent'
                  }`}
                >
                  {cell.dayNum && (
                    <div className="font-semibold text-[#0F172A] mb-1 tabular-nums">
                      {cell.dayNum}
                    </div>
                  )}
                  <div className="space-y-1">
                    {dayEvents.slice(0, 2).map((ev) => {
                      const meta = EVENT_TYPE_LABELS[ev.type] || EVENT_TYPE_LABELS.tadbir;
                      return (
                        <div
                          key={ev.id}
                          title={ev.title}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border truncate ${meta.color}`}
                        >
                          {ev.title}
                        </div>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] text-[#64748B]">
                        +{dayEvents.length - 2} yana
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-7 gap-3">
            {weekDays.map((wd) => {
              const dayEvents = allEvents.filter((e) => e.date === wd.dateStr);
              return (
                <div
                  key={wd.dateStr}
                  className="p-3 rounded-xl border border-[#E2E8F0] bg-white min-h-[180px] space-y-2"
                >
                  <div className="text-xs font-bold text-[#0F172A] border-b border-[#E2E8F0] pb-1.5">
                    {wd.label} · {wd.dayNum}
                  </div>
                  {dayEvents.length === 0 ? (
                    <div className="text-[11px] text-[#64748B]">Tadbir yo‘q</div>
                  ) : (
                    dayEvents.map((ev) => {
                      const meta = EVENT_TYPE_LABELS[ev.type] || EVENT_TYPE_LABELS.tadbir;
                      return (
                        <div key={ev.id} className={`p-2 rounded-lg border text-[11px] ${meta.color}`}>
                          <div className="font-semibold">{ev.title}</div>
                          <div className="text-[10px] opacity-80 mt-0.5">{meta.label}</div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Kalendarga tadbir qo‘shish">
        <form onSubmit={saveEvent} className="space-y-3">
          <div>
            <Label>Nomi</Label>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Sana</Label>
              <Input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
            </div>
            <div>
              <Label>Turi</Label>
              <Select className="w-full" value={eventType} onChange={(e) => setEventType(e.target.value)}>
                <option value="tadbir">Maktab tadbiri</option>
                <option value="yigilish">Mentor yig‘ilishi</option>
                <option value="trening">Trening</option>
                <option value="ekologik_sana">Ekologik sana</option>
                <option value="audit">Audit topshirish sanasi</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Tavsif</Label>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
