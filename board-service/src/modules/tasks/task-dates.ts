import { BadRequestException } from '@nestjs/common';

const DAY = 86_400_000;
const VIETNAM_OFFSET = 7 * 3_600_000;

export function taskDay(value: string, field: string, end = false): Date {
  const utc = new Date(`${value}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(utc.getTime()) ||
    utc.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(`${field} must be a valid YYYY-MM-DD date`);
  }
  return new Date(utc.getTime() - VIETNAM_OFFSET + (end ? DAY - 1 : 0));
}

export function calendarDay(value: Date): string;
export function calendarDay(value?: Date | null): string | null;
export function calendarDay(value?: Date | null): string | null {
  return value
    ? new Date(value.getTime() + VIETNAM_OFFSET).toISOString().slice(0, 10)
    : null;
}

export function assertDateOrder(
  start: Date,
  due: Date | null | undefined,
): void {
  if (!due || calendarDay(start) > calendarDay(due)) {
    throw new BadRequestException(
      'The due date must be on or after the start date',
    );
  }
}
