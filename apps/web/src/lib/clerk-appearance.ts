import { COLOURS } from './palette';

const { ink, slate, paper, mist, indigo, gold, ember } = COLOURS;

const button = {
  border: `2px solid ${ink}`,
  borderRadius: '8px',
  background: mist,
  boxShadow: 'inset 0 -5px 0 rgb(40 40 72 / 0.2), 0 3px 0 rgb(40 40 72 / 0.45)',
  color: ink,
  '&:hover': { background: gold, color: ink },
  '&:focus-visible': { outline: `3px solid ${ember}`, outlineOffset: '2px' },
};

const input = {
  border: `2px solid ${ink}`,
  borderRadius: '8px',
  boxShadow: `inset 0 3px 0 ${mist}`,
  '&:hover': { borderColor: ink },
  '&:focus, &:focus-within': {
    borderColor: indigo,
    outline: `3px solid ${gold}`,
    boxShadow: 'none',
  },
};

/** Clerk draws its own sign-in form and account menu, so they get the handheld look from here. */
export const clerkAppearance = {
  // Clerk's plainest base, so its own borders and shadows don't win over these.
  theme: 'simple' as const,
  variables: {
    colorPrimary: indigo,
    colorPrimaryForeground: paper,
    colorBackground: paper,
    colorForeground: ink,
    colorMuted: mist,
    colorMutedForeground: slate,
    colorInput: '#ffffff',
    colorInputForeground: ink,
    colorNeutral: ink,
    colorDanger: ember,
    colorBorder: ink,
    colorRing: ember,
    fontFamily: 'var(--font-display)',
    fontFamilyButtons: 'var(--font-display)',
    fontSize: '1.1875rem',
    borderRadius: '8px',
  },
  elements: {
    headerTitle: { fontSize: '1.75rem', fontWeight: 700 },
    socialButtonsBlockButton: button,
    socialButtonsIconButton: button,
    formButtonPrimary: { ...button, background: indigo, color: paper },
    formFieldInput: input,
    otpCodeFieldInput: input,
    footerActionLink: { color: indigo, textDecoration: 'underline' },
    dividerLine: { background: slate },
    userButtonPopoverCard: { border: `2px solid ${ink}`, boxShadow: `0 4px 0 ${ink}` },
    userButtonPopoverActionButton: { color: ink },
    avatarBox: { border: `2px solid ${ink}` },
  },
};

/** The sign-in and sign-up forms fill the drawn console's screen. */
export const onScreen = {
  elements: {
    rootBox: { width: '100%', maxWidth: '25rem' },
    cardBox: {
      width: '100%',
      maxWidth: '100%',
      border: `2px solid ${ink}`,
      borderRadius: '10px',
      boxShadow: `inset 0 0 0 4px ${indigo}, 0 4px 0 rgb(40 40 72 / 0.35)`,
    },
    card: { boxShadow: 'none', border: 'none', padding: '1.25rem', gap: '1rem' },
  },
};
