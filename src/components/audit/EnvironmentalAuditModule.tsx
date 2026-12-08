import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import { apiRequest, uploadFile } from '../../lib/api';
import {
  calculateAuditStandards,
  calculateAverage,
  calculateBenchmarkDelta,
  calculateBiodiversityTotals,
  calculateGreenAreaPercent,
  calculatePerStudent,
  calculatePercentChange,
  calculateSum,
  calculateTotalWasteKg,
  calculateWasteComposition,
} from '../../utils/calculations';
import type { SchoolTechLevel } from '../../types/domain';
import { UZ_MONTHS, formatNumberUz } from '../../utils/uzbek';
import {
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Modal,
  SafeImage,
  Select,
  Textarea,
} from '../ui/primitives';

const WASTE_COLORS = ['#14532D', '#10B981', '#84CC16', '#0EA5E9', '#64748B', '#CBD5E1'];

interface EnvironmentalAuditModuleProps {
  state: WorkspaceState;
  selectedYearId: string;
  fixedSchoolId?: string;
  onRefresh: () => Promise<void>;
}

export function EnvironmentalAuditModule({
  state,
  selectedYearId,
  fixedSchoolId,
  onRefresh,
}: EnvironmentalAuditModuleProps) {
  const activeSchools = useMemo(
    () => state.schools.filter((s) => !s.archived),
    [state.schools]
  );

  const [selectedSchoolId, setSelectedSchoolId] = useState<string>(
    fixedSchoolId || activeSchools[0]?.id || ''
  );
  const currentSchoolId = fixedSchoolId || selectedSchoolId || activeSchools[0]?.id || '';
  const currentSchool = activeSchools.find((s) => s.id === currentSchoolId);

  const [tab, setTab] = useState<'charts' | 'entry' | 'compare'>('charts');
  const [perStudentMode, setPerStudentMode] = useState(false);

  // Monthly Audit Form Modal / State
  const [monthModalOpen, setMonthModalOpen] = useState(false);
  const [formMonthIndex, setFormMonthIndex] = useState<number>(12);
  const [waterLiters, setWaterLiters] = useState('');
  const [waterBenchmark, setWaterBenchmark] = useState('');
  const [electricityKwh, setElectricityKwh] = useState('');
  const [electricityBenchmark, setElectricityBenchmark] = useState('');
  const [paperKg, setPaperKg] = useState('');
  const [plasticKg, setPlasticKg] = useState('');
  const [organicKg, setOrganicKg] = useState('');
  const [glassKg, setGlassKg] = useState('');
  const [metalKg, setMetalKg] = useState('');
  const [otherWasteKg, setOtherWasteKg] = useState('');
  const [peHours, setPeHours] = useState('');
  const [sportsCount, setSportsCount] = useState('');
  const [studentPart, setStudentPart] = useState('');
  const [lifestyleNote, setLifestyleNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Territory Form
  const existingTerritory = useMemo(
    () =>
      state.territories.find(
        (t) => t.schoolId === currentSchoolId && t.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.territories]
  );
  const [territoryModalOpen, setTerritoryModalOpen] = useState(false);
  const [totalAreaSqm, setTotalAreaSqm] = useState('');
  const [greenAreaSqm, setGreenAreaSqm] = useState('');
  const [buildingAreaSqm, setBuildingAreaSqm] = useState('');
  const [otherAreaSqm, setOtherAreaSqm] = useState('');
  const [satelliteUrl, setSatelliteUrl] = useState('');

  // Biodiversity Form
  const [bioModalOpen, setBioModalOpen] = useState(false);
  const [bioCategory, setBioCategory] = useState<
    'Daraxtlar' | 'Butalar' | 'Gullar' | 'Ko‘chatlar' | 'Boshqa o‘simliklar'
  >('Daraxtlar');
  const [bioSpecies, setBioSpecies] = useState('');
  const [bioQty, setBioQty] = useState('');
  const [bioDate, setBioDate] = useState('2026-11-15');
  const [bioNotes, setBioNotes] = useState('');
  const [bioPhoto, setBioPhoto] = useState('');

  // School Standard Parameters Modal
  const [stdModalOpen, setStdModalOpen] = useState(false);
  const [stdStudentCount, setStdStudentCount] = useState('');
  const [stdHasDormitory, setStdHasDormitory] = useState(false);
  const [stdTechLevel, setStdTechLevel] = useState<SchoolTechLevel>('texnik_taminlangan');
  const [stdShiftsCount, setStdShiftsCount] = useState<'1' | '2'>('1');
  const [stdDaysPerMonth, setStdDaysPerMonth] = useState('');

  // Comparison filters
  const [compareDistrict, setCompareDistrict] = useState('all');

  const standards = useMemo(
    () => calculateAuditStandards(currentSchool, existingTerritory),
    [currentSchool, existingTerritory]
  );

  const schoolAudits = useMemo(() => {
    const order = UZ_MONTHS.map((m) => m.index);
    return state.auditRecords
      .filter((a) => a.schoolId === currentSchoolId && a.academicYearId === selectedYearId)
      .sort((a, b) => order.indexOf(a.monthIndex) - order.indexOf(b.monthIndex));
  }, [currentSchoolId, selectedYearId, state.auditRecords]);

  const schoolBiodiversity = useMemo(
    () =>
      state.biodiversityRecords.filter(
        (b) => b.schoolId === currentSchoolId && b.academicYearId === selectedYearId
      ),
    [currentSchoolId, selectedYearId, state.biodiversityRecords]
  );

  // Computed Audit Summary KPIs (never treat missing as 0, always student-derived standards)
  const summary = useMemo(() => {
    const totalWater = calculateSum(schoolAudits.map((a) => a.waterLiters));
    const avgWater = calculateAverage(schoolAudits.map((a) => a.waterLiters));
    const totalElec = calculateSum(schoolAudits.map((a) => a.electricityKwh));
    const avgElec = calculateAverage(schoolAudits.map((a) => a.electricityKwh));
    const wasteComp = calculateWasteComposition(schoolAudits);
    const avgWaste = calculateAverage(schoolAudits.map((a) => calculateTotalWasteKg(a)));
    const greenPct = calculateGreenAreaPercent(existingTerritory);
    const bioTotals = calculateBiodiversityTotals(schoolBiodiversity);
    const avgPeHours = calculateAverage(schoolAudits.map((a) => a.peHoursPerGrade));

    const last = schoolAudits[schoolAudits.length - 1];
    const prev = schoolAudits[schoolAudits.length - 2];
    const waterMoM = calculatePercentChange(last?.waterLiters, prev?.waterLiters);
    const elecMoM = calculatePercentChange(last?.electricityKwh, prev?.electricityKwh);
    const waterBenchDelta = calculateBenchmarkDelta(
      last?.waterLiters,
      last?.waterBenchmarkLiters ?? standards.monthlyWaterNormLiters
    );
    const treeFulfillmentPct =
      standards.requiredTreesCount && standards.requiredTreesCount > 0
        ? Math.round((bioTotals.treeCount / standards.requiredTreesCount) * 100)
        : null;

    return {
      totalWater,
      avgWater,
      totalElec,
      avgElec,
      wasteComp,
      avgWaste,
      greenPct,
      bioTotals,
      avgPeHours,
      waterMoM,
      elecMoM,
      waterBenchDelta,
      treeFulfillmentPct,
      lastMonthLabel: last?.monthLabel || null,
    };
  }, [existingTerritory, schoolAudits, schoolBiodiversity, standards]);

  // Chart Datasets
  const waterElectricitySeries = useMemo(() => {
    const studentDiv =
      perStudentMode && currentSchool?.studentCount ? currentSchool.studentCount : null;

    return schoolAudits.map((a) => {
      const effectiveWaterBench = a.waterBenchmarkLiters ?? standards.monthlyWaterNormLiters;
      const effectiveElecBench = a.electricityBenchmarkKwh ?? standards.monthlyElectricityNormKwh;
      return {
        oy: a.monthLabel,
        suv: studentDiv ? calculatePerStudent(a.waterLiters, studentDiv) : a.waterLiters,
        suvMeyor: studentDiv
          ? calculatePerStudent(effectiveWaterBench, studentDiv)
          : effectiveWaterBench,
        elektr: studentDiv
          ? calculatePerStudent(a.electricityKwh, studentDiv)
          : a.electricityKwh,
        elektrMeyor: studentDiv
          ? calculatePerStudent(effectiveElecBench, studentDiv)
          : effectiveElecBench,
        qogoz: a.paperKg,
        plastik: a.plasticKg,
        organik: a.organicKg,
        shisha: a.glassKg,
        metall: a.metalKg,
        boshqa: a.otherWasteKg,
        jamiChiqindi: calculateTotalWasteKg(a),
        chiqindiMeyor: standards.monthlyWasteNormKg,
        jismoniySoat: a.peHoursPerGrade,
        jismoniyMeyor: standards.weeklyPeHoursPerStudent,
        sportTadbir: a.sportsActivitiesCount,
        qatnashchi: a.studentParticipationCount,
      };
    });
  }, [currentSchool?.studentCount, perStudentMode, schoolAudits, standards]);

  const territoryPieData = useMemo(() => {
    if (
      !existingTerritory ||
      existingTerritory.totalAreaSqm === null ||
      existingTerritory.greenAreaSqm === null
    ) {
      return [];
    }
    const green = existingTerritory.greenAreaSqm;
    const building = existingTerritory.buildingAreaSqm ?? 0;
    const other = Math.max(
      0,
      existingTerritory.totalAreaSqm - green - building
    );
    return [
      { name: 'Yashil hudud', value: green, color: '#10B981' },
      { name: 'Bino maydoni', value: building, color: '#14532D' },
      { name: 'Boshqa hudud', value: other, color: '#CBD5E1' },
    ].filter((x) => x.value > 0);
  }, [existingTerritory]);

  const comparisonData = useMemo(() => {
    return activeSchools
      .filter((s) => compareDistrict === 'all' || s.districtId === compareDistrict)
      .map((s) => {
        const recs = state.auditRecords.filter(
          (a) => a.schoolId === s.id && a.academicYearId === selectedYearId
        );
        const avgWater = calculateAverage(recs.map((r) => r.waterLiters));
        const avgElec = calculateAverage(recs.map((r) => r.electricityKwh));
        const ter = state.territories.find(
          (t) => t.schoolId === s.id && t.academicYearId === selectedYearId
        );
        const div = perStudentMode && s.studentCount ? s.studentCount : null;
        return {
          maktab: s.name.replace('Navoiy shahar ', '').replace(' tumani ', ' '),
          suv: div ? calculatePerStudent(avgWater, div) : avgWater,
          elektr: div ? calculatePerStudent(avgElec, div) : avgElec,
          yashilFoiz: calculateGreenAreaPercent(ter),
        };
      });
  }, [activeSchools, compareDistrict, perStudentMode, selectedYearId, state.auditRecords, state.territories]);

  function openStandardSettings() {
    setStdStudentCount(
      currentSchool?.studentCount != null ? String(currentSchool.studentCount) : ''
    );
    setStdHasDormitory(Boolean(currentSchool?.hasDormitory));
    setStdTechLevel(currentSchool?.techLevel === 'orta' ? 'orta' : 'texnik_taminlangan');
    setStdShiftsCount(currentSchool?.shiftsCount === 2 ? '2' : '1');
    setStdDaysPerMonth(
      currentSchool?.auditDaysPerMonth != null ? String(currentSchool.auditDaysPerMonth) : ''
    );
    setStdModalOpen(true);
  }

  async function saveStandardSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!currentSchool) return;
    setSaving(true);
    try {
      await apiRequest(`/api/schools/${currentSchool.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          studentCount: stdStudentCount ? Number(stdStudentCount) : null,
          hasDormitory: stdHasDormitory,
          techLevel: stdTechLevel,
          shiftsCount: Number(stdShiftsCount) as 1 | 2,
          auditDaysPerMonth: stdDaysPerMonth ? Number(stdDaysPerMonth) : null,
        }),
      });
      await onRefresh();
      setStdModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  function openMonthEditor(monthIdx?: number) {
    const idx = monthIdx ?? 12;
    const existing = schoolAudits.find((a) => a.monthIndex === idx);
    setFormMonthIndex(idx);
    setWaterLiters(existing?.waterLiters != null ? String(existing.waterLiters) : '');
    const defaultWaterBench =
      existing?.waterBenchmarkLiters ?? standards.monthlyWaterNormLiters;
    setWaterBenchmark(defaultWaterBench != null ? String(defaultWaterBench) : '');
    setElectricityKwh(
      existing?.electricityKwh != null ? String(existing.electricityKwh) : ''
    );
    const defaultElecBench =
      existing?.electricityBenchmarkKwh ?? standards.monthlyElectricityNormKwh;
    setElectricityBenchmark(defaultElecBench != null ? String(defaultElecBench) : '');
    setPaperKg(existing?.paperKg != null ? String(existing.paperKg) : '');
    setPlasticKg(existing?.plasticKg != null ? String(existing.plasticKg) : '');
    setOrganicKg(existing?.organicKg != null ? String(existing.organicKg) : '');
    setGlassKg(existing?.glassKg != null ? String(existing.glassKg) : '');
    setMetalKg(existing?.metalKg != null ? String(existing.metalKg) : '');
    setOtherWasteKg(existing?.otherWasteKg != null ? String(existing.otherWasteKg) : '');
    setPeHours(existing?.peHoursPerGrade != null ? String(existing.peHoursPerGrade) : '');
    setSportsCount(
      existing?.sportsActivitiesCount != null ? String(existing.sportsActivitiesCount) : ''
    );
    setStudentPart(
      existing?.studentParticipationCount != null
        ? String(existing.studentParticipationCount)
        : ''
    );
    setLifestyleNote(existing?.customLifestyleNote || '');
    setError(null);
    setMonthModalOpen(true);
  }

  async function saveMonthlyAudit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const mObj = UZ_MONTHS.find((m) => m.index === formMonthIndex);
      await apiRequest('/api/audit/monthly', {
        method: 'PUT',
        body: JSON.stringify({
          schoolId: currentSchoolId,
          academicYearId: selectedYearId,
          monthIndex: formMonthIndex,
          monthLabel: mObj?.label || `${formMonthIndex}-oy`,
          waterLiters: waterLiters === '' ? null : Number(waterLiters),
          waterBenchmarkLiters: waterBenchmark === '' ? null : Number(waterBenchmark),
          electricityKwh: electricityKwh === '' ? null : Number(electricityKwh),
          electricityBenchmarkKwh:
            electricityBenchmark === '' ? null : Number(electricityBenchmark),
          paperKg: paperKg === '' ? null : Number(paperKg),
          plasticKg: plasticKg === '' ? null : Number(plasticKg),
          organicKg: organicKg === '' ? null : Number(organicKg),
          glassKg: glassKg === '' ? null : Number(glassKg),
          metalKg: metalKg === '' ? null : Number(metalKg),
          otherWasteKg: otherWasteKg === '' ? null : Number(otherWasteKg),
          peHoursPerGrade: peHours === '' ? null : Number(peHours),
          sportsActivitiesCount: sportsCount === '' ? null : Number(sportsCount),
          studentParticipationCount: studentPart === '' ? null : Number(studentPart),
          customLifestyleNote: lifestyleNote,
        }),
      });
      await onRefresh();
      setMonthModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik.');
    } finally {
      setSaving(false);
    }
  }

  function openTerritoryEditor() {
    setTotalAreaSqm(
      existingTerritory?.totalAreaSqm != null ? String(existingTerritory.totalAreaSqm) : ''
    );
    setGreenAreaSqm(
      existingTerritory?.greenAreaSqm != null ? String(existingTerritory.greenAreaSqm) : ''
    );
    setBuildingAreaSqm(
      existingTerritory?.buildingAreaSqm != null ? String(existingTerritory.buildingAreaSqm) : ''
    );
    setOtherAreaSqm(
      existingTerritory?.otherAreaSqm != null ? String(existingTerritory.otherAreaSqm) : ''
    );
    setSatelliteUrl(existingTerritory?.satelliteImageUrl || '');
    setTerritoryModalOpen(true);
  }

  async function saveTerritory(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/audit/territory', {
        method: 'PUT',
        body: JSON.stringify({
          schoolId: currentSchoolId,
          academicYearId: selectedYearId,
          totalAreaSqm: totalAreaSqm === '' ? null : Number(totalAreaSqm),
          greenAreaSqm: greenAreaSqm === '' ? null : Number(greenAreaSqm),
          buildingAreaSqm: buildingAreaSqm === '' ? null : Number(buildingAreaSqm),
          otherAreaSqm: otherAreaSqm === '' ? null : Number(otherAreaSqm),
          satelliteImageUrl: satelliteUrl,
        }),
      });
      await onRefresh();
      setTerritoryModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function saveBiodiversity(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/audit/biodiversity', {
        method: 'POST',
        body: JSON.stringify({
          schoolId: currentSchoolId,
          academicYearId: selectedYearId,
          category: bioCategory,
          speciesName: bioSpecies,
          quantity: Number(bioQty || 0),
          inventoryDate: bioDate,
          photoUrl: bioPhoto,
          notes: bioNotes,
        }),
      });
      setBioSpecies('');
      setBioQty('');
      setBioNotes('');
      setBioPhoto('');
      await onRefresh();
      setBioModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function deleteBiodiversity(id: string) {
    await apiRequest(`/api/audit/biodiversity/${id}`, { method: 'DELETE' });
    await onRefresh();
  }

  async function handleFileUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const att = await uploadFile(file, true);
    setter(att.url);
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0F172A]">
            Barqarorlikning ekologik auditi
          </h2>
          <p className="text-xs text-[#64748B] mt-1">
            Ma’lumotlar kiritilganda barcha grafiklar va foiz o‘zgarishlari avtomatik hisoblanadi.
            Bo‘sh kataklar nol sifatida hisoblanmaydi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!fixedSchoolId && activeSchools.length > 1 && (
            <Select
              aria-label="Maktabni tanlash"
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

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('charts')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                tab === 'charts' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B]'
              }`}
            >
              Grafiklar va tahlil
            </button>
            <button
              type="button"
              onClick={() => setTab('entry')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                tab === 'entry' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B]'
              }`}
            >
              Ma’lumot kiritish
            </button>
            {!fixedSchoolId && activeSchools.length > 1 && (
              <button
                type="button"
                onClick={() => setTab('compare')}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                  tab === 'compare' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#64748B]'
                }`}
              >
                Maktablarni solishtirish
              </button>
            )}
          </div>

          <Button size="sm" onClick={() => openMonthEditor()}>
            <Plus className="w-3.5 h-3.5" />
            Oylik audit kiritish
          </Button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="p-4">
          <div className="text-xs text-[#64748B]">O‘rtacha oylik suv</div>
          <div className="text-xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {summary.avgWater !== null ? `${formatNumberUz(summary.avgWater)} l` : '—'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            {standards.monthlyWaterNormLiters !== null
              ? `Me’yor: ${formatNumberUz(standards.monthlyWaterNormLiters)} l/oy`
              : summary.waterMoM !== null
              ? `Oxirgi oy: ${summary.waterMoM > 0 ? '+' : ''}${summary.waterMoM}%`
              : 'O‘quvchilar soni kiritilmagan'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">O‘rtacha elektr sarfi</div>
          <div className="text-xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {summary.avgElec !== null ? `${formatNumberUz(summary.avgElec)} kW·s` : '—'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            {standards.monthlyElectricityNormKwh !== null
              ? `Me’yor: ${formatNumberUz(standards.monthlyElectricityNormKwh)} kW·s/oy`
              : 'Bino maydoni kiritilmagan'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">O‘rtacha oylik chiqindi</div>
          <div className="text-xl font-bold text-[#0F172A] mt-1 tabular-nums">
            {summary.avgWaste !== null
              ? `${formatNumberUz(summary.avgWaste, 1)} kg`
              : '—'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            {standards.monthlyWasteNormKg !== null
              ? `Me’yor: ${formatNumberUz(standards.monthlyWasteNormKg, 1)} kg/oy`
              : 'Chiqindi ma’lumoti yo‘q'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Daraxtlar standarti (5–7 m)</div>
          <div className="text-xl font-bold text-[#14532D] mt-1 tabular-nums">
            {formatNumberUz(summary.bioTotals.treeCount)}
            {standards.requiredTreesCount !== null
              ? ` / ${formatNumberUz(standards.requiredTreesCount)}`
              : ' dona'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            {summary.treeFulfillmentPct !== null
              ? `1 odam = 1 daraxt (${summary.treeFulfillmentPct}% bajarildi)`
              : 'O‘quvchilar soniga ko‘ra'}
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs text-[#64748B]">Haftalik jismoniy faollik</div>
          <div className="text-xl font-bold text-[#10B981] mt-1 tabular-nums">
            {summary.avgPeHours !== null ? `${summary.avgPeHours} soat` : '—'}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">
            Standart me’yor: {standards.weeklyPeHoursPerStudent} soat / hafta
          </div>
        </Card>
      </div>

      {/* Student-derived Official Eco-Schools Standards Panel */}
      {currentSchool && (
        <Card className="p-4 space-y-3 bg-slate-50/70">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold text-[#14532D]">
                O‘quvchilar soni va maktab turiga ko‘ra hisoblangan standart me’yorlar
              </h3>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                {currentSchool.name} ·{' '}
                <strong>
                  {standards.studentCount
                    ? `${formatNumberUz(standards.studentCount)} nafar o‘quvchi`
                    : 'O‘quvchilar soni kiritilmagan'}
                </strong>{' '}
                · {standards.hasDormitory ? 'Yotoqxonasi bor' : 'Kunduzgi maktab'} ·{' '}
                {standards.techLevel === 'orta' ? 'O‘rta darajadagi' : 'Texnik ta’minlangan'} ·{' '}
                {standards.shiftsCount}-smena · {standards.daysPerMonth} kun/oy
                {standards.buildingAreaSqm
                  ? ` · Bino: ${formatNumberUz(standards.buildingAreaSqm)} m²`
                  : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {currentSchool.studentCount && tab === 'charts' && (
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] cursor-pointer mr-2">
                  <input
                    type="checkbox"
                    checked={perStudentMode}
                    onChange={(e) => setPerStudentMode(e.target.checked)}
                    className="rounded border-[#E2E8F0] text-[#14532D]"
                  />
                  1 o‘quvchiga nisbatan
                </label>
              )}
              <Button size="sm" variant="outline" onClick={openStandardSettings}>
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Me’yor parametrlarini sozlash
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-[11px]">
            <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0]">
              <div className="text-[#64748B]">Suv va sanitariya (UNICEF)</div>
              <div className="font-bold text-[#0F172A] mt-0.5 tabular-nums">
                {standards.monthlyWaterNormLiters !== null
                  ? `${formatNumberUz(standards.monthlyWaterNormLiters)} l/oy`
                  : '—'}
              </div>
              <div className="text-[#64748B]">
                {standards.waterPerPersonDailyLiters} l/kun/odam
                {standards.dailyWaterNormLiters !== null
                  ? ` (${formatNumberUz(standards.dailyWaterNormLiters)} l/kun)`
                  : ''}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0]">
              <div className="text-[#64748B]">Elektr energiyasi</div>
              <div className="font-bold text-[#0F172A] mt-0.5 tabular-nums">
                {standards.monthlyElectricityNormKwh !== null
                  ? `${formatNumberUz(standards.monthlyElectricityNormKwh)} kW·s/oy`
                  : 'Bino m² kerak'}
              </div>
              <div className="text-[#64748B]">
                {standards.electricityRatePerSqm} kW·s/m²/oy × {standards.shiftsCount} smena
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0]">
              <div className="text-[#64748B]">Chiqindilar me’yori</div>
              <div className="font-bold text-[#0F172A] mt-0.5 tabular-nums">
                {standards.monthlyWasteNormKg !== null
                  ? `${formatNumberUz(standards.monthlyWasteNormKg, 1)} kg/oy`
                  : '—'}
              </div>
              <div className="text-[#64748B]">
                {standards.wastePerPersonDailyKg} kg/kun/odam
                {standards.dailyWasteNormKg !== null
                  ? ` (${formatNumberUz(standards.dailyWasteNormKg, 1)} kg/kun)`
                  : ''}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0]">
              <div className="text-[#64748B]">Bioxilma-xillik (daraxtlar)</div>
              <div className="font-bold text-[#14532D] mt-0.5 tabular-nums">
                {standards.requiredTreesCount !== null
                  ? `${formatNumberUz(standards.requiredTreesCount)} dona daraxt`
                  : '—'}
              </div>
              <div className="text-[#64748B]">1 odam = 1 ta (5–7 m) daraxt</div>
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0]">
              <div className="text-[#64748B]">Sog‘lom hayot tarzi</div>
              <div className="font-bold text-[#10B981] mt-0.5 tabular-nums">
                {standards.weeklyPeHoursPerStudent} soat / hafta
              </div>
              <div className="text-[#64748B]">
                {standards.weeklySchoolPeTotalHours !== null
                  ? `Jami: ${formatNumberUz(standards.weeklySchoolPeTotalHours)} soat/hafta`
                  : 'Har bir o‘quvchi uchun'}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* TAB 1: AUTOMATIC INTERACTIVE CHARTS */}
      {tab === 'charts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* A. Water Chart */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  A. Suv iste’moli va me’yor ({perStudentMode ? 'litr / o‘quvchi' : 'litr'})
                </h3>
                <p className="text-xs text-[#64748B]">
                  Oylik suv sarfi va kiritilgan me’yoriy chegara
                </p>
              </div>
            </div>
            {waterElectricitySeries.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                Suv iste’moli ma’lumotlari kiritilmagan.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={waterElectricitySeries} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="oy" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar isAnimationActive={false} dataKey="suv" name="Amaldagi suv" fill="#0284C7" radius={[6, 6, 0, 0]} />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="suvMeyor"
                      name="Oylik me’yor"
                      stroke="#DC2626"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                      connectNulls={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* B. Electricity Chart */}
          <Card className="p-5">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                B. Elektr energiyasi iste’moli ({perStudentMode ? 'kWh / o‘quvchi' : 'kWh'})
              </h3>
              <p className="text-xs text-[#64748B]">
                Oylik elektr energiyasi dinamikasi va me’yor
              </p>
            </div>
            {waterElectricitySeries.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                Elektr energiyasi ma’lumotlari kiritilmagan.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={waterElectricitySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="oy" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="elektr"
                      name="Elektr sarfi"
                      stroke="#10B981"
                      strokeWidth={2.5}
                      connectNulls={false}
                    />
                    <Line
                      isAnimationActive={false}
                      type="monotone"
                      dataKey="elektrMeyor"
                      name="Oylik me’yor"
                      stroke="#F59E0B"
                      strokeDasharray="4 4"
                      strokeWidth={2}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* C1. Waste Composition Donut */}
          <Card className="p-5">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                C. Chiqindilar tarkibi (ulushlar %)
              </h3>
              <p className="text-xs text-[#64748B]">
                Qog‘oz, plastik, organik va boshqa chiqindilar nisbati
              </p>
            </div>
            {summary.wasteComp.items.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                Chiqindi ma’lumotlari kiritilmagan.
              </div>
            ) : (
              <div className="h-64 flex items-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      isAnimationActive={false}
                      data={summary.wasteComp.items}
                      dataKey="kg"
                      nameKey="label"
                      innerRadius={55}
                      outerRadius={85}
                      paddingAngle={3}
                    >
                      {summary.wasteComp.items.map((_, idx) => (
                        <Cell key={idx} fill={WASTE_COLORS[idx % WASTE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, _name, props) => [
                        `${val} kg (${props?.payload?.percent ?? 0}%)`,
                        props?.payload?.label,
                      ]}
                      contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* C2. Monthly Stacked Waste */}
          <Card className="p-5">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                C. Oylik chiqindilar taqsimoti (kg)
              </h3>
              <p className="text-xs text-[#64748B]">
                Har oy bo‘yicha chiqindi turlari va me’yoriy chegara (
                {standards.monthlyWasteNormKg !== null
                  ? `${formatNumberUz(standards.monthlyWasteNormKg, 1)} kg/oy`
                  : '—'}
                )
              </p>
            </div>
            {waterElectricitySeries.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                Oylik chiqindi ma’lumotlari yo‘q.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={waterElectricitySeries} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="oy" tick={{ fontSize: 12, fill: '#64748B' }} />
                    <YAxis unit=" kg" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar isAnimationActive={false} dataKey="qogoz" stackId="w" name="Qog‘oz" fill="#14532D" />
                    <Bar isAnimationActive={false} dataKey="plastik" stackId="w" name="Plastik" fill="#0EA5E9" />
                    <Bar isAnimationActive={false} dataKey="organik" stackId="w" name="Organik" fill="#10B981" />
                    <Bar isAnimationActive={false} dataKey="shisha" stackId="w" name="Shisha" fill="#84CC16" />
                    <Bar isAnimationActive={false} dataKey="metall" stackId="w" name="Metall" fill="#64748B" />
                    <Bar isAnimationActive={false} dataKey="boshqa" stackId="w" name="Boshqa" fill="#CBD5E1" />
                    {standards.monthlyWasteNormKg !== null && (
                      <Line
                        isAnimationActive={false}
                        type="monotone"
                        dataKey="chiqindiMeyor"
                        name="Oylik me’yor (kg)"
                        stroke="#DC2626"
                        strokeDasharray="5 5"
                        strokeWidth={2}
                        dot={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* D. Biodiversity Chart */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  D. Bioxilma-xillik taqsimoti (dona)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Daraxtlar: {formatNumberUz(summary.bioTotals.treeCount)}
                  {standards.requiredTreesCount !== null
                    ? ` / ${formatNumberUz(standards.requiredTreesCount)} talab (1 odam = 1 daraxt)`
                    : ''}{' '}
                  · Jami o‘simliklar: {formatNumberUz(summary.bioTotals.totalPlants)} dona
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setBioModalOpen(true)}>
                <Plus className="w-3.5 h-3.5" />
                Qo‘shish
              </Button>
            </div>
            {schoolBiodiversity.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                Bioxilma-xillik yozuvlari kiritilmagan.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={schoolBiodiversity}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis
                      type="category"
                      dataKey="speciesName"
                      width={130}
                      tick={{ fontSize: 11, fill: '#0F172A' }}
                    />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                    />
                    <Bar isAnimationActive={false} dataKey="quantity" name="Soni (dona)" fill="#10B981" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>

          {/* E. School Territory Donut */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  E. Maktab hududi va yashil zona ({summary.greenPct ?? '—'}%)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Umumiy maydon va ko‘kalamzorlashtirilgan qism (m²)
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={openTerritoryEditor}>
                Tahrirlash
              </Button>
            </div>
            {territoryPieData.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#64748B]">
                Hudud maydoni ma’lumotlari kiritilmagan.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={territoryPieData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={2}
                      >
                        {territoryPieData.map((item, idx) => (
                          <Cell key={idx} fill={item.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => [`${formatNumberUz(Number(val))} m²`, 'Maydon']}
                        contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-[#E2E8F0]">
                    <div className="text-[#64748B]">Umumiy hudud</div>
                    <div className="text-base font-bold text-[#0F172A] tabular-nums">
                      {formatNumberUz(existingTerritory?.totalAreaSqm)} m²
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0]">
                    <div className="text-[#14532D]">Yashil maydon</div>
                    <div className="text-base font-bold text-[#14532D] tabular-nums">
                      {formatNumberUz(existingTerritory?.greenAreaSqm)} m² ({summary.greenPct}%)
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Card>

          {/* F. Healthy Lifestyle */}
          <Card className="p-5 lg:col-span-2">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                F. Sog‘lom hayot tarzi va haftalik jismoniy faollik (standart: 6 soat/hafta)
              </h3>
              <p className="text-xs text-[#64748B]">
                Har bir o‘quvchining haftalik jismoniy faollik soatlari (6 soatlik standart bilan solishtirma) va qatnashgan o‘quvchilar
              </p>
            </div>
            {waterElectricitySeries.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">
                Ma’lumotlar kiritilmagan.
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={waterElectricitySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="oy" tick={{ fontSize: 12, fill: '#64748B' }} />
                      <YAxis domain={[0, 8]} unit=" s" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar
                        isAnimationActive={false}
                        dataKey="jismoniySoat"
                        name="Amaldagi faollik (soat/hafta)"
                        fill="#10B981"
                        radius={[6, 6, 0, 0]}
                      />
                      <ReferenceLine
                        y={6}
                        stroke="#DC2626"
                        strokeDasharray="5 5"
                        label={{ value: 'Standart: 6 soat', fill: '#DC2626', fontSize: 11, position: 'insideTopRight' }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={waterElectricitySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="oy" tick={{ fontSize: 12, fill: '#64748B' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                      />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar
                        isAnimationActive={false}
                        dataKey="qatnashchi"
                        name="Qatnashgan o‘quvchilar"
                        fill="#14532D"
                        radius={[6, 6, 0, 0]}
                      />
                      <Bar
                        isAnimationActive={false}
                        dataKey="sportTadbir"
                        name="Sport tadbirlari soni"
                        fill="#0EA5E9"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: STRUCTURED DATA ENTRY & BIODIVERSITY TABLE */}
      {tab === 'entry' && (
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Oylik resurs va chiqindi jadvali
                </h3>
                <p className="text-xs text-[#64748B]">
                  Istalgan oyni tahrirlash yoki yangi oy qo‘shish uchun tugmani bosing
                </p>
              </div>
              <Button size="sm" onClick={() => openMonthEditor()}>
                <Plus className="w-3.5 h-3.5" />
                Oy qo‘shish / tahrirlash
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                  <tr>
                    <th className="py-2.5 pr-4 font-semibold">Oy</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Suv (l)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Suv me’yori</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Elektr (kWh)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Qog‘oz (kg)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Plastik (kg)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Organik (kg)</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Jami chiqindi</th>
                    <th className="py-2.5 pl-3 text-right font-semibold">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] tabular-nums">
                  {schoolAudits.map((a) => (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-semibold text-[#0F172A]">{a.monthLabel}</td>
                      <td className="py-3 px-3 text-right">{formatNumberUz(a.waterLiters)}</td>
                      <td className="py-3 px-3 text-right text-[#64748B]">
                        {formatNumberUz(a.waterBenchmarkLiters)}
                      </td>
                      <td className="py-3 px-3 text-right">{formatNumberUz(a.electricityKwh)}</td>
                      <td className="py-3 px-3 text-right">{formatNumberUz(a.paperKg)}</td>
                      <td className="py-3 px-3 text-right">{formatNumberUz(a.plasticKg)}</td>
                      <td className="py-3 px-3 text-right">{formatNumberUz(a.organicKg)}</td>
                      <td className="py-3 px-3 text-right font-semibold text-[#14532D]">
                        {formatNumberUz(calculateTotalWasteKg(a))} kg
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => openMonthEditor(a.monthIndex)}
                        >
                          Tahrirlash
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Territory Card */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-[#0F172A]">E. Maktab hududi</h3>
                <Button size="sm" variant="outline" onClick={openTerritoryEditor}>
                  Tahrirlash
                </Button>
              </div>
              {existingTerritory?.satelliteImageUrl && (
                <SafeImage
                  src={existingTerritory.satelliteImageUrl}
                  alt="Maktab hududi xaritasi"
                  className="w-full h-36 object-cover rounded-xl mb-3"
                />
              )}
              <dl className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#64748B]">Umumiy maydon:</dt>
                  <dd className="font-semibold tabular-nums">
                    {formatNumberUz(existingTerritory?.totalAreaSqm)} m²
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#64748B]">Yashil hudud:</dt>
                  <dd className="font-semibold text-[#14532D] tabular-nums">
                    {formatNumberUz(existingTerritory?.greenAreaSqm)} m²
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#64748B]">Yashil zona ulushi:</dt>
                  <dd className="font-bold text-[#10B981] tabular-nums">
                    {summary.greenPct !== null ? `${summary.greenPct}%` : '—'}
                  </dd>
                </div>
              </dl>
            </Card>

            {/* Biodiversity Inventory List */}
            <Card className="p-5 lg:col-span-2">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    D. Bioxilma-xillik inventarizatsiyasi
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Jami: {formatNumberUz(summary.bioTotals.totalPlants)} dona o‘simlik
                  </p>
                </div>
                <Button size="sm" onClick={() => setBioModalOpen(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  Tur qo‘shish
                </Button>
              </div>

              {schoolBiodiversity.length === 0 ? (
                <EmptyState
                  icon={Plus}
                  title="Bioxilma-xillik yozuvlari yo‘q"
                  description="Maktab hovlisidagi daraxt, buta, gul va ko‘chatlarni qo‘shing."
                />
              ) : (
                <div className="divide-y divide-[#E2E8F0]">
                  {schoolBiodiversity.map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-semibold text-[#0F172A]">{b.speciesName}</span>
                        <span className="text-[#64748B] ml-2">
                          · {b.category} · {b.inventoryDate}
                        </span>
                        {b.notes && <p className="text-[#64748B] text-[11px] mt-0.5">{b.notes}</p>}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-bold text-[#14532D] tabular-nums">
                          {formatNumberUz(b.quantity)} dona
                        </span>
                        <button
                          type="button"
                          aria-label={`${b.speciesName} yozuvini o‘chirish`}
                          onClick={() => deleteBiodiversity(b.id)}
                          className="p-1.5 text-[#64748B] hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* TAB 3: MULTI-SCHOOL & DISTRICT COMPARISON */}
      {tab === 'compare' && (
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Maktablar va tumanlararo solishtirma tahlil
                </h3>
                <p className="text-xs text-[#64748B]">
                  O‘rtacha oylik suv, elektr va yashil hudud ko‘rsatkichlari
                </p>
              </div>
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={perStudentMode}
                    onChange={(e) => setPerStudentMode(e.target.checked)}
                  />
                  1 o‘quvchiga nisbatan
                </label>
                <Select
                  aria-label="Solishtirish tumani"
                  value={compareDistrict}
                  onChange={(e) => setCompareDistrict(e.target.value)}
                  className="h-9 text-xs"
                >
                  <option value="all">Barcha tumanlar</option>
                  {state.districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="maktab" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: 12, borderColor: '#E2E8F0', fontSize: 12 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    isAnimationActive={false}
                    dataKey="suv"
                    name={perStudentMode ? 'Suv (l/o‘quvchi)' : 'O‘rtacha suv (l)'}
                    fill="#0284C7"
                    radius={[6, 6, 0, 0]}
                  />
                  <Bar
                    isAnimationActive={false}
                    dataKey="elektr"
                    name={perStudentMode ? 'Elektr (kWh/o‘quvchi)' : 'O‘rtacha elektr (kWh)'}
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      )}

      {/* Modal: Monthly Audit Entry */}
      <Modal
        open={monthModalOpen}
        onClose={() => setMonthModalOpen(false)}
        title="Oylik ekologik audit ma’lumotlari"
        description="Ma’lumoti mavjud bo‘lmagan kataklarni bo‘sh qoldiring — tizim ularni 0 deb hisoblamaydi."
        maxWidth="max-w-2xl"
      >
        <form onSubmit={saveMonthlyAudit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">{error}</div>
          )}
          <div>
            <Label htmlFor="audit-month">Oy</Label>
            <Select
              id="audit-month"
              className="w-full"
              value={formMonthIndex}
              onChange={(e) => openMonthEditor(Number(e.target.value))}
            >
              {UZ_MONTHS.map((m) => (
                <option key={m.index} value={m.index}>
                  {m.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs">
            <div className="text-[#14532D]">
              <strong>O‘quvchilar soniga asoslangan standart:</strong>{' '}
              Suv: {formatNumberUz(standards.monthlyWaterNormLiters)} l/oy · Elektr:{' '}
              {formatNumberUz(standards.monthlyElectricityNormKwh)} kW·s/oy · Chiqindi:{' '}
              {formatNumberUz(standards.monthlyWasteNormKg, 1)} kg/oy · Jismoniy faollik: 6 soat/hafta
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                if (standards.monthlyWaterNormLiters !== null) {
                  setWaterBenchmark(String(standards.monthlyWaterNormLiters));
                }
                if (standards.monthlyElectricityNormKwh !== null) {
                  setElectricityBenchmark(String(standards.monthlyElectricityNormKwh));
                }
              }}
            >
              Standart me’yorlarni qo‘llash
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="audit-water">Suv iste’moli (litr)</Label>
              <Input
                id="audit-water"
                type="number"
                min="0"
                value={waterLiters}
                onChange={(e) => setWaterLiters(e.target.value)}
                placeholder={
                  standards.monthlyWaterNormLiters !== null
                    ? `Standart: ${standards.monthlyWaterNormLiters}`
                    : 'Masalan: 354640'
                }
              />
            </div>
            <div>
              <Label htmlFor="audit-water-bench">
                Suv me’yori ({standards.waterPerPersonDailyLiters} l × {standards.studentCount ?? '?'} × {standards.daysPerMonth} kun)
              </Label>
              <Input
                id="audit-water-bench"
                type="number"
                min="0"
                value={waterBenchmark}
                onChange={(e) => setWaterBenchmark(e.target.value)}
                placeholder={
                  standards.monthlyWaterNormLiters !== null
                    ? String(standards.monthlyWaterNormLiters)
                    : 'Avtomatik hisoblanadi'
                }
              />
            </div>
            <div>
              <Label htmlFor="audit-elec">Elektr energiyasi (kW·s)</Label>
              <Input
                id="audit-elec"
                type="number"
                min="0"
                value={electricityKwh}
                onChange={(e) => setElectricityKwh(e.target.value)}
                placeholder={
                  standards.monthlyElectricityNormKwh !== null
                    ? `Standart: ${standards.monthlyElectricityNormKwh}`
                    : 'Masalan: 13020'
                }
              />
            </div>
            <div>
              <Label htmlFor="audit-elec-bench">
                Elektr me’yori ({standards.electricityRatePerSqm} kW·s/m² × {standards.buildingAreaSqm ?? '?'} m² × {standards.shiftsCount} smena)
              </Label>
              <Input
                id="audit-elec-bench"
                type="number"
                min="0"
                value={electricityBenchmark}
                onChange={(e) => setElectricityBenchmark(e.target.value)}
                placeholder={
                  standards.monthlyElectricityNormKwh !== null
                    ? String(standards.monthlyElectricityNormKwh)
                    : 'Bino maydoni kiritilgach hisoblanadi'
                }
              />
            </div>
          </div>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#0F172A]">Chiqindilar (kg)</span>
              <span className="text-[11px] text-[#64748B]">
                Oylik me’yor: {formatNumberUz(standards.monthlyWasteNormKg, 1)} kg (
                {standards.wastePerPersonDailyKg} kg/kun/odam)
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="audit-paper">Qog‘oz (kg)</Label>
                <Input
                  id="audit-paper"
                  type="number"
                  step="0.1"
                  min="0"
                  value={paperKg}
                  onChange={(e) => setPaperKg(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="audit-plastic">Plastik (kg)</Label>
                <Input
                  id="audit-plastic"
                  type="number"
                  step="0.1"
                  min="0"
                  value={plasticKg}
                  onChange={(e) => setPlasticKg(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="audit-organic">Organik (kg)</Label>
                <Input
                  id="audit-organic"
                  type="number"
                  step="0.1"
                  min="0"
                  value={organicKg}
                  onChange={(e) => setOrganicKg(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="audit-glass">Shisha (kg)</Label>
                <Input
                  id="audit-glass"
                  type="number"
                  step="0.1"
                  min="0"
                  value={glassKg}
                  onChange={(e) => setGlassKg(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="audit-metal">Metall (kg)</Label>
                <Input
                  id="audit-metal"
                  type="number"
                  step="0.1"
                  min="0"
                  value={metalKg}
                  onChange={(e) => setMetalKg(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="audit-other">Boshqa (kg)</Label>
                <Input
                  id="audit-other"
                  type="number"
                  step="0.1"
                  min="0"
                  value={otherWasteKg}
                  onChange={(e) => setOtherWasteKg(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[#E2E8F0]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#0F172A]">Sog‘lom hayot tarzi</span>
              <span className="text-[11px] text-[#64748B]">
                Standart: haftasiga 6 soat jismoniy faollik
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <Label htmlFor="audit-pe">Jismoniy faollik (soat/hafta)</Label>
                <Input
                  id="audit-pe"
                  type="number"
                  step="0.5"
                  min="0"
                  value={peHours}
                  onChange={(e) => setPeHours(e.target.value)}
                  placeholder="Standart: 6"
                />
              </div>
              <div>
                <Label htmlFor="audit-sports">Sport tadbirlari soni</Label>
                <Input
                  id="audit-sports"
                  type="number"
                  min="0"
                  value={sportsCount}
                  onChange={(e) => setSportsCount(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="audit-part">Qatnashgan o‘quvchilar</Label>
                <Input
                  id="audit-part"
                  type="number"
                  min="0"
                  value={studentPart}
                  onChange={(e) => setStudentPart(e.target.value)}
                />
              </div>
            </div>
            <div className="mt-3">
              <Label htmlFor="audit-note">Qo‘shimcha izoh</Label>
              <Textarea
                id="audit-note"
                rows={2}
                value={lifestyleNote}
                onChange={(e) => setLifestyleNote(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" onClick={() => setMonthModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Territory */}
      <Modal
        open={territoryModalOpen}
        onClose={() => setTerritoryModalOpen(false)}
        title="Maktab hududi maydoni"
      >
        <form onSubmit={saveTerritory} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ter-total">Umumiy maydon (m²)</Label>
              <Input
                id="ter-total"
                type="number"
                min="0"
                value={totalAreaSqm}
                onChange={(e) => setTotalAreaSqm(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ter-green">Yashil hudud (m²)</Label>
              <Input
                id="ter-green"
                type="number"
                min="0"
                value={greenAreaSqm}
                onChange={(e) => setGreenAreaSqm(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ter-bldg">Bino maydoni (m²)</Label>
              <Input
                id="ter-bldg"
                type="number"
                min="0"
                value={buildingAreaSqm}
                onChange={(e) => setBuildingAreaSqm(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ter-other">Boshqa maydon (m²)</Label>
              <Input
                id="ter-other"
                type="number"
                min="0"
                value={otherAreaSqm}
                onChange={(e) => setOtherAreaSqm(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label>Sun’iy yo‘ldosh / hudud xaritasi rasmi (ixtiyoriy)</Label>
            <label className="mt-1 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium cursor-pointer hover:bg-slate-50">
              <Upload className="w-3.5 h-3.5" />
              Rasm yuklash
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleFileUpload(e, setSatelliteUrl)}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" onClick={() => setTerritoryModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={saving}>
              Saqlash
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Biodiversity */}
      <Modal
        open={bioModalOpen}
        onClose={() => setBioModalOpen(false)}
        title="Bioxilma-xillik yozuvini qo‘shish"
      >
        <form onSubmit={saveBiodiversity} className="space-y-3">
          <div>
            <Label htmlFor="bio-cat">Kategoriya</Label>
            <Select
              id="bio-cat"
              className="w-full"
              value={bioCategory}
              onChange={(e) =>
                setBioCategory(e.target.value as typeof bioCategory)
              }
            >
              <option value="Daraxtlar">Daraxtlar</option>
              <option value="Butalar">Butalar</option>
              <option value="Gullar">Gullar</option>
              <option value="Ko‘chatlar">Ko‘chatlar</option>
              <option value="Boshqa o‘simliklar">Boshqa o‘simliklar</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="bio-species">O‘simlik turi nomi</Label>
            <Input
              id="bio-species"
              required
              value={bioSpecies}
              onChange={(e) => setBioSpecies(e.target.value)}
              placeholder="Masalan: Qarag‘ay yoki Yorongul ko‘chatlari"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="bio-qty">Soni (dona)</Label>
              <Input
                id="bio-qty"
                type="number"
                min="0"
                required
                value={bioQty}
                onChange={(e) => setBioQty(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="bio-date">Inventarizatsiya sanasi</Label>
              <Input
                id="bio-date"
                type="date"
                value={bioDate}
                onChange={(e) => setBioDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor="bio-notes">Izoh</Label>
            <Input
              id="bio-notes"
              value={bioNotes}
              onChange={(e) => setBioNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button variant="outline" onClick={() => setBioModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={saving}>
              Qo‘shish
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: School Standard Parameters */}
      <Modal
        open={stdModalOpen}
        onClose={() => setStdModalOpen(false)}
        title="Audit me’yorlari uchun maktab parametrlari"
        description="Barcha suv, elektr, chiqindi, daraxt va sog‘lom turmush tarzi me’yorlari ushbu parametrlardan avtomatik hisoblanadi."
        maxWidth="max-w-lg"
      >
        <form onSubmit={saveStandardSettings} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="std-students">O‘quvchilar soni (nafar)</Label>
              <Input
                id="std-students"
                type="number"
                min="1"
                required
                value={stdStudentCount}
                onChange={(e) => setStdStudentCount(e.target.value)}
                placeholder="Masalan: 1240"
              />
            </div>
            <div>
              <Label htmlFor="std-days">Oydagi faol kunlar soni (ixtiyoriy)</Label>
              <Input
                id="std-days"
                type="number"
                min="1"
                max="31"
                value={stdDaysPerMonth}
                onChange={(e) => setStdDaysPerMonth(e.target.value)}
                placeholder={stdHasDormitory ? 'Standart: 30 kun' : 'Standart: 26 kun'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="std-tech">Texnik ta’minot darajasi</Label>
              <Select
                id="std-tech"
                className="w-full"
                value={stdTechLevel}
                onChange={(e) => setStdTechLevel(e.target.value as SchoolTechLevel)}
              >
                <option value="orta">O‘rta darajadagi</option>
                <option value="texnik_taminlangan">Texnik ta’minlangan</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="std-shifts">Smenalar soni</Label>
              <Select
                id="std-shifts"
                className="w-full"
                value={stdShiftsCount}
                onChange={(e) => setStdShiftsCount(e.target.value as '1' | '2')}
              >
                <option value="1">1 smenalik</option>
                <option value="2">2 smenalik</option>
              </Select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E2E8F0] text-xs font-medium text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={stdHasDormitory}
              onChange={(e) => setStdHasDormitory(e.target.checked)}
              className="rounded border-[#E2E8F0] text-[#14532D]"
            />
            Maktabda yotoqxona mavjud (suv: 60 l/kun, chiqindi: 0.7 kg/kun; kunduzgi maktabda: 11 l / 0.2 kg)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setStdModalOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saqlanmoqda...' : 'Saqlash va qayta hisoblash'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
