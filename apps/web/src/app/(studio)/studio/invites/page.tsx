import { db, listInviteLinks, monthSpend } from '@crewquest/db';
import { Form } from '@/components/studio/Form';
import { Opener } from '@/components/studio/Opener';
import { ShareLink } from '@/components/studio/ShareLink';
import { Field } from '@/components/studio/fields';
import { createInviteAction, switchInviteAction } from '@/lib/invite-actions';
import { siteUrl } from '@/lib/invitations';
import { monthLimitUsd, RUN_LIMIT_USD, STORY_LIMIT_USD } from '@/lib/make/cost';
import { dollars } from '@/lib/make/progress';
import { requireReviewer } from '@/lib/organiser';
import { INVITE_LABEL_MAX, INVITE_PEOPLE_MAX } from '@/lib/studio-input';

/** Links that let people in without adding their emails one by one. */
export default async function InvitesPage() {
  await requireReviewer();
  const links = await listInviteLinks(db());
  const site = await siteUrl();
  return (
    <div className="flex flex-col gap-6 py-6">
      <h1 className="text-3xl">Invite people</h1>
      <section className="gb-panel flex flex-col gap-3">
        <h2 className="text-xl">New link</h2>
        <p>
          Anyone with the link can sign up until its places are gone. They each get one game and one
          story, made on your Claude key.
        </p>
        <p className="text-slate">
          A game can cost up to {dollars(RUN_LIMIT_USD)} and a story up to{' '}
          {dollars(STORY_LIMIT_USD)}. {dollars(await monthSpend(db()))} of this month’s{' '}
          {dollars(monthLimitUsd())} is used, and nothing can be made past that.
        </p>
        <Form action={createInviteAction} submit="Make a link" savedText="It’s below" resetOnSave>
          <Field label="Who’s it for?" help="Only you see this.">
            <input
              name="label"
              required
              maxLength={INVITE_LABEL_MAX}
              placeholder="Five-a-side lot"
              className="gb-input"
            />
          </Field>
          <Field label="How many people can use it?">
            <input
              name="maxPeople"
              type="number"
              inputMode="numeric"
              required
              min={1}
              max={INVITE_PEOPLE_MAX}
              defaultValue={3}
              className="gb-input"
            />
          </Field>
        </Form>
      </section>

      {links.map((link) => {
        const on = !link.switchedOffAt;
        return (
          <section key={link.id} className="gb-panel flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 text-xl break-words">{link.label}</h2>
              <span className={`gb-tag shrink-0 ${on ? 'bg-leaf' : ''}`}>{on ? 'On' : 'Off'}</span>
            </div>
            <p>
              {link.taken} of {link.maxPeople} {link.maxPeople === 1 ? 'place' : 'places'} taken
            </p>
            {on && link.taken < link.maxPeople && <ShareLink url={`${site}/join/${link.id}`} />}
            {link.guests.length > 0 && (
              <details>
                <Opener>Who’s used it</Opener>
                <ul className="mt-3 flex flex-col gap-1">
                  {link.guests.map((g) => (
                    <li key={g.email} className="break-words">
                      {g.email}{' '}
                      <span className="text-slate">
                        {g.joined ? 'Joined' : 'Not signed up yet'}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            <form action={switchInviteAction.bind(null, link.id, !on)}>
              <button type="submit" className={`gb-button ${on ? 'gb-red' : ''}`}>
                {on ? 'Switch it off' : 'Switch it back on'}
              </button>
            </form>
            {on && (
              <p className="text-slate">
                Switching it off stops anyone new. People who’ve joined keep their game.
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}
