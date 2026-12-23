# Content policy (draft)

**Status: draft for review by Rich and a UK solicitor.** Every moderation check tests against this
policy, so it must be agreed before moderation code is written. Based on section 8 of the design
doc.

## Who can be in a game

- The organiser must be 18 or over.
- Everyone pictured or named must be 18 or over and happy to be in the game. The organiser declares
  this for them before adding anyone. Friends don't approve anything in the app (Rich, 23 Dec 2026).
- A friend who changes their mind asks the organiser, who removes them; their photos are then deleted.
- No real public figures, celebrities or brands, in uploads or in generated games.

## Never allowed (hard block, no appeal)

- Nudity or sexual content of any kind.
- Anyone who appears to be under 18.
- Known child sexual abuse material. This is also preserved and reported to the IWF (UK) or NCMEC,
  and the account is suspended.
- Graphic violence or gore.
- Hate symbols, or content that targets anyone for a protected characteristic.

## Not allowed (rejected with a reason; the organiser can fix and resubmit)

- Real public figures or brands.
- People who aren't in the game, such as a stranger clearly in the shot.
- Photos showing weapons, drug use or self-harm.
- Harassment of a specific person, including a friend in the game.
- Personal data such as addresses, phone numbers, company names or health details. What people do at
  work, and first names of people there such as managers, can be used in the story.

## Allowed with care

- Drinking and nights out. The game is 16+ in tone.
- No drug references.
- Roast-style humour. Roast mode can go far (Rich, 30 Nov 2026), but even a roast never touches
  protected characteristics, is never sexual, and never crosses a friend's off-limits list. The
  organiser picks a tone: gentle, cheeky or roast.
- Each friend's off-limits list is always respected, in every tone.

## Word files and WhatsApp chats

- The file stays on the organiser's device. Phone numbers, emails, postcodes and links are taken out
  before its words are sent to Claude. Street addresses and names inside messages can't be spotted
  this way, so Claude is told to leave them out.
- From a chat, only messages from people the organiser picks are sent. The organiser confirms that each
  of them is 18 or over and happy with it.
- We never save the words. Anthropic can keep what Claude reads for up to 30 days.
- Claude is told to leave out health, relationships, money, beliefs and anything said in confidence. The
  organiser checks and can change every answer before it's used.

## Photos

- Exactly one clear face per photo.
- Claude checks each photo. It counts faces and judges whether anyone could be under 18, and we never
  use face recognition: we never identify anyone, or compare faces with each other or with any
  database.
- Everyone's character is one of their own photos with the background removed. Claude says which photo is
  clearest and where the head is, and the cutting out happens on our own server. Nobody is redrawn or
  altered beyond evening out the light.
- Anyone with a live game's link can see those cut-outs. They're deleted when the game is taken offline or
  deleted.
- "Brands" means adverts, publicity shots and screen images. A logo on someone's clothes is fine.
- A photo that is refused is deleted at once, and only the reason is kept.
- A sexual photo that might show someone under 18 is locked, not deleted: nobody can open it, its game
  is frozen, and the reviewer is told to report it.

## Generated and edited text

Every generated line and every organiser edit is checked against this policy and the friend's
off-limits list. A failing line is regenerated, and dropped after 3 tries. A failing edit is
rejected with a reason. Lines Claude is unsure about count as failing, so generated text never waits
for a person. The title, group name and friends' names are checked at the same time, and the
organiser is asked to change one that can't be used.

## Review

- Games that pass every automatic check publish without a human. The organiser is told: "Your
  game is usually ready in about 15 minutes. If anything needs a human check, it can take up to 3
  days, and we'll email you when it's ready."
- Only content Claude's checks flag as borderline goes to human review. Rich reviews it: each
  flag sends him an email linking to the admin review queue, where he approves or rejects it.
  Target: decided within 3 days.
- Hard blocks never wait for review: they are rejected at once, and known child abuse imagery is
  reported straight away.
- A live game that is reported is hidden within 24 hours, then reviewed.
