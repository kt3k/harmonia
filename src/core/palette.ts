export const ink = "#1b1714";
export const oxide = "#8d3b2f";
export const verdant = "#234237";
export const gilt = "#8d6b2f";
export const prussian = "#1e3a4c";
export const mist = "#b7ad9c";
export const paper = "#f7f3ea";

export function mixHex(from: string, to: string, t: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const u = Math.min(1, Math.max(0, t));
  const c = a.map((channel, i) => Math.round(channel + ((b[i] ?? channel) - channel) * u));
  return `#${c.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

function parseHex(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}
