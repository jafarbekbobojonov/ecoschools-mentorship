import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import ExcelJS from 'exceljs';
import { FileSpreadsheet, FileText } from 'lucide-react';
import type { WorkspaceState } from '../../lib/api';
import {
  calculateAuditStandards,
  calculateBiodiversityTotals,
  calculateGreenAreaPercent,
  calculateSchoolOverallProgress,
  calculateSum,
  calculateTotalWasteKg,
} from '../../utils/calculations';
import { formatNumberUz } from '../../utils/uzbek';
import { Button, Card, Input, Label, Select } from '../ui/primitives';

type ReportType =
  | 'oylik_maktab'
  | 'tumanlar'
  | '7_qadam'
  | 'ekologik_audit'
  | 'tadbirlar'
  | 'mentor_xulosa';

export function ReportsModule({
  state,
  selectedYearId,
  onSelectYear,
}: {
  state: WorkspaceState;
  selectedYearId: string;
  onSelectYear: (id: string) => void;
}) {
  const [reportType, setReportType] = useState<ReportType>('7_qadam');
  const [districtId, setDistrictId] = useState('all');
  const [schoolId, setSchoolId] = useState('all');
  const [dateFrom, setDateFrom] = useState('2026-09-01');
  const [dateTo, setDateTo] = useState('2026-12-31');

  const activeSchools = useMemo(
    () =>
      state.schools
        .filter((s) => !s.archived)
        .filter((s) => districtId === 'all' || s.districtId === districtId)
        .filter((s) => schoolId === 'all' || s.id === schoolId),
    [districtId, schoolId, state.schools]
  );

  const reportData = useMemo(() => {
    if (reportType === 'tumanlar') {
      const headers = ['Tuman / Shahar', 'Maktablar soni', 'O‘rtacha 7 qadam (%)', 'Jami tadbirlar'];
      const rows = state.districts
        .filter((d) => districtId === 'all' || d.id === districtId)
        .map((d) => {
          const distSchools = state.schools.filter((s) => !s.archived && s.districtId === d.id);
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
          const actCount = state.activities.filter((a) =>
            distSchools.some((s) => s.id === a.schoolId)
          ).length;
          return [d.name, String(distSchools.length), `${avg}%`, String(actCount)];
        });
      return { title: 'Tumanlar kesimida hisobot', headers, rows };
    }

    if (reportType === 'ekologik_audit') {
      const headers = [
        'Maktab',
        'O‘quvchilar',
        'Suv (amalda / me’yor l)',
        'Elektr (amalda / me’yor kW·s)',
        'Chiqindi (amalda / me’yor kg)',
        'Daraxtlar (amalda / talab)',
        'Yashil hudud (%)',
      ];
      const rows = activeSchools.map((s) => {
        const recs = state.auditRecords.filter(
          (a) => a.schoolId === s.id && a.academicYearId === selectedYearId
        );
        const ter = state.territories.find(
          (t) => t.schoolId === s.id && t.academicYearId === selectedYearId
        );
        const bioRecs = state.biodiversityRecords.filter(
          (b) => b.schoolId === s.id && b.academicYearId === selectedYearId
        );
        const standards = calculateAuditStandards(s, ter);
        const bioTotals = calculateBiodiversityTotals(bioRecs);
        const monthsCount = Math.max(recs.length, 1);

        const totalWater = calculateSum(recs.map((r) => r.waterLiters));
        const totalElec = calculateSum(recs.map((r) => r.electricityKwh));
        const totalWaste = calculateSum(recs.map((r) => calculateTotalWasteKg(r)));
        const greenPct = calculateGreenAreaPercent(ter);

        const waterNormPeriod =
          standards.monthlyWaterNormLiters !== null
            ? standards.monthlyWaterNormLiters * monthsCount
            : null;
        const elecNormPeriod =
          standards.monthlyElectricityNormKwh !== null
            ? standards.monthlyElectricityNormKwh * monthsCount
            : null;
        const wasteNormPeriod =
          standards.monthlyWasteNormKg !== null
            ? Number((standards.monthlyWasteNormKg * monthsCount).toFixed(1))
            : null;

        return [
          s.name,
          s.studentCount !== null ? `${formatNumberUz(s.studentCount)} nafar` : '—',
          `${formatNumberUz(totalWater)} / ${waterNormPeriod !== null ? formatNumberUz(waterNormPeriod) : '—'}`,
          `${formatNumberUz(totalElec)} / ${elecNormPeriod !== null ? formatNumberUz(elecNormPeriod) : '—'}`,
          `${formatNumberUz(totalWaste)} / ${wasteNormPeriod !== null ? formatNumberUz(wasteNormPeriod) : '—'}`,
          `${formatNumberUz(bioTotals.treeCount)} / ${standards.requiredTreesCount !== null ? formatNumberUz(standards.requiredTreesCount) : '—'}`,
          greenPct !== null ? `${greenPct}%` : '—',
        ];
      });
      return { title: 'Ekologik audit hisoboti', headers, rows };
    }

    if (reportType === 'tadbirlar') {
      const headers = ['Sana', 'Maktab', 'Tadbir nomi', 'Kategoriya', 'Ishtirokchilar'];
      const rows = state.activities
        .filter((a) => activeSchools.some((s) => s.id === a.schoolId))
        .filter((a) => a.activityDate >= dateFrom && a.activityDate <= dateTo)
        .map((a) => [
          a.activityDate,
          state.schools.find((s) => s.id === a.schoolId)?.name || '',
          a.title,
          a.category,
          String(a.participantsCount),
        ]);
      return { title: 'Maktab tadbirlari hisoboti', headers, rows };
    }

    // Default: 7_qadam / oylik_maktab / mentor_xulosa
    const headers = [
      'Maktab',
      'Tuman',
      'Umumiy (%)',
      '1-q',
      '2-q',
      '3-q',
      '4-q',
      '5-q',
      '6-q',
      '7-q',
    ];
    const rows = activeSchools.map((s) => {
      const dist = state.districts.find((d) => d.id === s.districtId)?.name || '';
      const prog = calculateSchoolOverallProgress(
        s.id,
        selectedYearId,
        state.stepSubmissions,
        state.stepRequirements
      );
      return [
        s.name,
        dist,
        `${prog.overallPercent}%`,
        ...[1, 2, 3, 4, 5, 6, 7].map((n) => `${prog.stepPercents[n] ?? 0}%`),
      ];
    });
    return {
      title:
        reportType === 'mentor_xulosa'
          ? 'Mentor xulosa hisoboti'
          : reportType === 'oylik_maktab'
          ? 'Oylik maktab hisoboti'
          : '7 qadam bajarilish hisoboti',
      headers,
      rows,
    };
  }, [
    activeSchools,
    dateFrom,
    dateTo,
    districtId,
    reportType,
    selectedYearId,
    state.activities,
    state.auditRecords,
    state.biodiversityRecords,
    state.districts,
    state.schools,
    state.stepRequirements,
    state.stepSubmissions,
    state.territories,
  ]);

  function exportPdf() {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(15);
    doc.text(`GreenNavoiy — ${reportData.title}`, 14, 18);
    doc.setFontSize(10);
    const yearLabel = state.academicYears.find((y) => y.id === selectedYearId)?.label || '';
    doc.text(`O‘quv yili: ${yearLabel} | Davr: ${dateFrom} — ${dateTo}`, 14, 25);

    autoTable(doc, {
      startY: 32,
      head: [reportData.headers],
      body: reportData.rows,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [20, 83, 45] },
    });

    doc.save(`greennavoiy-${reportType}.pdf`);
  }

  async function exportExcel() {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Hisobot');
    sheet.addRow([`GreenNavoiy — ${reportData.title}`]);
    sheet.addRow([`Davr: ${dateFrom} — ${dateTo}`]);
    sheet.addRow([]);
    const headerRow = sheet.addRow(reportData.headers);
    headerRow.font = { bold: true };
    reportData.rows.forEach((r) => sheet.addRow(r));
    sheet.columns.forEach((col) => {
      col.width = 20;
    });
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `greennavoiy-${reportType}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Hisobotlar</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Maktab, tuman, 7 qadam va ekologik audit hisobotlarini PDF hamda Excel (.xlsx) formatda
            eksport qiling.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={exportExcel}>
            <FileSpreadsheet className="w-4 h-4 text-[#14532D]" />
            Excel (.xlsx)
          </Button>
          <Button size="sm" onClick={exportPdf}>
            <FileText className="w-4 h-4" />
            PDF yuklash
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <Label>Hisobot turi</Label>
          <Select
            className="w-full h-9 text-xs"
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
          >
            <option value="7_qadam">7 qadam bajarilish hisoboti</option>
            <option value="oylik_maktab">Oylik maktab hisoboti</option>
            <option value="tumanlar">Tumanlar hisoboti</option>
            <option value="ekologik_audit">Ekologik audit hisoboti</option>
            <option value="tadbirlar">Maktab tadbirlari hisoboti</option>
            <option value="mentor_xulosa">Mentor xulosa hisoboti</option>
          </Select>
        </div>
        <div>
          <Label>Tuman</Label>
          <Select
            className="w-full h-9 text-xs"
            value={districtId}
            onChange={(e) => {
              setDistrictId(e.target.value);
              setSchoolId('all');
            }}
          >
            <option value="all">Barcha tumanlar</option>
            {state.districts.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Maktab</Label>
          <Select
            className="w-full h-9 text-xs"
            value={schoolId}
            onChange={(e) => setSchoolId(e.target.value)}
          >
            <option value="all">Barcha maktablar</option>
            {state.schools
              .filter((s) => !s.archived && (districtId === 'all' || s.districtId === districtId))
              .map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
          </Select>
        </div>
        <div>
          <Label>Boshlanish sanasi</Label>
          <Input
            type="date"
            className="h-9 text-xs"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
          />
        </div>
        <div>
          <Label>O‘quv yili</Label>
          <Select
            className="w-full h-9 text-xs"
            value={selectedYearId}
            onChange={(e) => onSelectYear(e.target.value)}
          >
            {state.academicYears.map((y) => (
              <option key={y.id} value={y.id}>{y.label}</option>
            ))}
          </Select>
        </div>
      </Card>

      {/* Preview Table */}
      <Card className="p-5 overflow-x-auto">
        <h2 className="text-sm font-bold text-[#0F172A] mb-4">{reportData.title}</h2>
        <table className="w-full text-xs text-left">
          <thead className="border-b border-[#E2E8F0] text-[#64748B]">
            <tr>
              {reportData.headers.map((h, i) => (
                <th key={i} className="py-2.5 px-3 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] tabular-nums">
            {reportData.rows.length === 0 ? (
              <tr>
                <td colSpan={reportData.headers.length} className="py-8 text-center text-[#64748B]">
                  Tanlangan davr bo‘yicha ma’lumot topilmadi.
                </td>
              </tr>
            ) : (
              reportData.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  {row.map((cell, ci) => (
                    <td key={ci} className="py-3 px-3 text-[#0F172A]">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
