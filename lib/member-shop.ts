import { z } from 'zod';

export const SHOP_DAYS = [
  { key: 'monday', label: 'Monday' },
  { key: 'tuesday', label: 'Tuesday' },
  { key: 'wednesday', label: 'Wednesday' },
  { key: 'thursday', label: 'Thursday' },
  { key: 'friday', label: 'Friday' },
  { key: 'saturday', label: 'Saturday' },
  { key: 'sunday', label: 'Sunday' },
] as const;

export type ShopDay = typeof SHOP_DAYS[number]['key'];
export type ShopDayHours = { closed: boolean; open: string; close: string };
export type ShopHours = Record<ShopDay, ShopDayHours>;

const dayHoursSchema = z.object({
  closed: z.boolean(),
  open: z.string(),
  close: z.string(),
}).superRefine((hours, context) => {
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!hours.closed && (!timePattern.test(hours.open) || !timePattern.test(hours.close))) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['open'], message: 'Enter valid opening and closing times.' });
  } else if (!hours.closed && hours.open === hours.close) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['close'], message: 'Opening and closing times must be different.' });
  }
});

export const shopHoursSchema = z.object({
  monday: dayHoursSchema,
  tuesday: dayHoursSchema,
  wednesday: dayHoursSchema,
  thursday: dayHoursSchema,
  friday: dayHoursSchema,
  saturday: dayHoursSchema,
  sunday: dayHoursSchema,
});

export const DEFAULT_SHOP_HOURS: ShopHours = {
  monday: { closed: true, open: '', close: '' },
  tuesday: { closed: true, open: '', close: '' },
  wednesday: { closed: true, open: '', close: '' },
  thursday: { closed: true, open: '', close: '' },
  friday: { closed: true, open: '', close: '' },
  saturday: { closed: true, open: '', close: '' },
  sunday: { closed: true, open: '', close: '' },
};

export function parseShopHours(value: unknown): ShopHours {
  const parsedValue = typeof value === 'string' ? JSON.parse(value) as unknown : value;
  const result = shopHoursSchema.safeParse(parsedValue);
  if (!result.success) throw new Error('Stored shop opening hours are invalid.');
  return result.data;
}

export function isShopOpen(hours: ShopHours, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Colombo',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const today = parts.find((part) => part.type === 'weekday')?.value.toLowerCase() as ShopDay | undefined;
  const hour = Number(parts.find((part) => part.type === 'hour')?.value);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value);
  const todayIndex = SHOP_DAYS.findIndex((day) => day.key === today);
  if (todayIndex < 0 || !Number.isFinite(hour) || !Number.isFinite(minute)) return false;

  const currentMinutes = hour * 60 + minute;
  const todayHours = hours[SHOP_DAYS[todayIndex].key];
  if (!todayHours.closed) {
    const opensAt = toMinutes(todayHours.open);
    const closesAt = toMinutes(todayHours.close);
    if (opensAt < closesAt && currentMinutes >= opensAt && currentMinutes < closesAt) return true;
    if (opensAt > closesAt && currentMinutes >= opensAt) return true;
  }

  const previousIndex = (todayIndex + SHOP_DAYS.length - 1) % SHOP_DAYS.length;
  const previousHours = hours[SHOP_DAYS[previousIndex].key];
  if (!previousHours.closed && toMinutes(previousHours.open) > toMinutes(previousHours.close)) {
    return currentMinutes < toMinutes(previousHours.close);
  }
  return false;
}

function toMinutes(value: string) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}
