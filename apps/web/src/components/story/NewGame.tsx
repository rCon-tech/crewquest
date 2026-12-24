'use client';

import type { Story } from '@crewquest/pack-schema';
import { useState } from 'react';
import type { Design } from '@/lib/art/design';
import { GUIDE_MAX, NAME_MAX, tidyName, type You } from '@/lib/story/play';
import { lookFor } from '@/lib/story/you';
import { MessageBox } from '../MessageBox';
import { Designer } from './Designer';
import { Drawn } from './Drawn';

type Step = 'name' | 'they' | 'look' | 'guide';
const STEPS: Step[] = ['name', 'they', 'look', 'guide'];
const ASKS: Record<Exclude<Step, 'look'>, string> = {
  name: 'Shh. You’re asleep. Before you wake up: what do people call you?',
  they: 'And when you’re not in the room, what do they say?',
  guide: 'Someone’s about to need your help. Who is it? A boss, a nan, a legend. Your call.',
};

/** Who you are, asked while you're still asleep. */
export function NewGame({ story, onStart }: { story: Story; onStart: (you: You) => void }) {
  const [step, setStep] = useState<Step>('name');
  const [you, setYou] = useState<You>({ name: '', they: 'they', look: lookFor('they'), guide: story.guide.name }); // prettier-ignore
  /** What you've chosen for yourself, which stays put if you go back and change the rest. */
  const [picked, setPicked] = useState<Partial<Design>>({});
  const at = STEPS.indexOf(step);
  const ready =
    tidyName(you.name) !== '' && (step !== 'guide' || tidyName(you.guide, GUIDE_MAX) !== '');
  const next = () => {
    if (!ready) return;
    if (at + 1 < STEPS.length) setStep(STEPS[at + 1]);
    else onStart({ ...you, name: tidyName(you.name), guide: tidyName(you.guide, GUIDE_MAX) });
  };
  return (
    <form
      className="flex flex-1 flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        next();
      }}
    >
      {step === 'look' ? (
        <Designer
          look={you.look}
          name={tidyName(you.name)}
          onChange={(look, changed) => {
            setPicked({ ...picked, ...changed });
            setYou({ ...you, look });
          }}
        />
      ) : (
        <>
          <div className="gb-screen gb-dream relative flex h-[min(52dvh,32rem)] items-end justify-center overflow-hidden">
            <Drawn look={you.look} crop="full" className="gb-breathe mb-2 h-[94%] w-auto" />
            {tidyName(you.name) && (
              <p className="gb-frame absolute top-2 left-2 px-2 text-lg">{tidyName(you.name)}</p>
            )}
          </div>
          <MessageBox key={step} text={ASKS[step]} />
        </>
      )}

      {step === 'name' && (
        <input
          autoFocus
          aria-label="Your name"
          placeholder="Your name"
          maxLength={NAME_MAX}
          autoComplete="given-name"
          value={you.name}
          onChange={(e) => setYou({ ...you, name: e.target.value })}
          className="gb-input text-xl"
        />
      )}
      {step === 'they' && (
        <div className="grid grid-cols-3 gap-2">
          {(['she', 'he', 'they'] as const).map((they) => (
            <button
              key={they}
              type="button"
              aria-pressed={you.they === they}
              onClick={() => setYou({ ...you, they, look: lookFor(they, picked) })}
              className={`gb-button ${you.they === they ? 'gb-amber' : ''}`}
            >
              {{ she: 'She', he: 'He', they: 'They' }[they]}
            </button>
          ))}
        </div>
      )}
      {step === 'guide' && (
        <label className="flex flex-col gap-1">
          <span className="text-lilac">{story.guide.role}</span>
          <input
            aria-label="Who sends you off"
            maxLength={GUIDE_MAX}
            value={you.guide}
            onChange={(e) => setYou({ ...you, guide: e.target.value })}
            className="gb-input text-xl"
          />
        </label>
      )}

      <div
        className={`mt-auto flex gap-3 ${step === 'look' ? 'sticky bottom-0 z-10 -mx-2 bg-[#382c80] px-2 pt-2' : ''}`}
      >
        {at > 0 && (
          <button type="button" onClick={() => setStep(STEPS[at - 1])} className="gb-button">
            Back
          </button>
        )}
        <button type="submit" disabled={!ready} className="gb-button gb-red flex-1 text-2xl">
          {step === 'guide' ? 'Wake up' : 'Next'}
        </button>
      </div>
    </form>
  );
}
