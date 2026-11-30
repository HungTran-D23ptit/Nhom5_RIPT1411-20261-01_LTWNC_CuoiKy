import { jsPDF } from 'jspdf';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { Injectable } from '@nestjs/common';
import {
  PersonalReportInsights,
  ProjectReportInsights,
  TaskStatus,
  TimelinessLabel,
  calculatePersonalInsights,
  calculateProjectInsights,
  evaluateTaskAssessment,
} from '../../analysis/analysis.calculator';
import { ReportExportFormat } from '../dtos/export-report-query.dto';
import { ReportRecord } from '../interfaces/report.types';

export interface GeneratedReportFile {
  buffer: Buffer;
  mimeType: string;
  filename: string;
}

type CellValue = string | number | null | undefined;

interface WorksheetSpec {
  name: string;
  rows: Array<{
    cells: CellValue[];
    kind?: 'title' | 'section' | 'header' | 'data';
  }>;
}

const STATUS_LABELS_VI: Record<TaskStatus, string> = {
  BACKLOG: 'Chờ lên lịch (Backlog)',
  TODO: 'Cần làm (To Do)',
  IN_PROGRESS: 'Đang thực hiện',
  IN_REVIEW: 'Đã nộp · Chờ duyệt',
  DONE: 'Đã được duyệt (Done)',
};

const TIMELINESS_LABELS_VI: Record<TimelinessLabel, string> = {
  ON_TIME: 'Đúng hạn (10đ)',
  LATE_0_24H: 'Nộp trễ <= 24h (9đ)',
  LATE_24_48H: 'Nộp trễ 24-48h (8đ)',
  LATE_48_72H: 'Nộp trễ 48-72h (7đ)',
  LATE_OVER_72H: 'Nộp trễ > 72h (6đ)',
  AWAITING_REVIEW: 'Đang chờ duyệt',
  OVERDUE_UNSUBMITTED: 'Quá hạn chưa nộp',
  IN_PROGRESS_ON_TRACK: 'Trong hạn',
  MISSING_SUBMISSION_EVIDENCE: 'Thiếu mốc nộp duyệt',
};

const REPORT_STATUS_VI: Record<string, string> = {
  DRAFT: 'Bản nháp',
  FINALIZED: 'Đã chốt',
  PUBLISHED: 'Đã công bố',
};

const PRIORITY_LABELS_VI: Record<string, string> = {
  URGENT: 'Khẩn cấp',
  HIGH: 'Cao',
  MEDIUM: 'Trung bình',
  LOW: 'Thấp',
  NONE: 'Chưa đặt',
};

const DATE_BASIS_VI: Record<string, string> = {
  CREATED_AT: 'Theo ngày tạo công việc',
  SUBMITTED_AT: 'Theo ngày nộp bài',
  APPROVED_AT: 'Theo ngày trưởng nhóm duyệt',
};

function formatVnDateTime(iso?: string | Date | null): string {
  if (!iso) return '—';
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const vnMs = d.getTime() + 7 * 3600 * 1000;
  const vn = new Date(vnMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(vn.getUTCDate())}/${pad(vn.getUTCMonth() + 1)}/${vn.getUTCFullYear()} ${pad(vn.getUTCHours())}:${pad(vn.getUTCMinutes())}`;
}

function formatScopeText(report: ReportRecord): string {
  const snap = report.snapshot;
  if (snap.scope === 'DATE_RANGE' && snap.dateRange) {
    const { fromDate, toDate, dateBasis, periodLabel } = snap.dateRange;
    const basis = DATE_BASIS_VI[dateBasis] ?? dateBasis;
    return `${periodLabel ? `${periodLabel} · ` : ''}${fromDate} đến ${toDate} (${basis}, múi giờ VN)`;
  }
  return 'Toàn bộ công việc tại thời điểm chụp';
}

function sanitizeFilenameSlug(raw: string): string {
  const ascii = stripVietnameseDiacritics(raw)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || 'bao-cao';
}

function stripVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/—/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toExcelColName(zeroBasedIndex: number): string {
  let n = zeroBasedIndex + 1;
  let col = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipArchive(entries: Array<{ path: string; data: Buffer }>): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.path, 'utf8');
    const uncompressed = entry.data;
    const compressed = deflateRawSync(uncompressed);
    const checksum = crc32(uncompressed);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // Local file header signature
    localHeader.writeUInt16LE(20, 4); // Version needed to extract (2.0)
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // Compression method: deflate
    localHeader.writeUInt16LE(0, 10); // Mod time
    localHeader.writeUInt16LE(0x599d, 12); // Mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(uncompressed.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // Central file header signature
    centralHeader.writeUInt16LE(20, 4); // Version made by
    centralHeader.writeUInt16LE(20, 6); // Version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // Deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x599d, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(uncompressed.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDirBuf, eocd]);
}

function buildXlsxBuffer(sheets: WorksheetSpec[]): Buffer {
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF1E3A8A"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF3F76FF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF2FF"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="2" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
  </cellXfs>
</styleSheet>`;

  const contentTypesOverrides = sheets
    .map(
      (_, idx) =>
        `<Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join('');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${contentTypesOverrides}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookSheetsXml = sheets
    .map((sheet, idx) => {
      const safeName = escapeXml(
        sheet.name.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31) || `Sheet${idx + 1}`,
      );
      return `<sheet name="${safeName}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`;
    })
    .join('');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>${workbookSheetsXml}</sheets>
