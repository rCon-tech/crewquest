'use client';

import type { Look, Story } from '@crewquest/pack-schema';
import { useState } from 'react';
import { GUIDE_MAX, NAME_MAX, tidyName, type You } from '@/lib/story/play';
import { HAIR_COLOURS, lookFor, SKIN, TOPS } from '@/lib/story/you';
import { MessageBox } from '../MessageBox';
import { Drawn } from './Drawn';

const HAIR: { style: Look['hair']; label: string }[] = [
  { style: 'short', label: 'Short' },
  { style: 'swept', label: 'Swept' },
  { style: 'long', label: 'Long' },
  { style: 'bob', label: 'Bob' },
  { style: 'ponytail', label: 'Ponytail' },
  { style: 'bun', label: 'Bun' },
  { style: 'curly', label: 'Curly' },
  { style: 'quiff', label: 'Quiff' },
  { style: 'buzz', label: 'Buzzed' },
  { style: 'bald', label: 'None' },
];
type Step = 'name' | 'they' | 'look' | 'guide';
const STEPS: Step[] = ['name', 'they', 'look', 'guide'];
const ASKS: Record<Step, string> = {
  name: 'Shh. You’re asleep. Before you wake up: what do people call you?',
  they: 'And when you’re not in the room, what do they say?',
  look: 'What do you see in the mirror? Take your time. It’s a dream.',
  guide: 'Someone’s about to need your help. Who is it? A boss, a nan, a legend. Your call.',
};

/** Who you are, asked while you're still asleep. */
export function NewGame({ story, onStart }: { story: Story; onStart: (you: You) => void }) {
  const [step, setStep] = useState<Step>('name');
  const [you, setYou] = useState<You>({ name: '', they: 'they', look: lookFor('they'), guide: story.guide.name }); // prettier-ignore
  /** What you've chosen for yourself, which stays put if you go back and change the rest. */
  const [picked, setPicked] = useState<Partial<Look>>({});
  const wear = (look: Partial<Look>) => {
    setPicked({ ...picked, ...look });
    setYou({ ...you, look: { ...you.look, ...look } });
  };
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
      <div
        className={`gb-screen gb-dream relative flex items-end justify-center overflow-hidden ${step === 'look' ? 'aspect-[10/8]' : 'h-[min(52dvh,32rem)]'}`}
      >
        <Drawn
          look={you.look}
          crop={step === 'look' ? 'half' : 'full'}
          mood="warm"
          className={`gb-breathe w-auto ${step === 'look' ? 'h-[97%]' : 'mb-2 h-[94%]'}`}
        />
        {tidyName(you.name) && (
          <p className="gb-frame absolute top-2 left-2 px-2 text-lg">{tidyName(you.name)}</p>
        )}
      </div>
      <MessageBox key={step} text={ASKS[step]} />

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
      {step === 'look' && (
        <div className="gb-panel flex flex-col gap-2">
          <Swatches
            label="Skin"
            colours={SKIN}
            now={you.look.skin}
            onPick={(skin) => wear({ skin })}
          />
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Hair">
            {HAIR.map(({ style, label }) => (
              <button
                key={style}
                type="button"
                aria-pressed={you.look.hair === style}
                onClick={() => wear({ hair: style })}
                className={`gb-tag ${you.look.hair === style ? 'bg-gold' : ''}`}
              >
                {label}
              </button>
            ))}
          </div>
          <Swatches
            label="Hair colour"
            colours={HAIR_COLOURS}
            now={you.look.hairColour}
            onPick={(hairColour) => wear({ hairColour })}
          />{' '}
          {/* prettier-ignore */}
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Extras">
            <Extra label="Glasses" on={you.look.eyes === 'glasses'} onChange={(on) => wear({ eyes: on ? 'glasses' : 'open' })} /> {/* prettier-ignore */}
            <Extra label="Beard" on={you.look.faceHair === 'beard'} onChange={(on) => wear({ faceHair: on ? 'beard' : 'none' })} /> {/* prettier-ignore */}
            <Extra label="Cap" on={you.look.hat === 'cap'} onChange={(on) => wear({ hat: on ? 'cap' : 'none', hatColour: you.look.top })} /> {/* prettier-ignore */}
          </div>
          <Swatches
            label="Top"
            colours={TOPS}
            now={you.look.top}
            onPick={(top) => wear({ top, hatColour: top })}
          />{' '}
          {/* prettier-ignore */}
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

      <div className="mt-auto flex gap-3">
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

function Swatches({
  label,
  colours,
  now,
  onPick,
}: {
  label: string;
  colours: string[];
  now: string;
  onPick: (colour: string) => void;
}) {
  // prettier-ignore
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {colours.map((colour, i) => (
        <button
          key={colour}
          type="button"
          aria-label={`${label} ${i + 1}`}
          aria-pressed={now === colour}
          onClick={() => onPick(colour)}
          className={`size-9 rounded-lg border-3 border-ink ${now === colour ? 'gb-picked' : ''}`}
          style={{ background: colour }}
        />
      ))}
    </div>
  );
}

function Extra({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  // prettier-ignore
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={`gb-tag ${on ? 'bg-gold' : ''}`}
    >
      {label}
    </button>
  );
}
