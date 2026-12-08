import React, { useMemo, useState } from 'react';
import { Download, Eye, FileText, FolderOpen, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest, uploadFile } from '../../lib/api';
import type { ResourceItem } from '../../types/domain';
import { formatUzDate } from '../../utils/uzbek';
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

const CATEGORIES: ResourceItem['category'][] = [
  'Rasmiy qo‘llanmalar',
  'PDF hujjatlar',
  'Word shablonlar',
  'Excel shablonlar',
  'Taqdimotlar',
  'Video darslar',
  'Namuna loyihalar',
  '7 qadam yo‘riqnomalari',
];

export function ResourcesModule({
  state,
  onRefresh,
}: {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
}) {
  const isMentorOrAdmin =
    state.user.role === 'mentor' || state.user.role === 'administrator';
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [previewItem, setPreviewItem] = useState<ResourceItem | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ResourceItem['category']>('Rasmiy qo‘llanmalar');
  const [fileType, setFileType] = useState<ResourceItem['fileType']>('PDF');
  const [fileUrl, setFileUrl] = useState('');
  const [stepNumber, setStepNumber] = useState('');

  const filtered = useMemo(() => {
    return state.resources.filter((r) => {
      if (catFilter !== 'all' && r.category !== catFilter) return false;
      if (
        search.trim() &&
        !r.title.toLowerCase().includes(search.toLowerCase()) &&
        !r.description.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [catFilter, search, state.resources]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const att = await uploadFile(file, true);
    setFileUrl(att.url);
    if (!title) setTitle(file.name);
  }

  async function saveResource(e: React.FormEvent) {
    e.preventDefault();
    await apiRequest('/api/resources', {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        category,
        fileType,
        fileUrl: fileUrl || '/api/resources/sample/resurs.txt',
        stepNumber: stepNumber ? Number(stepNumber) : null,
      }),
    });
    setTitle('');
    setDescription('');
    setFileUrl('');
    setAddOpen(false);
    await onRefresh();
  }

  async function deleteResource(id: string) {
    await apiRequest(`/api/resources/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Resurslar kutubxonasi
          </h1>
          <p className="text-xs text-[#64748B] mt-1">
            7 qadam yo‘riqnomalari, Excel audit shablonlari, taqdimotlar va video darslar
          </p>
        </div>
        {isMentorOrAdmin && (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="w-3.5 h-3.5" />
            Resurs yuklash
          </Button>
        )}
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Resurs nomi bo‘yicha qidirish..."
            className="pl-9 h-9 text-xs"
          />
        </div>
        <Select
          aria-label="Kategoriya filtri"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-9 text-xs"
        >
          <option value="all">Barcha bo‘limlar</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="Resurslar topilmadi"
          description="Qidiruv so‘zini o‘zgartiring yoki yangi uslubiy material yuklang."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((r) => (
            <Card key={r.id} className="p-5 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>{r.category}</span>
                  <span className="font-mono font-semibold text-[#14532D]">{r.fileType}</span>
                </div>
                <h2 className="text-sm font-bold text-[#0F172A] mt-2">{r.title}</h2>
                <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">{r.description}</p>
              </div>
              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#64748B]">{formatUzDate(r.createdAt)}</span>
                <div className="flex items-center gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setPreviewItem(r)}>
                    <Eye className="w-3.5 h-3.5" />
                    Ko‘rish
                  </Button>
                  <a
                    href={r.fileUrl}
                    download
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#ECFDF5] text-[#14532D] font-medium hover:bg-[#D1FAE5]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Yuklash
                  </a>
                  {isMentorOrAdmin && (
                    <button
                      type="button"
                      aria-label="Resursni o‘chirish"
                      onClick={() => deleteResource(r.id)}
                      className="p-1.5 text-[#64748B] hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      <Modal
        open={previewItem !== null}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.title || ''}
        description={previewItem?.category}
      >
        {previewItem && (
          <div className="space-y-4 text-xs">
            <p className="text-sm text-[#0F172A]">{previewItem.description}</p>
            <div className="p-4 rounded-xl bg-slate-50 border border-[#E2E8F0] space-y-1">
              <div>
                <span className="text-[#64748B]">Fayl turi:</span>{' '}
                <strong>{previewItem.fileType}</strong>
              </div>
              <div>
                <span className="text-[#64748B]">Yuklagan:</span>{' '}
                <strong>{previewItem.uploadedByName}</strong>
              </div>
              {previewItem.stepNumber && (
                <div>
                  <span className="text-[#64748B]">Bog‘liq bosqich:</span>{' '}
                  <strong>{previewItem.stepNumber}-qadam</strong>
                </div>
              )}
            </div>
            <div className="flex justify-end">
              <a
                href={previewItem.fileUrl}
                download
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#14532D] text-white font-medium"
              >
                <Download className="w-4 h-4" />
                Faylni yuklab olish
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Resource Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Yangi resurs qo‘shish">
        <form onSubmit={saveResource} className="space-y-3">
          <div>
            <Label>Resurs nomi</Label>
            <Input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Kategoriya</Label>
              <Select
                className="w-full"
                value={category}
                onChange={(e) => setCategory(e.target.value as ResourceItem['category'])}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
            <div>
              <Label>Fayl turi</Label>
              <Select
                className="w-full"
                value={fileType}
                onChange={(e) => setFileType(e.target.value as ResourceItem['fileType'])}
              >
                <option value="PDF">PDF</option>
                <option value="DOCX">DOCX</option>
                <option value="XLSX">XLSX</option>
                <option value="PPTX">PPTX</option>
                <option value="VIDEO">VIDEO</option>
                <option value="LINK">HAVOLA</option>
              </Select>
            </div>
          </div>
          <div>
            <Label>Tavsif</Label>
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <Label>Fayl yuklash yoki havola kiritish</Label>
            <div className="flex items-center gap-2">
              <Input
                value={fileUrl}
                onChange={(e) => setFileUrl(e.target.value)}
                placeholder="https://... yoki fayl yuklang"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium cursor-pointer shrink-0 hover:bg-slate-50">
                <Upload className="w-3.5 h-3.5" />
                Yuklash
                <input type="file" className="hidden" onChange={handleUpload} />
              </label>
            </div>
          </div>
          <div>
            <Label>Bog‘liq qadam (ixtiyoriy)</Label>
            <Select className="w-full" value={stepNumber} onChange={(e) => setStepNumber(e.target.value)}>
              <option value="">Umumiy</option>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={String(n)}>{n}-qadam</option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setAddOpen(false)}>Bekor qilish</Button>
            <Button type="submit">Saqlash</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
