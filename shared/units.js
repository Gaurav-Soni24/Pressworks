// Physical units used across the print engine. Designs are stored in millimetres,
// type sizes in points — the two conventions every print shop works in.
export const MM_PER_INCH = 25.4;
export const PT_PER_INCH = 72;
export const PT_TO_MM = MM_PER_INCH / PT_PER_INCH; // ≈ 0.3528
export const MM_TO_PT = PT_PER_INCH / MM_PER_INCH; // ≈ 2.8346

export const mmToPx = (mm, dpi) => (mm / MM_PER_INCH) * dpi;
export const mmToPt = (mm) => mm * MM_TO_PT;
export const ptToMm = (pt) => pt * PT_TO_MM;
