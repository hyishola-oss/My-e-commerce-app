// Money maths is done in kobo (integers). 0.1 + 0.2 !== 0.3 in floating point,
// and we never want a cart total off by a kobo.
export const toMinor = (naira) => Math.round(Number(naira) * 100);
export const fromMinor = (minor) => minor / 100;
