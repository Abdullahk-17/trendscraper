export const SWATCH: Record<string, string> = {
  black: "#1a1a1a", white: "#f4f4f2", ecru: "#efe7d6", cream: "#f3ecdc", beige: "#d9c7a7", sand: "#d2bf9a",
  camel: "#b68b5a", brown: "#6b4430", chocolate: "#4a2c20", burgundy: "#6b1f2a", red: "#a8231f", pink: "#e3a6b4",
  navy: "#1f2a44", blue: "#4f6fa8", light: "#a9c4dd", grey: "#9a9a9a", gray: "#9a9a9a", olive: "#5b5e3a",
  green: "#3f6b4a", khaki: "#8a7f5a", leopard: "#b88a4e", denim: "#5a77a0", yellow: "#e2c25a", orange: "#d4793a",
  stone: "#bdb3a1", taupe: "#8b7d6b", mink: "#8a7468", tan: "#c19a6b", charcoal: "#3b3b3b", ivory: "#f1ead9",
};
export function swatchFor(name: string | null | undefined) {
  const k = (name ?? "").toLowerCase();
  return Object.entries(SWATCH).find(([key]) => k.includes(key))?.[1] ?? "#8792a6";
}
