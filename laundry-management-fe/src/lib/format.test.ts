import { afterEach, describe, expect, it } from 'vitest';
import { setStoredLocale } from '@/i18n/locale';
import {
  addDays,
  addMinutes,
  dateInputToIso,
  formatDateCompact,
  formatDateShort,
  formatDecimal,
  formatIDR,
  formatJt,
  formatLongDuration,
  formatMonthYear,
  formatNumber,
  formatQty,
  formatSignedIDR,
  formatTime,
  formatTimeWib,
  formatWeekdayLong,
  initialsOf,
  isoToDateInput,
  percent,
  pluralize,
  toJakartaIso,
} from '@/lib/format';

const REF = '2026-12-16T10:14:00+07:00';

afterEach(() => {
  setStoredLocale('en');
});

describe('currency and number formatting', () => {
  it('formats rupiah amounts with Indonesian thousands separators', () => {
    expect(formatIDR(64500)).toBe('Rp 64.500');
    expect(formatIDR(0)).toBe('Rp 0');
    expect(formatSignedIDR(3225)).toBe('+Rp 3.225');
    expect(formatSignedIDR(-12000)).toBe('−Rp 12.000');
  });

  it('formats millions ("jt") with one decimal by default', () => {
    expect(formatJt(78.6)).toBe('Rp 78,6 jt');
    expect(formatJt(37.6)).toBe('Rp 37,6 jt');
    expect(formatJt(26.6, 2)).toBe('Rp 26,60 jt');
  });

  it('formats counts and decimals in Indonesian locale', () => {
    expect(formatNumber(2048)).toBe('2.048');
    expect(formatDecimal(33.8)).toBe('33,8');
    expect(formatDecimal(42.9)).toBe('42,9');
    expect(percent(75, 0)).toBe('75%');
  });

  it('formats quantities and durations', () => {
    setStoredLocale('en');
    expect(formatQty(4.6, 'kg')).toBe('4,6 kg');
    expect(formatQty(2.5, 'kg')).toBe('2,5 kg');
    expect(formatQty(2, 'pcs')).toBe('2 pcs');
    expect(formatLongDuration(134)).toBe('2h 14m');
    expect(formatLongDuration(-5)).toBe('0h 0m');
  });

  it('uses localized duration units in Indonesian', () => {
    setStoredLocale('id');
    expect(formatLongDuration(134)).toBe('2j 14m');
  });
});

describe('date and time formatting (Asia/Jakarta)', () => {
  it('formats times and dates in English', () => {
    setStoredLocale('en');
    expect(formatTime(REF)).toBe('10:14');
    expect(formatTimeWib(REF)).toBe('10:14 WIB');
    expect(formatDateShort(REF)).toBe('16 Dec 2026');
    expect(formatDateCompact(REF)).toBe('16 Dec · 10:14');
    expect(formatWeekdayLong(REF)).toBe('Wednesday, 16 December 2026');
    expect(formatMonthYear(REF)).toBe('December 2026');
  });

  it('formats times and dates in Indonesian for the default locale', () => {
    setStoredLocale('id');
    expect(formatTime(REF)).toBe('10.14');
    expect(formatTimeWib(REF)).toBe('10.14 WIB');
    expect(formatDateShort(REF)).toBe('16 Des 2026');
    expect(formatDateCompact(REF)).toBe('16 Des · 10.14');
    expect(formatWeekdayLong(REF)).toBe('Rabu, 16 Desember 2026');
    expect(formatMonthYear(REF)).toBe('Desember 2026');
  });

  it('serialises dates in Jakarta time with a +07:00 offset', () => {
    expect(toJakartaIso(new Date('2026-12-16T03:14:00Z'))).toBe('2026-12-16T10:14:00+07:00');
  });

  it('adds days and minutes without drifting from +07:00', () => {
    expect(addDays(REF, 2)).toBe('2026-12-18T10:14:00+07:00');
    expect(addMinutes(REF, 360)).toBe('2026-12-16T16:14:00+07:00');
  });

  it('converts between date inputs and ISO timestamps', () => {
    expect(isoToDateInput(REF)).toBe('2026-12-16');
    expect(isoToDateInput('2026-12-16T20:00:00+07:00')).toBe('2026-12-16');
    expect(dateInputToIso('2026-12-28')).toBe('2026-12-28T09:00:00+07:00');
    expect(dateInputToIso('2026-12-28', '14:00')).toBe('2026-12-28T14:00:00+07:00');
  });
});

describe('text helpers', () => {
  it('builds initials from one or two names', () => {
    expect(initialsOf('Dewi Anggraini')).toBe('DA');
    expect(initialsOf('Siti Aminah')).toBe('SA');
    expect(initialsOf('Siti')).toBe('SI');
    expect(initialsOf('  ')).toBe('?');
  });

  it('pluralises counts', () => {
    expect(pluralize(1, 'branch')).toBe('1 branch');
    expect(pluralize(8, 'branch', 'branches')).toBe('8 branches');
    expect(pluralize(0, 'order')).toBe('0 orders');
  });
});
