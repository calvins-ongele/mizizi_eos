import { headers } from 'next/headers';
import { NextRequest } from 'next/server';
export function capitalizeFirstLetter(str:string) {
  if (!str) return str; 
  return str.charAt(0).toUpperCase() + str.slice(1);
}
interface FormatMoneyOptions {
  currency?: string; // e.g., 'USD', 'EUR', 'GBP'
  locale?: string;   // e.g., 'en-US', 'de-DE'
  displayCents?: boolean;
}

export function money(amount: number,
  options: FormatMoneyOptions = {}
): string {
  const {
    currency = "KES",
    locale = "en-US",
    displayCents = true
  } = options;

  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currency,
    minimumFractionDigits: displayCents ? 2 : 0,
    maximumFractionDigits: displayCents ? 2 : 0,
  });

  return formatter.format(amount);
}
function ean13CheckDigit(data: string) {
    if (data.length !== 12)
        throw new Error("EAN13 requires exactly 12 digits.");

    let sum = 0;

    for (let i = 0; i < 12; i++) {
        const digit = Number(data[i]);
        sum += i % 2 === 0 ? digit : digit * 3;
    }

    return ((10 - (sum % 10)) % 10).toString();
}
export function generateBarcode() {
    const body = "200" + Date.now().toString().slice(-9); // 12 digits

    return body + ean13CheckDigit(body);
}
export function extractNumber(str:string):number|null {
  const match = str.match(/\d+/);
  return match ? Number(match[0]) : null;
}

export async function serverName() {
  const headersList = await headers();
  const host = headersList.get('host') || '';
  //const serverName = host.split(':')[0];
  return host;
}

export function parseUserAgent(ua:string):UserAgentParsedData {
  let browser = 'Unknown Browser';
  if (/Edg\/([\d.]+)/i.test(ua)) browser = `Edge ${RegExp.$1.split('.')[0]}`;
  else if (/OPR\/([\d.]+)/i.test(ua)) browser = `Opera ${RegExp.$1.split('.')[0]}`;
  else if (/Chrome\/([\d.]+)/i.test(ua) && !/Chromium/i.test(ua))
    browser = `Chrome ${RegExp.$1.split('.')[0]}`;
  else if (/Firefox\/([\d.]+)/i.test(ua)) browser = `Firefox ${RegExp.$1.split('.')[0]}`;
  else if (/Version\/([\d.]+).*Safari/i.test(ua))
    browser = `Safari ${RegExp.$1.split('.')[0]}`;

  let os = 'Unknown OS';
  if (/Windows NT 10\.0/i.test(ua)) os = 'Windows 10/11';
  else if (/Windows NT/i.test(ua)) os = 'Windows';
  else if (/Android ([\d.]+)/i.test(ua)) os = `Android ${RegExp.$1}`;
  else if (/iPhone OS ([\d_]+)/i.test(ua)) os = `iOS ${RegExp.$1.replace(/_/g, '.')}`;
  else if (/iPad.*OS ([\d_]+)/i.test(ua)) os = `iPadOS ${RegExp.$1.replace(/_/g, '.')}`;
  else if (/Mac OS X ([\d_]+)/i.test(ua)) os = `macOS ${RegExp.$1.replace(/_/g, '.')}`;
  else if (/Linux/i.test(ua)) os = 'Linux';

  let deviceType: DevicePlatform = 'desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua)) deviceType = 'tablet';
  else if (/Mobi|Android|iPhone|iPod/i.test(ua)) deviceType = 'mobile';
  else if (os === 'Unknown OS' && browser === 'Unknown Browser') deviceType = 'unknown';
   

  return  {
    browser,
    os,
    deviceType,
    deviceName: `${browser} on ${os}`
  }

}

export function extractClientIp(req: NextRequest) { 
  const forwardedFor = req.headers.get("x-forwarded-for");
  const ip = forwardedFor ? forwardedFor.split(",")[0].trim() : req.headers.get("x-real-ip") || '127.0.0.1';
  return ip;
}

export function extractLocation(req:NextRequest, ip:string) {
  if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.') ) {
    return 'Local Network';
  }

  const city = req.headers.get('x-vercel-ip-city') || req.headers.get('cf-ipcity');
  const country = req.headers.get('x-vercel-ip-country') || req.headers.get('cf-ipcountry');
  if (city && country) return `${decodeURIComponent(city)}, ${country}`;
  if (country) return country;
  return 'Unknown location';

}