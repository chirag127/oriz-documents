// Isomorphic PDF AcroForm inspection, filling, flattening, and flat-page text overlays.
// Powered by @cantoo/pdf-lib (MIT), loaded dynamically only when called.
import { toWinAnsiSafe } from './annotate-ops';

async function loadPdfLib() {
  return import('@cantoo/pdf-lib');
}

export type PdfFormFieldKind = 'text' | 'checkbox' | 'dropdown' | 'radio' | 'option-list' | 'unsupported';

export interface PdfFormFieldInfo {
  readonly name: string;
  readonly kind: PdfFormFieldKind;
  readonly readOnly: boolean;
  readonly multiline?: boolean;
  readonly options?: readonly string[];
  readonly value: string | boolean;
}

export interface TextOverlay {
  readonly id: string;
  readonly pageNumber: number;
  /** Normalized 0..1 coordinates (top-left origin). */
  readonly x: number;
  readonly y: number;
  readonly text: string;
  readonly fontSize: number;
}

export interface FillFormOptions {
  readonly values: Readonly<Record<string, string | boolean>>;
  readonly flatten?: boolean;
  readonly overlays?: readonly TextOverlay[];
}

/** Reads every AcroForm field from a PDF so the UI can render native form inputs. */
export async function inspectPdfFormFields(bytes: Uint8Array): Promise<PdfFormFieldInfo[]> {
  const { PDFDocument, PDFTextField, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFOptionList } =
    await loadPdfLib();
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const form = doc.getForm();
  const fields = form.getFields();

  return fields.map((field): PdfFormFieldInfo => {
    const name = field.getName();
    const readOnly = field.isReadOnly();
    if (field instanceof PDFTextField) {
      return {
        name,
        kind: 'text',
        readOnly,
        multiline: field.isMultiline(),
        value: field.getText() ?? '',
      };
    }
    if (field instanceof PDFCheckBox) {
      return {
        name,
        kind: 'checkbox',
        readOnly,
        value: field.isChecked(),
      };
    }
    if (field instanceof PDFDropdown) {
      const selected = field.getSelected();
      return {
        name,
        kind: 'dropdown',
        readOnly,
        options: field.getOptions(),
        value: selected[0] ?? '',
      };
    }
    if (field instanceof PDFRadioGroup) {
      return {
        name,
        kind: 'radio',
        readOnly,
        options: field.getOptions(),
        value: field.getSelected() ?? '',
      };
    }
    if (field instanceof PDFOptionList) {
      const selected = field.getSelected();
      return {
        name,
        kind: 'option-list',
        readOnly,
        options: field.getOptions(),
        value: selected[0] ?? '',
      };
    }
    return {
      name,
      kind: 'unsupported',
      readOnly,
      value: '',
    };
  });
}

/** Updates AcroForm fields, draws optional text overlays (for flat PDFs), and optionally flattens. */
export async function fillPdfFormBytes(bytes: Uint8Array, options: FillFormOptions): Promise<Uint8Array> {
  const {
    PDFDocument,
    PDFTextField,
    PDFCheckBox,
    PDFDropdown,
    PDFRadioGroup,
    PDFOptionList,
    StandardFonts,
    rgb,
  } = await loadPdfLib();
  const doc = await PDFDocument.load(bytes);
  const form = doc.getForm();
  const fields = form.getFields();

  for (const field of fields) {
    if (field.isReadOnly()) continue;
    const name = field.getName();
    if (!(name in options.values)) continue;
    const raw = options.values[name];

    if (field instanceof PDFTextField && typeof raw === 'string') {
      field.setText(raw);
    } else if (field instanceof PDFCheckBox && typeof raw === 'boolean') {
      if (raw) field.check();
      else field.uncheck();
    } else if (field instanceof PDFDropdown && typeof raw === 'string') {
      if (raw === '') field.clear();
      else field.select(raw);
    } else if (field instanceof PDFRadioGroup && typeof raw === 'string') {
      if (raw === '') field.clear();
      else field.select(raw);
    } else if (field instanceof PDFOptionList && typeof raw === 'string') {
      if (raw === '') field.clear();
      else field.select(raw);
    }
  }

  if (options.flatten && fields.length > 0) {
    form.flatten();
  }

  const overlays = (options.overlays ?? []).filter((o) => toWinAnsiSafe(o.text).length > 0);
  if (overlays.length > 0) {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    for (const overlay of overlays) {
      const page = pages[overlay.pageNumber - 1];
      if (!page) continue;
      const { width, height } = page.getSize();
      const size = Math.max(8, Math.min(48, Number.isFinite(overlay.fontSize) ? overlay.fontSize : 12));
      const safe = toWinAnsiSafe(overlay.text);
      const x = Math.max(4, Math.min(width - 12, overlay.x * width));
      const y = Math.max(4, Math.min(height - size, height - overlay.y * height - size));
      page.drawText(safe, { x, y, size, font, color: rgb(0.05, 0.05, 0.05) });
    }
  }

  return doc.save({ useObjectStreams: true });
}
