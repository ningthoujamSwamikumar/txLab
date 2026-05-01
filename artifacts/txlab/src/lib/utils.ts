import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatAddress(address: string, length = 4) {
  if (!address) return "";
  return `${address.slice(0, length)}...${address.slice(-length)}`;
}

export function formatNumber(num: number | null | undefined) {
  if (num === null || num === undefined) return "—";
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatLamports(lamports: number | null | undefined) {
  if (lamports === null || lamports === undefined) return "—";
  return `${(lamports / 1e9).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 9 })} SOL`;
}
