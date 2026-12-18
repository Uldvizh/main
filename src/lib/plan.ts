// Подборка хранится прямо в ссылке (?plan=...), поэтому база данных не нужна.

export interface PlanState {
  picked: string[];
  categories: string[];
  priceFrom: string;
  priceTo: string;
  dates: string[];
}

export const emptyPlan: PlanState = { picked: [], categories: [], priceFrom: '', priceTo: '', dates: [] };

const MAX_ITEMS = 60;
const MAX_ITEM_LENGTH = 64;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PRICE_PATTERN = /^\d{1,7}(\.\d{1,2})?$/;

const toBase64Url = (text: string) => {
  let binary = '';
  new TextEncoder().encode(text).forEach(byte => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (value: string) => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(binary, char => char.charCodeAt(0)));
};

const cleanList = (value: unknown, pattern?: RegExp): string[] => {
  if (!Array.isArray(value)) return [];
  const result: string[] = [];
  for (const item of value) {
    if (result.length >= MAX_ITEMS) break;
    const text = typeof item === 'string' || typeof item === 'number' ? String(item).trim() : '';
    if (!text || text.length > MAX_ITEM_LENGTH || (pattern && !pattern.test(text))) continue;
    if (!result.includes(text)) result.push(text);
  }
  return result;
};

const cleanPrice = (value: unknown) => {
  const text = typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';
  return PRICE_PATTERN.test(text) ? text : '';
};

export const encodePlan = (plan: PlanState): string => {
  const data: Record<string, unknown> = {};
  if (plan.picked.length) data.p = plan.picked;
  if (plan.categories.length) data.c = plan.categories;
  if (plan.priceFrom) data.f = plan.priceFrom;
  if (plan.priceTo) data.t = plan.priceTo;
  if (plan.dates.length) data.d = plan.dates;
  return Object.keys(data).length ? toBase64Url(JSON.stringify(data)) : '';
};

// Содержимое ссылки приходит от кого угодно, поэтому всё проверяется и ограничивается по размеру
export const decodePlan = (raw: string | null): PlanState => {
  if (!raw || raw.length > 4000) return emptyPlan;
  try {
    const data: unknown = JSON.parse(fromBase64Url(raw));
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return emptyPlan;
    const record = data as Record<string, unknown>;
    return {
      picked: cleanList(record.p),
      categories: cleanList(record.c),
      priceFrom: cleanPrice(record.f),
      priceTo: cleanPrice(record.t),
      dates: cleanList(record.d, DATE_PATTERN),
    };
  } catch {
    return emptyPlan;
  }
};

export const buildPlanUrl = (plan: PlanState): string => {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('plan', encodePlan(plan));
  return url.toString();
};
