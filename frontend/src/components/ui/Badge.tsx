import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { STATUS, type StatusKind } from './statuts';

const TONES = {
  slate: 'bg-gray-200 text-gray-600 dark:bg-slate-700 dark:text-slate-200',
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  amber: 'bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300',
  green: 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300',
  red: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
  violet: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
} as const;
export type Tone = keyof typeof TONES;

export function Badge({ tone = 'slate', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', TONES[tone], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ kind, value }: { kind: StatusKind; value: string | boolean }) {
  const [label, tone] = STATUS[kind][String(value)] ?? [String(value), 'slate'];
  return <Badge tone={tone}>{label}</Badge>;
}
