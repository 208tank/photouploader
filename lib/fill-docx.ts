import JSZip from 'jszip';
import type { PhotoRecord } from './db';
import { saveReportBlob } from './save-file';
import { compressForReport, type CompressionLevel } from './image-utils';
import { perPageAt, isGridLayout, fitInches, type LayoutMode } from './layout';

export interface FillFields {
  clientName: string;
  inspectionTitle: string;
  appendixLabel: string;
  projectReference: string;
}

export interface FillOptions {
  sessionName: string;
  photos: PhotoRecord[];
  layoutMode: LayoutMode;
  fields: FillFields;
  footerTagline?: string;
  includeToc?: boolean;
  // Optional folder (File System Access API) to save the report into; falls back to download.
  saveDir?: any;
  // Picture compression for the photos in the report (see COMPRESSION_PRESETS).
  compression?: CompressionLevel;
}

const EMU_PER_INCH = 914400;

// Original strings baked into the Acuren R3 template that we swap for per-report values.
const ORIG_CLIENT = 'Calgary Fuel Facilities Corporation (CFFC) c/o FSM Management Group Inc.';
const ORIG_TITLE = 'Tank 4 – Out-of-Service Inspection';
const ORIG_APPENDIX = 'Appendix D';
const ORIG_TAGLINE = 'A Higher Level of Reliability';
const ORIG_PROJREF =
  '208-J300295-61 CFFC C/O FSM Tank Management Group Inc Tank T-4 Out-of-Service (Generated using CAN-QUA-02F010 R07 05/10/2018';

