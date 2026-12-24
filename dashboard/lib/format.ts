const fr = (decimales: number) =>
  new Intl.NumberFormat("fr-FR", { maximumFractionDigits: decimales });

export const entier = (n: number) => fr(0).format(n);
export const mad = (n: number) => `${entier(n)} MAD`;
export const score = (n: number) => n.toFixed(2).replace(".", ",");
export const pourcent = (partie: number, total: number) =>
  total ? `${fr(1).format((partie / total) * 100)} %` : "—";

// 2026-12-24 -> 24/12
export const jourCourt = (jour: string) => jour.slice(5).split("-").reverse().join("/");