</workbook>`;

  const workbookRelsEntries = sheets
    .map(
      (_, idx) =>
        `<Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`,
    )
    .join('');

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${workbookRelsEntries}
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries: Array<{ path: string; data: Buffer }> = [
    { path: '[Content_Types].xml', data: Buffer.from(contentTypesXml, 'utf8') },
    { path: '_rels/.rels', data: Buffer.from(rootRelsXml, 'utf8') },
    { path: 'xl/workbook.xml', data: Buffer.from(workbookXml, 'utf8') },
    { path: 'xl/_rels/workbook.xml.rels', data: Buffer.from(workbookRelsXml, 'utf8') },
    { path: 'xl/styles.xml', data: Buffer.from(stylesXml, 'utf8') },
  ];

  sheets.forEach((sheet, sIdx) => {
    const maxCols = sheet.rows.reduce((m, r) => Math.max(m, r.cells.length), 1);
    const colWidths = new Array<number>(maxCols).fill(14);

    sheet.rows.forEach((row) => {
      row.cells.forEach((cell, cIdx) => {
        if (cell !== null && cell !== undefined) {
          const len = String(cell).length;
          colWidths[cIdx] = Math.min(54, Math.max(colWidths[cIdx]!, len + 4));
        }
      });
    });

    const colsXml = colWidths
      .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
      .join('');

    const rowsXml = sheet.rows
      .map((row, rIdx) => {
        const rowNum = rIdx + 1;
        const styleForString =
          row.kind === 'title'
            ? 1
            : row.kind === 'section'
              ? 2
              : row.kind === 'header'
                ? 3
                : 4;
        const styleForNumber = row.kind === 'header' ? 3 : 5;

        const cellsXml = row.cells
          .map((cell, cIdx) => {
            if (cell === null || cell === undefined || cell === '') {
              return row.kind === 'header' || row.kind === 'data'
                ? `<c r="${toExcelColName(cIdx)}${rowNum}" s="${styleForString}" t="inlineStr"><is><t></t></is></c>`
                : '';
            }
            const cellRef = `${toExcelColName(cIdx)}${rowNum}`;
            if (typeof cell === 'number' && Number.isFinite(cell)) {
              return `<c r="${cellRef}" s="${styleForNumber}"><v>${cell}</v></c>`;
            }
            return `<c r="${cellRef}" s="${styleForString}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(String(cell))}</t></is></c>`;
          })
          .filter(Boolean)
          .join('');

        return `<row r="${rowNum}">${cellsXml}</row>`;
      })
      .join('');

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;

    entries.push({
      path: `xl/worksheets/sheet${sIdx + 1}.xml`,
      data: Buffer.from(sheetXml, 'utf8'),
    });
  });

  return buildZipArchive(entries);
}