function xmlEscape(s: string): string {
  return (s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Build a STATIC table of contents block: a heading, one dotted-leader line per image with the
// real page number computed at export time, then a page break so photos start on a fresh page.
// Static text means it is correct the instant the file opens — no Word "update fields" step and
// no field codes ever appear in the document body.
function tocBlockXml(entries: { label: string; page: number }[]): string {
  const heading =
    '<w:p><w:pPr><w:spacing w:after="160"/><w:jc w:val="center"/></w:pPr>' +
    '<w:r><w:rPr><w:b/><w:bCs/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr>' +
    '<w:t>Table of Contents</w:t></w:r></w:p>';
  // Right tab stop at the content-width edge (page 12240 − left/right margins 1080 each).
  const lines = entries
    .map(
      (e) =>
        '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="10080"/></w:tabs>' +
        '<w:spacing w:after="80"/></w:pPr>' +
        `<w:r><w:t xml:space="preserve">${xmlEscape(e.label)}</w:t></w:r>` +
        `<w:r><w:tab/><w:t>${e.page}</w:t></w:r></w:p>`
    )
    .join('');
  const pageBreak = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  return heading + lines + pageBreak;
}

// Replace the text content of the first run that currently holds `orig` with `next`.
// Keeps all surrounding run/paragraph formatting intact.
function replaceText(xml: string, orig: string, next: string | undefined): string {
  if (next == null) return xml;
  const trimmed = next.trim();
  if (!trimmed) return xml; // leave template default when field left blank
  const escOrig = orig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // match <w:t ...>ORIG</w:t> (optional xml:space attr)
  const re = new RegExp('(<w:t[^>]*>)' + escOrig + '(</w:t>)');
  return xml.replace(re, '$1' + xmlEscape(trimmed) + '$2');
}

function extFor(blob: Blob): 'png' | 'jpeg' {
  const t = (blob?.type ?? '').toLowerCase();
  return t.includes('png') ? 'png' : 'jpeg';
}

// Fit image into the caption-row image cell, preserving aspect ratio. Returns EMU.
function imageExtent(photo: PhotoRecord, perPage: 2 | 3): { cx: number; cy: number } {
  const w = photo?.width ?? 800;
  const h = photo?.height ?? 600;
  const ratio = w > 0 && h > 0 ? w / h : 4 / 3;
  // Column width is fixed by the template (image cell ≈ 4.36"); fill it as much as cell padding allows.
  const maxWidthIn = 4.2;
  // 2/page images are taller, but kept so two rows always fit one physical page.
  const maxHeightIn = perPage === 2 ? 3.45 : 2.3;
  let wIn = maxWidthIn;
  let hIn = wIn / ratio;
  if (hIn > maxHeightIn) {
    hIn = maxHeightIn;
    wIn = hIn * ratio;
  }
  return { cx: Math.round(wIn * EMU_PER_INCH), cy: Math.round(hIn * EMU_PER_INCH) };
}

// --- 2-column grid layouts (4 or 6 per page, caption under each image) ---
// Content area of the template page is 10080 twips wide (7") and about 12528 twips tall.
const GRID_COL_TW = 5040;
// Exact row heights match the template's proven 2/page (5600) and 3/page (3744) rows, so 2 or 3 grid rows
// always fit one page under the letterhead.
const GRID_ROW_TW = { grid4: 5600, grid6: 3744 } as const;
const GRID_IMG_IN = { grid4: { w: 3.25, h: 3.0 }, grid6: { w: 3.25, h: 1.75 } } as const; // leaves space for a 2-3 line caption

const CELL_PR =
  `<w:tcPr><w:tcW w:w="${GRID_COL_TW}" w:type="dxa"/><w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/>` +
  '<w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>';

// One grid cell: the image (with the template's picture frame), then "Image n" and the description, centred.
function buildGridCell(
  drawingTemplate: string,
  opts: { imageNo: number; description: string; embedId: string; cx: number; cy: number; docPrId: number }
): string {
  let drawing = drawingTemplate
    .replace(/r:embed="[^"]*"/, `r:embed="${opts.embedId}"`)
    .replace(/<wp:extent cx="\d+" cy="\d+"\/>/, `<wp:extent cx="${opts.cx}" cy="${opts.cy}"/>`)
    .replace(/<a:ext cx="\d+" cy="\d+"\/>/, `<a:ext cx="${opts.cx}" cy="${opts.cy}"/>`)
    .replace(/<wp:docPr id="\d+" name="[^"]*"\/>/, `<wp:docPr id="${opts.docPrId}" name="Picture ${opts.imageNo}"/>`);
  const centred = '<w:pPr><w:pStyle w:val="NoSpacing"/><w:jc w:val="center"/></w:pPr>';
  return (
    '<w:tc>' + CELL_PR +
    `<w:p><w:pPr><w:pStyle w:val="NoSpacing"/><w:spacing w:after="80"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:noProof/></w:rPr>${drawing}</w:r></w:p>` +
    `<w:p>${centred.replace('</w:pPr>', '<w:rPr><w:b/><w:bCs/></w:rPr></w:pPr>')}<w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t>Image ${opts.imageNo}</w:t></w:r></w:p>` +
    `<w:p>${centred}<w:r><w:t xml:space="preserve">${xmlEscape(opts.description)}</w:t></w:r></w:p>` +
    '</w:tc>'
  );
}

const EMPTY_GRID_CELL = '<w:tc>' + CELL_PR + '<w:p><w:pPr><w:pStyle w:val="NoSpacing"/></w:pPr></w:p></w:tc>';

function buildGridRow(cells: string[], heightTw: number): string {
  return (
    '<w:tr><w:tblPrEx><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPrEx>' +
    `<w:trPr><w:cantSplit/><w:trHeight w:hRule="exact" w:val="${heightTw}"/></w:trPr>` +
    (cells[0] ?? EMPTY_GRID_CELL) + (cells[1] ?? EMPTY_GRID_CELL) +
    '</w:tr>'
  );
}

// Build the raw XML for one photo row from the extracted row template.
function buildRow(
  rowTemplate: string,
  opts: {
    imageNo: number;
    description: string;
    embedId: string;
    cx: number;
    cy: number;
    docPrId: number;
    perPage: 2 | 3;
  }
): string {
  let row = rowTemplate;
  row = row.replace(/<w:t>Image 1<\/w:t>/, `<w:t>Image ${opts.imageNo}</w:t>`);
  row = row.replace(
    /<w:t xml:space="preserve">Tank Overview <\/w:t>/,
    `<w:t xml:space="preserve">${xmlEscape(opts.description)}</w:t>`
  );
  row = row.replace(/r:embed="rId6"/, `r:embed="${opts.embedId}"`);
  // both <wp:extent> and <a:ext> carry the same cx/cy in the template
  row = row.replace(/cx="3800475" cy="2140582"/g, `cx="${opts.cx}" cy="${opts.cy}"`);
  row = row.replace(
    /<wp:docPr id="2091325614" name="Picture 13"\/>/,
    `<wp:docPr id="${opts.docPrId}" name="Picture ${opts.imageNo}"/>`
  );
  // adjust the exact row height for the layout
  row = row.replace(/<w:trHeight w:hRule="exact" w:val="3744"\/>/, `<w:trHeight w:hRule="exact" w:val="${opts.perPage === 2 ? 5600 : 3744}"/>`);
  return row;
}

// Fill the Acuren .docx template with the session's photos and report fields, preserving the
// template's exact header, footer, logo, fonts and page setup. Returns the completed .docx blob.
export async function fillDocx(baseBlob: Blob, opts: FillOptions): Promise<Blob> {
  const zip = await JSZip.loadAsync(baseBlob);

  // --- document.xml: rebuild the photo table ---
  const docPath = 'word/document.xml';
  let docXml = await zip.file(docPath)!.async('string');

  const tblMatch = docXml.match(/<w:tbl>[\s\S]*?<\/w:tbl>/);
  if (!tblMatch) throw new Error('Template body table not found');
  const tbl = tblMatch[0];
  const headEnd = tbl.indexOf('<w:tr');
  const tableHead = tbl.slice(0, headEnd); // <w:tbl> + tblPr + tblGrid
  const firstRow = tbl.match(/<w:tr[\s\S]*?<\/w:tr>/)![0];

  const sorted = [...(opts.photos ?? [])].sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0));

  // Prepare relationships + content types additions.
  const relsPath = 'word/_rels/document.xml.rels';
  let relsXml = await zip.file(relsPath)!.async('string');
  const relAdditions: string[] = [];

  // Build one row per photo. A single table lets the fixed row heights paginate naturally
  // (exactly how the original template yields 3 photos per page) with no manual page breaks.
  const rowsXml: string[] = [];
  const tocEntries: { label: string; page: number }[] = [];
  let i = 0;
  let imageNo = 1;
  let docPrId = 900000000;
  let mediaIdx = 0;
  // The table of contents occupies page 1, so the first photo page is page 2.
  let pageNo = 2;

  const grid = isGridLayout(opts.layoutMode) ? opts.layoutMode : null;
  const drawingTemplate = firstRow.match(/<w:drawing>[\s\S]*?<\/w:drawing>/)?.[0] ?? '';
  if (grid && !drawingTemplate) throw new Error('Template photo not found in the photo table');

  while (i < sorted.length) {
    const perPage = perPageAt(sorted, i, opts.layoutMode);
    const pageCells: string[] = [];
    for (let j = 0; j < perPage && i < sorted.length; j++, i++) {
      const photo = sorted[i]!;
      const raw = photo?.annotatedBlob ?? photo?.blob;
      if (!raw) { continue; }
      const blob = (await compressForReport(raw, opts.compression))?.blob ?? raw; // photos imported before automatic resizing, annotated copies
      const ext = extFor(blob);
      const fileName = `photo${mediaIdx + 1}.${ext}`;
      const buf = await blob.arrayBuffer();
      zip.file(`word/media/${fileName}`, buf);
      const embedId = `rIdPhoto${mediaIdx + 1}`;
      relAdditions.push(
        `<Relationship Id="${embedId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${fileName}"/>`
      );
      const descText = photo?.description?.trim();
      const desc = descText || `Image ${imageNo}`;
      if (opts.includeToc) {
        tocEntries.push({
          label: descText ? `Image ${imageNo} – ${descText}` : `Image ${imageNo}`,
          page: pageNo,
        });
      }
      if (grid) {
        const box = fitInches(photo, GRID_IMG_IN[grid].w, GRID_IMG_IN[grid].h);
        pageCells.push(
          buildGridCell(drawingTemplate, {
            imageNo,
            description: descText || '',
            embedId,
            cx: Math.round(box.w * EMU_PER_INCH),
            cy: Math.round(box.h * EMU_PER_INCH),
            docPrId: docPrId++,
          })
        );
      } else {
        const rowPerPage = perPage === 2 ? 2 : 3;
        const { cx, cy } = imageExtent(photo, rowPerPage);
        rowsXml.push(
          buildRow(firstRow, {
            imageNo,
            description: desc,
            embedId,
            cx,
            cy,
            docPrId: docPrId++,
            perPage: rowPerPage,
          })
        );
      }
      imageNo++;
      mediaIdx++;
    }
    if (grid) {
      for (let k = 0; k < pageCells.length; k += 2) rowsXml.push(buildGridRow(pageCells.slice(k, k + 2), GRID_ROW_TW[grid]));
    }
    pageNo++;
  }

  // The grid uses the template's table settings with two equal columns.
  const head = grid
    ? tableHead.replace(/<w:tblGrid>[\s\S]*?<\/w:tblGrid>/, `<w:tblGrid><w:gridCol w:w="${GRID_COL_TW}"/><w:gridCol w:w="${GRID_COL_TW}"/></w:tblGrid>`)
    : tableHead;

  const tableXml =
    rowsXml.length === 0
      ? '<w:p><w:pPr><w:pStyle w:val="NoSpacing"/></w:pPr><w:r><w:t>No photos in this report.</w:t></w:r></w:p>'
      : head + rowsXml.join('') + '</w:tbl>';

  // Prepend a pre-computed Table of Contents (own page) when requested and there are photos.
  const bodyXml =
    opts.includeToc && rowsXml.length > 0 ? tocBlockXml(tocEntries) + tableXml : tableXml;

  docXml = docXml.replace(/<w:tbl>[\s\S]*?<\/w:tbl>/, bodyXml);

  // Fill header fields (header1.xml) and footer fields (footer1.xml).
  const headerPath = 'word/header1.xml';
  if (zip.file(headerPath)) {
    let h = await zip.file(headerPath)!.async('string');
    h = replaceText(h, ORIG_CLIENT, opts.fields.clientName);
    h = replaceText(h, ORIG_TITLE, opts.fields.inspectionTitle);
    h = replaceText(h, ORIG_APPENDIX, opts.fields.appendixLabel);
    zip.file(headerPath, h);
  }
  const footerPath = 'word/footer1.xml';
  if (zip.file(footerPath)) {
    let f = await zip.file(footerPath)!.async('string');
    f = replaceText(f, ORIG_TAGLINE, opts.footerTagline);
    f = replaceText(f, ORIG_PROJREF, opts.fields.projectReference);
    zip.file(footerPath, f);
  }

  // Write relationships.
  relsXml = relsXml.replace('</Relationships>', relAdditions.join('') + '</Relationships>');
  zip.file(relsPath, relsXml);
  zip.file(docPath, docXml);

  return zip.generateAsync({ type: 'blob', mimeType:
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

export async function fillDocxAndSave(
  baseBlob: Blob,
  opts: FillOptions
): Promise<'folder' | 'download'> {
  const blob = await fillDocx(baseBlob, opts);
  const name = (opts.sessionName || 'report').replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'report';
  return saveReportBlob(blob, `${name}_Photo_Report.docx`, opts.saveDir);
}
