import { z } from 'zod';
import { nameProblems, textProblems } from './names';

/** The kinds of text every part of a pack is made of. */

export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lower-case words joined by hyphens')
  .max(40);

const checked = (min: number, max: number, problems: (value: string) => string[]) =>
  z
    .string()
    .trim()
    .min(min)
    .max(max)
    .superRefine((value, ctx) => {
      for (const message of problems(value)) ctx.addIssue({ code: 'custom', message });
    });

export const name = (max: number) => checked(2, max, nameProblems);
export const text = (min: number, max: number) => checked(min, max, textProblems);