function buildCsvBuffer(sheets: WorksheetSpec[]): Buffer {
  const escapeCsvCell = (val: CellValue): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines: string[] = [];
  sheets.forEach((sheet, idx) => {
    if (idx > 0) lines.push('');
    lines.push(`# === ${sheet.name} ===`);
    for (const row of sheet.rows) {
      if (row.cells.length === 0) {
        lines.push('');
      } else {
        lines.push(row.cells.map(escapeCsvCell).join(','));
      }
    }
  });

  return Buffer.from(`\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
}

// Embed a redistributable Unicode font so exports do not depend on host fonts.
function buildPdfBuffer(params: { report: ReportRecord; sheets: WorksheetSpec[]; canReadAllDetails: boolean }): Buffer {
  const { report, sheets } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.addFileToVFS('NotoSans.ttf', readFileSync(join(__dirname, '../../../assets/fonts/NotoSans-Regular.ttf')).toString('base64'));
  doc.addFont('NotoSans.ttf', 'NotoSans', 'normal');
  doc.setFont('NotoSans');
  const margin = 40, width = doc.internal.pageSize.getWidth() - margin * 2;
  let y = 46;
  const write = (text: string, size = 10, heading = false) => {
    doc.setFontSize(size);
    doc.setTextColor(heading ? '#2458c7' : '#172033');
    const lines: string[] = doc.splitTextToSize(text.normalize('NFC'), width);
    for (const line of lines) {
      if (y > 780 - size) { doc.addPage(); y = 46; }
      doc.text(line, margin, y);
      y += size * 1.5;
    }
    y += 5;
  };
  write(report.type === 'PROJECT' ? 'BÁO CÁO TỔNG THỂ DỰ ÁN' : 'BÁO CÁO ĐÓNG GÓP CÁ NHÂN', 18, true);
  write(report.title, 13);
  write('Phiên bản: ' + report.version + ' | ' + (REPORT_STATUS_VI[report.status] ?? report.status));
  write('Dự án: ' + report.projectId + (report.subjectUserId ? ' | Thành viên: ' + report.subjectUserId : ''));
  write('Phạm vi: ' + formatScopeText(report));
  for (const sheet of sheets) {
    write(sheet.name, 14, true);
    let headers: string[] = [];
    for (const row of sheet.rows) {
      if (!row.cells.length || row.kind === 'title') continue;
      if (row.kind === 'header') { headers = row.cells.map(c => String(c ?? '')); continue; }
      if (row.kind === 'section') { headers = []; write(String(row.cells[0] ?? ''), 12, true); continue; }
      // Long descriptions and comments flow across pages; never truncate stored content.
      if (row.cells.length > 3 && headers.length === row.cells.length) {
        row.cells.forEach((cell, i) => write(headers[i] + ': ' + String(cell ?? '—')));
      } else {
        write(row.cells.map(c => String(c ?? '—')).join('  |  '));
      }
      y += 4;
    }
  }
  const total = doc.getNumberOfPages();
  for (let page = 1; page <= total; page++) {
    doc.setPage(page); doc.setFontSize(8); doc.setTextColor('#64748b');
    doc.text('Chụp lúc: ' + formatVnDateTime(report.snapshot.overview.computedAt) + ' | Trang ' + page + '/' + total, margin, 813);
  }
  return Buffer.from(doc.output('arraybuffer'));
}

@Injectable()
export class ReportsExportService {
  ensureEnrichedSnapshot(report: ReportRecord): ReportRecord {
    const snap = report.snapshot;
    const refMs = Number.isFinite(Date.parse(snap.overview.computedAt))
      ? Date.parse(snap.overview.computedAt)
      : Date.now();

    const tasks = snap.tasks;
    if (
      report.type === 'PROJECT' &&
      (!snap.projectInsights || !Array.isArray(snap.projectInsights.urgentTasks))
    ) {
      return {
        ...report,
        snapshot: {
          ...snap,
          tasks,
          projectInsights: calculateProjectInsights(tasks, refMs),
        },
      };
    }

    if (
      report.type === 'PERSONAL' &&
      (!snap.personalInsights ||
        typeof snap.personalInsights.openTasksCount !== 'number')
    ) {
      const subjectId = report.subjectUserId ?? '';
      return {
        ...report,
        snapshot: {
          ...snap,
          tasks,
          personalInsights: calculatePersonalInsights(tasks, subjectId, refMs),
        },
      };
    }

    return report;
  }

  generateExportFile(params: {
    report: ReportRecord;
    format: ReportExportFormat;
    canReadAllDetails: boolean;
  }): GeneratedReportFile {
    const enriched = this.ensureEnrichedSnapshot(params.report);
    const sheets =
      enriched.type === 'PROJECT'
        ? this.buildProjectSheets(enriched, params.canReadAllDetails)
        : this.buildPersonalSheets(enriched);

    const typePrefix = enriched.type === 'PROJECT' ? 'du-an' : `ca-nhan-${sanitizeFilenameSlug(enriched.subjectUserId ?? 'member')}`;
    const baseName = `bao-cao-${typePrefix}-${sanitizeFilenameSlug(enriched.title)}-v${enriched.version || 1}`;

    if (params.format === 'csv') {
      return {
        buffer: buildCsvBuffer(sheets),
        mimeType: 'text/csv; charset=utf-8',
        filename: `${baseName}.csv`,
      };
    }

    if (params.format === 'pdf') {
      return {
        buffer: buildPdfBuffer({
          report: enriched,
          sheets,
          canReadAllDetails: params.canReadAllDetails,
        }),
        mimeType: 'application/pdf',
        filename: `${baseName}.pdf`,
      };
    }

    return {
      buffer: buildXlsxBuffer(sheets),
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `${baseName}.xlsx`,
    };
  }

  private buildProjectSheets(report: ReportRecord, canReadAllDetails: boolean): WorksheetSpec[] {
    const ov = report.snapshot.overview;
    const refMs = Number.isFinite(Date.parse(ov.computedAt))
      ? Date.parse(ov.computedAt)
      : Date.now();
    const insights: ProjectReportInsights =
      report.snapshot.projectInsights ?? calculateProjectInsights(report.snapshot.tasks, refMs);
    const s = insights.summary;

    const overviewRows: WorksheetSpec['rows'] = [
      { cells: [`BÁO CÁO TỔNG THỂ DỰ ÁN — ${report.title}`], kind: 'title' },
      { cells: [] },
      { cells: ['Thông tin định danh & phiên bản'], kind: 'section' },
      { cells: ['Trường thông tin', 'Giá trị'], kind: 'header' },
      { cells: ['Mã dự án', report.projectId], kind: 'data' },
      { cells: ['Loại báo cáo', 'Tổng thể dự án (PROJECT)'], kind: 'data' },
      { cells: ['Phiên bản báo cáo', `v${report.version || 1} (Lưu nháp #${report.revision})`], kind: 'data' },
      { cells: ['Trạng thái báo cáo', REPORT_STATUS_VI[report.status] ?? report.status], kind: 'data' },
      { cells: ['Phạm vi kỳ báo cáo', formatScopeText(report)], kind: 'data' },
      { cells: ['Thời điểm chụp số liệu (Giờ VN)', formatVnDateTime(ov.computedAt)], kind: 'data' },
      { cells: [] },
      { cells: ['Chỉ số điều phối & tiến độ toàn dự án'], kind: 'section' },
      { cells: ['Chỉ số', 'Giá trị', 'Giải thích nghiệp vụ'], kind: 'header' },
      { cells: ['Tổng công việc hiệu lực', ov.total, 'Không tính công việc đã hủy'], kind: 'data' },
      { cells: ['Đã được Owner duyệt (Done)', ov.done, 'Công việc hoàn tất nghiệm thu'], kind: 'data' },
      { cells: ['Tỷ lệ hoàn thành (%)', ov.completionRate, 'Done / Tổng công việc hiệu lực'], kind: 'data' },
      {
        cells: [
          'Tỷ lệ nộp đúng hạn (%)',
          s.onTimeRateAmongScored ?? '—',
          'Nộp đúng hạn / Tổng việc đã duyệt có mốc nộp (khác với tỷ lệ hoàn thành)',
        ],
        kind: 'data',
      },
      { cells: ['Đang thực hiện (In Progress)', s.inProgressOnlyCount, 'Đang triển khai, chưa nộp duyệt'], kind: 'data' },
      { cells: ['Đã nộp · Chờ duyệt (In Review)', s.awaitingReviewCount, 'Không tính là quá hạn chưa nộp'], kind: 'data' },
      { cells: ['Chưa bắt đầu (Backlog + To Do)', s.notStartedCount, 'Chưa chuyển sang đang làm'], kind: 'data' },
      { cells: ['Hoàn thành đúng hạn', s.approvedOnTimeCount, 'Nộp trước hoặc đúng hạn áp dụng'], kind: 'data' },
      { cells: ['Hoàn thành nhưng nộp trễ', s.approvedLateCount, 'Đã Done nhưng mốc nộp vượt hạn'], kind: 'data' },
      { cells: ['Đang quá hạn chưa nộp', s.overdueUnsubmittedCount, 'Chưa nộp và đã quá hạn tại lúc chụp'], kind: 'data' },
      { cells: ['Sắp đến hạn (trong 72h tới)', s.dueSoonCount ?? 0, 'Chưa nộp và sắp chạm hạn chót'], kind: 'data' },
      { cells: ['Tổng việc cần xử lý ngay', s.urgentActionCount ?? s.overdueUnsubmittedCount, 'Quá hạn chưa nộp + Sắp đến hạn'], kind: 'data' },
      { cells: ['Số thành viên tham gia nhận việc', s.activeAssigneeCount, 'Tính trên các việc trong snapshot'], kind: 'data' },
      {
        cells: [
          'TB thời gian xử lý (giờ)',
          s.averageProcessingHours ?? '—',
          'Từ lúc tạo đến lúc nộp (không phải giờ công thực tế)',
        ],
        kind: 'data',
      },
      {
        cells: [
          'TB thời gian chờ duyệt (giờ)',
          s.averageReviewWaitHours ?? '—',
          'Từ lúc nộp đến lúc Owner duyệt (tách biệt với trễ hạn)',
        ],
        kind: 'data',
      },
    ];

    if (canReadAllDetails && report.ownerComment) {
      overviewRows.push(
        { cells: [] },
        { cells: ['Nhận xét của người lập báo cáo'], kind: 'section' },
        { cells: ['Nội dung nhận xét', report.ownerComment], kind: 'data' },
      );
    }

    const sheets: WorksheetSpec[] = [{ name: 'Tổng quan dự án', rows: overviewRows }];

    if (!canReadAllDetails) {
      return sheets;
    }

    const memberRows: WorksheetSpec['rows'] = [
      { cells: ['PHÂN BỔ KHỐI LƯỢNG & TIẾN ĐỘ THEO THÀNH VIÊN'], kind: 'title' },
      {
        cells: [
          'Thành viên',
          'Tổng việc giao',
          'Đã duyệt',
          'Tỷ lệ hoàn thành (%)',
          'Đúng hạn',
          'Hoàn thành trễ',
          'Chờ duyệt',
          'Đang làm',
          'Chưa bắt đầu',
          'Quá hạn chưa nộp',
        ],
        kind: 'header',
      },
      ...insights.memberBreakdown.map((m) => ({
        kind: 'data' as const,
        cells: [
          m.assigneeId,
          m.totalAssigned,
          m.doneCount,
          m.completionRate,
          m.approvedOnTimeCount,
          m.approvedLateCount,
          m.awaitingReviewCount,
          m.inProgressCount,
          m.notStartedCount,
          m.overdueUnsubmittedCount,
        ],
      })),
    ];

    const urgentRows: WorksheetSpec['rows'] = [
      { cells: ['DANH SÁCH VIỆC CẦN XỬ LÝ NGAY (QUÁ HẠN & SẮP ĐẾN HẠN)'], kind: 'title' },
      {
        cells: [
          'Mã công việc',
          'Tên công việc',
          'Tình trạng khẩn',
          'Mức ưu tiên',
          'Người phụ trách',
          'Trạng thái',
          'Hạn chót (VN)',
          'Số ngày trễ / Còn lại',
          'Yêu cầu bổ sung',
          'Ghi chú công việc',
        ],
        kind: 'header',
      },
      ...(insights.urgentTasks.length > 0
        ? insights.urgentTasks.map((u) => ({
            kind: 'data' as const,
            cells: [
              u.taskId,
              u.title ?? '—',
              u.urgencyType === 'OVERDUE' ? 'Quá hạn chưa nộp' : 'Sắp đến hạn (<= 72h)',
              PRIORITY_LABELS_VI[u.priority] ?? u.priority,
              u.assigneeId,
              STATUS_LABELS_VI[u.status] ?? u.status,
              formatVnDateTime(u.dueAt),
              u.urgencyType === 'OVERDUE'
                ? `Trễ ${u.overdueDays} ngày (${u.overdueHours}h)`
                : `Còn ${u.remainingHours}h`,
              u.requirements.length ? u.requirements.join('; ') : '—',
              u.note ?? '—',
            ],
          }))
        : [
            {
              kind: 'data' as const,
              cells: ['Không có công việc quá hạn hoặc sắp đến hạn tại thời điểm chụp', '', '', '', '', '', '', '', '', ''],
            },
          ]),
    ];

    const taskRows: WorksheetSpec['rows'] = [
      { cells: ['TRUY VẾT CHI TIẾT CÔNG VIỆC TRONG SNAPSHOT DỰ ÁN'], kind: 'title' },
      {
        cells: [
          'Mã công việc',
          'Tên công việc',
          'Mức ưu tiên',
          'Người phụ trách',
          'Trạng thái',
          'Ngày tạo (VN)',
          'Hạn áp dụng (VN)',
          'Lúc nộp (VN)',
          'Lúc duyệt (VN)',
          'Độ trễ (giờ)',
          'Điểm việc (/10)',
          'Phân loại hạn',
          'Yêu cầu bổ sung',
          'Ghi chú công việc',
        ],
        kind: 'header',
      },
      ...report.snapshot.tasks
        .filter((t) => !t.cancelled)
        .map((t) => {
          const ev = evaluateTaskAssessment(t, refMs);
          return {
            kind: 'data' as const,
            cells: [
              ev.taskId,
              ev.title ?? '—',
              PRIORITY_LABELS_VI[ev.priority] ?? ev.priority,
              t.assigneeId,
              STATUS_LABELS_VI[ev.status] ?? ev.status,
              formatVnDateTime(ev.createdAt),
              formatVnDateTime(ev.effectiveDueAt),
              formatVnDateTime(ev.submittedAt),
              formatVnDateTime(ev.approvedAt),
              ev.lateHours ?? '—',
              ev.taskScore ?? 'Chưa chấm',
              TIMELINESS_LABELS_VI[ev.timelinessLabel] ?? ev.timelinessLabel,
              ev.requirements.length ? ev.requirements.join('; ') : '—',
              ev.note ?? '—',
            ],
          };
        }),
    ];

    sheets.push(
      { name: 'Việc cần xử lý ngay', rows: urgentRows },
      { name: 'Phân bổ thành viên', rows: memberRows },
      { name: 'Truy vết công việc', rows: taskRows },
    );
    return sheets;
  }

  private buildPersonalSheets(report: ReportRecord): WorksheetSpec[] {
    const ov = report.snapshot.overview;
    const refMs = Number.isFinite(Date.parse(ov.computedAt))
      ? Date.parse(ov.computedAt)
      : Date.now();
    const subjectId = report.subjectUserId ?? '';
    const insights: PersonalReportInsights =
      report.snapshot.personalInsights ??
      calculatePersonalInsights(report.snapshot.tasks, subjectId, refMs);
    const p = insights.punctuality;

    const overviewRows: WorksheetSpec['rows'] = [
      { cells: [`BÁO CÁO ĐÓNG GÓP CÁ NHÂN — ${report.title}`], kind: 'title' },
      { cells: [] },
      { cells: ['Thông tin cá nhân & kỳ đánh giá'], kind: 'section' },
      { cells: ['Trường thông tin', 'Giá trị'], kind: 'header' },
      { cells: ['Mã dự án', report.projectId], kind: 'data' },
      { cells: ['Thành viên được đánh giá', subjectId || '—'], kind: 'data' },
      { cells: ['Phiên bản báo cáo', `v${report.version || 1} (Lưu nháp #${report.revision})`], kind: 'data' },
      { cells: ['Trạng thái báo cáo', REPORT_STATUS_VI[report.status] ?? report.status], kind: 'data' },
      { cells: ['Phạm vi kỳ báo cáo', formatScopeText(report)], kind: 'data' },
      { cells: ['Thời điểm chụp số liệu (Giờ VN)', formatVnDateTime(ov.computedAt)], kind: 'data' },
      { cells: [] },
      { cells: ['Hiệu suất thực thi & kỷ luật hạn chót cá nhân'], kind: 'section' },
      { cells: ['Chỉ số cá nhân', 'Giá trị', 'Quy tắc tính'], kind: 'header' },
      { cells: ['Tổng công việc được giao', ov.total, 'Công việc hiệu lực của thành viên'], kind: 'data' },
      { cells: ['Đã được Owner duyệt (Done)', ov.done, 'Đã hoàn thành nghiệm thu'], kind: 'data' },
      { cells: ['Tỷ lệ hoàn thành cá nhân (%)', ov.completionRate, 'Done / Tổng việc được giao'], kind: 'data' },
      {
        cells: [
          'Tỷ lệ nộp đúng hạn (%)',
          p.onTimeRate ?? '—',
          'Tính trên các việc đã duyệt có mốc nộp (khác với tỷ lệ hoàn thành)',
        ],
        kind: 'data',
      },
      {
        cells: [
          'Điểm TB công việc đã duyệt (/10)',
          ov.approvedTaskAverage ?? 'Chưa đủ dữ liệu',
          'Chưa phải điểm tổng kết cuối đợt (việc chưa duyệt không tính 0)',
        ],
        kind: 'data',
      },
      { cells: ['Tổng công việc còn mở (chưa Done)', insights.openTasksCount, 'Chờ duyệt + Đang thực hiện + Chưa bắt đầu'], kind: 'data' },
      { cells: ['Đang nộp · Chờ Owner duyệt (In Review)', insights.awaitingReviewCount, 'Đóng góp đã nộp đang chờ nghiệm thu'], kind: 'data' },
      { cells: ['Đang thực hiện (In Progress)', insights.inProgressOnlyCount, 'Đang làm, chưa nộp'], kind: 'data' },
      { cells: ['Chưa bắt đầu (Backlog + To Do)', insights.notStartedCount, 'Chưa bắt đầu triển khai'], kind: 'data' },
      { cells: ['Đang quá hạn chưa nộp', insights.overdueUnsubmittedCount, 'Chưa nộp và vượt hạn chót'], kind: 'data' },
      { cells: ['Đúng hạn (10 điểm)', p.onTimeCount, 'Nộp trước hoặc đúng hạn áp dụng'], kind: 'data' },
      { cells: ['Nộp trễ (0, 24] giờ (9 điểm)', p.lateUpTo24hCount, 'Trừ 1 điểm'], kind: 'data' },
      { cells: ['Nộp trễ (24, 48] giờ (8 điểm)', p.late24To48hCount, 'Trừ 2 điểm'], kind: 'data' },
      { cells: ['Nộp trễ (48, 72] giờ (7 điểm)', p.late48To72hCount, 'Trừ 3 điểm'], kind: 'data' },
      { cells: ['Nộp trễ > 72 giờ (6 điểm)', p.lateOver72hCount, 'Mức trừ tối đa 40%'], kind: 'data' },
      { cells: ['TB thời gian xử lý cá nhân (giờ)', insights.averageProcessingHours ?? '—', 'Từ tạo đến nộp'], kind: 'data' },
      { cells: ['TB thời gian chờ duyệt (giờ)', insights.averageReviewWaitHours ?? '—', 'Từ nộp đến duyệt (không tính phạt cá nhân)'], kind: 'data' },
    ];

    if (report.ownerComment) {
      overviewRows.push(
        { cells: [] },
        { cells: ['Nhận xét đánh giá của Owner'], kind: 'section' },
        { cells: ['Nội dung nhận xét', report.ownerComment], kind: 'data' },
      );
    }

    const taskRows: WorksheetSpec['rows'] = [
      { cells: [`TRUY VẾT TỪNG ĐẦU VIỆC CỦA ${subjectId.toUpperCase()}`], kind: 'title' },
      {
        cells: [
          'Mã công việc',
          'Tên công việc',
          'Mức ưu tiên',
          'Trạng thái',
          'Ngày tạo (VN)',
          'Hạn áp dụng (VN)',
          'Lúc nộp (VN)',
          'Lúc duyệt (VN)',
          'Độ trễ (giờ)',
          'Điểm việc (/10)',
          'Mức độ đúng hạn',
          'Yêu cầu bổ sung',
          'Ghi chú công việc',
        ],
        kind: 'header',
      },
      ...insights.taskAssessments.map((ev) => ({
        kind: 'data' as const,
        cells: [
          ev.taskId,
          ev.title ?? '—',
          PRIORITY_LABELS_VI[ev.priority] ?? ev.priority,
          STATUS_LABELS_VI[ev.status] ?? ev.status,
          formatVnDateTime(ev.createdAt),
          formatVnDateTime(ev.effectiveDueAt),
          formatVnDateTime(ev.submittedAt),
          formatVnDateTime(ev.approvedAt),
          ev.lateHours ?? '—',
          ev.taskScore ?? 'Chưa chấm',
          TIMELINESS_LABELS_VI[ev.timelinessLabel] ?? ev.timelinessLabel,
          ev.requirements.length ? ev.requirements.join('; ') : '—',
          ev.note ?? '—',
        ],
      })),
    ];

    return [
      { name: 'Tổng quan cá nhân', rows: overviewRows },
      { name: 'Chi tiết công việc', rows: taskRows },
    ];
  }
}
