import { describe, expect, it } from 'vitest';
import {
  cleanText,
  cleanLine,
  safeUuid,
  safeIsoDate,
  sanitizeTaskPatch,
  sanitizeProjectPatch,
  LIMITS,
} from './security';

describe('cleanText invisible characters', () => {
  const invisible: [string, string][] = [
    ['ZERO WIDTH SPACE', '​'],
    ['ZERO WIDTH NON-JOINER', '‌'],
    ['ZERO WIDTH JOINER', '‍'],
    ['WORD JOINER', '⁠'],
    ['BOM / ZERO WIDTH NO-BREAK SPACE', '﻿'],
    ['SOFT HYPHEN', '­'],
    ['MONGOLIAN VOWEL SEPARATOR', '᠎'],
    ['LEFT-TO-RIGHT MARK', '‎'],
    ['RIGHT-TO-LEFT OVERRIDE', '‮'],
    ['LEFT-TO-RIGHT ISOLATE', '⁦'],
    ['NULL', '\u0000'],
  ];

  it.each(invisible)('strips %s', (_name, ch) => {
    expect(cleanText(`a${ch}b`, 10)).toBe('ab');
  });

  it('keeps tab, newline and normal text', () => {
    expect(cleanText('a\tb\nc', 10)).toBe('a\tb\nc');
  });

  it('collapses whitespace in single-line text', () => {
    expect(cleanLine('  a \n b​  ', 20)).toBe('a b');
  });
});

describe('safeUuid / safeIsoDate', () => {
  it('accepts a UUID and rejects junk', () => {
    expect(safeUuid('3f2b8c1e-9d4a-4e6b-8a1c-0123456789ab')).toBe('3f2b8c1e-9d4a-4e6b-8a1c-0123456789ab');
    expect(safeUuid('not-a-uuid')).toBeNull();
    expect(safeUuid(5)).toBeNull();
  });

  it('accepts strict ISO dates and rejects the rest', () => {
    expect(safeIsoDate('2026-12-02')).toBe('2026-12-02');
    expect(safeIsoDate('2026-12-02T10:30:00.000Z')).toBe('2026-12-02T10:30:00.000Z');
    expect(safeIsoDate('2026-02-31')).toBeNull();
    expect(safeIsoDate('1969-12-31')).toBeNull();
    expect(safeIsoDate('2101-01-01')).toBeNull();
    expect(safeIsoDate('tomorrow')).toBeNull();
    expect(safeIsoDate('12/02/2026')).toBeNull();
  });
});

describe('sanitizeTaskPatch', () => {
  it('drops unknown keys', () => {
    const out = sanitizeTaskPatch({ title: 'x', user_id: 'evil', id: 'evil', subtasks: [] } as never);
    expect(Object.keys(out)).toEqual(['title']);
  });

  it('validates relation ids and dates', () => {
    const out = sanitizeTaskPatch({
      parent_id: 'nope',
      project_id: '3f2b8c1e-9d4a-4e6b-8a1c-0123456789ab',
      due_date: 'garbage',
      completed_at: '2026-01-01T00:00:00Z',
    });
    expect(out.parent_id).toBeNull();
    expect(out.project_id).toBe('3f2b8c1e-9d4a-4e6b-8a1c-0123456789ab');
    expect(out.due_date).toBeNull();
    expect(out.completed_at).toBe('2026-01-01T00:00:00Z');
  });

  it('matches the database scope enum and maps the legacy value', () => {
    expect(sanitizeTaskPatch({ scope: 'projects' }).scope).toBe('freelance');
    expect(sanitizeTaskPatch({ scope: 'agenda' }).scope).toBe('agenda');
    expect(sanitizeTaskPatch({ scope: 'other' as never }).scope).toBe('agenda');
  });
});

describe('sanitizeProjectPatch', () => {
  it('validates client_id and deadline', () => {
    const out = sanitizeProjectPatch({ client_id: 'bad', deadline: 'bad' });
    expect(out.client_id).toBeUndefined();
    expect(out.deadline).toBeUndefined();
  });
});

describe('password limits', () => {
  it('requires 12 characters for new passwords but 1 for sign-in', () => {
    expect(LIMITS.PASSWORD_MIN).toBe(12);
    expect(LIMITS.PASSWORD_MIN_SIGNIN).toBe(1);
  });
});
