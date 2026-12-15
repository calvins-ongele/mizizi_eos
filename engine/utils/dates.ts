// engine/utils/dates.ts

import { extractNumber } from "./helpers";

export function nowUtc(): Date {
  return new Date(Date.now());
}

export function toIso(date: Date | number | string): string {
  return new Date(date).toISOString();
}

export function unix(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * 
 * @param date  new Date()
 * @param minutes - negative value substracts instead
 * @returns new Date()
 */
export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + (minutes * 60_000));
}

/**
 * 
 * @param date  new Date()
 * @param hours - can be negative to substract
 * @returns new Date()
 */
export function addHours(date: Date, hours: number): Date {
  return addMinutes(date, hours * 60);
}
/**
 * 
 * @param date new Date()
 * @param days  - negative values substract
 * @returns new Date()
 */
export function addDays(date: Date, days: number): Date {
  return addHours(date, days * 24);
}

export function isExpired(expiry: Date | number | string): boolean {
  return new Date(expiry).getTime() <= Date.now();
}

export function formatDateShort(date: Date): string {
  return date.toISOString().split("T")[0]; // YYYY-MM-DD
}
export function receiptDate(date: Date | string | number = new Date() ) {

    const d = new Date(date);

    const months = [
        "Jan","Feb","Mar","Apr","May","Jun",
        "Jul","Aug","Sep","Oct","Nov","Dec"
    ];

    const day = String(d.getDate()).padStart(2, "0");

    const month = months[d.getMonth()];

    const year = d.getFullYear();

    let hour = d.getHours();

    const minute = String(d.getMinutes()).padStart(2, "0");

    const ampm = hour >= 12 ? "PM" : "AM";

    hour = hour % 12;

    if (hour === 0)
        hour = 12;

    return `${day} ${month} ${year} ${hour}:${minute} ${ampm}`;
}

/**
 * 
 * @param filterPeriod 
 * @param customFrom 
 * @param customTo 
 * @returns object {startDate, endDate}
 */
export function filterDates(filterPeriod:string, customFrom?:string, customTo?:string) {
  const now = new Date();
  let startDate = new Date();
  let endDate = new Date();

  // 1. Calculate Date Range
  switch (filterPeriod) {
    case 'today':
      startDate.setHours(0, 0, 0, 0);
      endDate.setHours(23, 59, 59, 999);
      break;
    case 'yesterday':
      startDate.setDate(startDate.getDate() - 1);
      startDate.setHours(0, 0, 0, 0);
      endDate.setDate(endDate.getDate() - 1);
      endDate.setHours(23, 59, 59, 999);
      break;
    case '7days':
      startDate.setDate(now.getDate() - 7);
      break;
    case '30days':
      startDate.setDate(now.getDate() - 30);
      break;
    case '90days':
      startDate.setDate(now.getDate() - 90);
      break;
    case 'custom':
      if (!customFrom || !customTo) {
        throw new Error("Custom date filter requires both 'customFrom' and 'customTo'.");
      }
      startDate = new Date(customFrom);
      endDate = new Date(customTo);
      endDate.setHours(23, 59, 59, 999);
      break;
    default:
      //extract number from the string
      const days = extractNumber(filterPeriod); 
      if (!days) break;
      startDate.setDate(now.getDate() - days );
      break;
  }

  return {startDate, endDate};
}

export function formatYmdHis(date = new Date()):string {
  const pad = (n:any) => String(n).padStart(2, '0');
  const Y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const H = pad(date.getHours());
  const i = pad(date.getMinutes());
  const s = pad(date.getSeconds());
  return `${Y}${m}${d}${H}${i}${s}`;
}
export function formatSignedInDate(dateInput:Date|string):string {
  return new Date(dateInput).toLocaleDateString('en-US',  {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function formatRelativeTime(dateInput:Date|string):string {
  const date = new Date(dateInput);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 60) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  if (days < 60) return `${days} day${days === 1 ? '' : 's'} ago`;
 
  return formatSignedInDate(date);
 
}
export function formatUtcTimestamp(dateInput: Date | string): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput + "Z");
  return d.toISOString(); // Always canonical e.g. "2026-12-11T18:30:05.123Z"
}

export function toMysqlUtc(date: Date): string {
  return date.toISOString().replace("T", " ").replace("Z", "");
}