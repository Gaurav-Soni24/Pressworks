import PDFDocument from 'pdfkit';
import { PT_TO_MM } from '@pressworks/shared';

/**
 * The print engine uses the PDF standard-14 fonts so text is metric-identical
 * in the browser (Helvetica/Arial, Times, Courier), the PNG proof and the PDF.
 * Adding brand fonts later means registering TTF files here and in the client.
 */
export const PDF_FONTS = {
  sans: { normal: 'Helvetica', bold: 'Helvetica-Bold' },
  serif: { normal: 'Times-Roman', bold: 'Times-Bold' },
  mono: { normal: 'Courier', bold: 'Courier-Bold' },
};

export const pdfFontFor = (el) => (PDF_FONTS[el.fontFamily] ?? PDF_FONTS.sans)[el.fontWeight === 'bold' ? 'bold' : 'normal'];

// One off-screen document is enough to read AFM font metrics.
const metricsDoc = new PDFDocument({ autoFirstPage: false });

/** Server-side measure for the shared fitting algorithm: width in mm at a point size. */
export function measureText(text, sizePt, element = {}) {
  // widthOfString reads the document's current size, not an option, so set it explicitly.
  metricsDoc.font(pdfFontFor(element)).fontSize(sizePt);
  return metricsDoc.widthOfString(String(text)) * PT_TO_MM;
}
