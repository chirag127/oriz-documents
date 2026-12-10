// Pure NPCI UPI payment link and QR SVG builder using uqr (MIT, zero dependencies).
import { renderSVG } from 'uqr';

const UPI_VPA_RE = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,64}$/;

export interface UpiPaymentInput {
  readonly upiId: string;
  readonly payeeName: string;
  readonly amount: number;
  readonly invoiceNumber?: string;
}

export function isValidUpiId(upiId: string): boolean {
  return UPI_VPA_RE.test(upiId.trim());
}

/** Builds a standard NPCI `upi://pay` deep link for INR invoice payment. */
export function buildUpiUri(input: UpiPaymentInput): string | null {
  const pa = input.upiId.trim();
  if (!isValidUpiId(pa)) return null;
  const pn = (input.payeeName.trim() || 'Merchant').slice(0, 60);
  const params = new URLSearchParams();
  params.set('pa', pa);
  params.set('pn', pn);
  params.set('cu', 'INR');
  if (Number.isFinite(input.amount) && input.amount > 0) {
    params.set('am', input.amount.toFixed(2));
  }
  if (input.invoiceNumber?.trim()) {
    params.set('tn', `Invoice ${input.invoiceNumber.trim()}`.slice(0, 60));
  }
  return `upi://pay?${params.toString()}`;
}

/** Renders an inline SVG QR code string for a valid UPI payment input, or null when UPI ID is invalid. */
export function renderUpiQrSvg(input: UpiPaymentInput): { uri: string; svg: string } | null {
  const uri = buildUpiUri(input);
  if (!uri) return null;
  const svg = renderSVG(uri, {
    ecc: 'M',
    border: 2,
    whiteColor: '#ffffff',
    blackColor: '#111111',
  });
  return { uri, svg };
}
