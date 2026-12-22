import { SHADES } from './palette';

const [lcd, moss, fern, ink] = SHADES;
const DISPLAY = 'var(--font-display)';

const button = {
  border: `4px solid ${ink}`,
  borderRadius: 0,
  background: lcd,
  boxShadow: `inset -4px -4px 0 ${moss}`,
  color: ink,
  '&:hover': { background: moss, boxShadow: `inset -4px -4px 0 ${lcd}` },
  '&:focus-visible': { outline: `4px solid ${fern}`, outlineOffset: '2px' },
};

const input = {
  border: `4px solid ${ink}`,
  borderRadius: 0,
  boxShadow: 'none',
  '&:hover': { borderColor: ink },
  '&:focus, &:focus-within': { borderColor: ink, outline: `4px solid ${fern}`, boxShadow: 'none' },
};

/** Clerk draws its own sign-in form and account menu, so they get the handheld look from here. */
export const clerkAppearance = {
  // Clerk's plainest base, so its own borders and shadows don't win over these.
  theme: 'simple' as const,
  variables: {
    colorPrimary: fern,
    colorPrimaryForeground: lcd,
    colorBackground: lcd,
    colorForeground: ink,
    colorMuted: lcd,
    colorMutedForeground: fern,
    colorInput: lcd,
    colorInputForeground: ink,
    colorNeutral: ink,
    colorDanger: ink,
    colorSuccess: fern,
    colorBorder: ink,
    colorRing: fern,
    fontFamily: 'var(--font-body)',
    fontFamilyButtons: 'var(--font-body)',
    fontSize: '1.125rem',
    borderRadius: '0',
  },
  elements: {
    headerTitle: { fontFamily: DISPLAY, fontSize: '0.875rem', lineHeight: 1.6 },
    socialButtonsBlockButton: button,
    socialButtonsIconButton: button,
    formButtonPrimary: {
      ...button,
      background: fern,
      boxShadow: `inset -4px -4px 0 ${ink}`,
      color: lcd,
      fontFamily: DISPLAY,
      fontSize: '0.75rem',
      padding: '0.75rem 1rem',
      '&:hover': { background: ink, boxShadow: `inset -4px -4px 0 ${fern}` },
    },
    formFieldInput: input,
    otpCodeFieldInput: input,
    footerActionLink: { color: ink, textDecoration: 'underline' },
    dividerLine: { background: ink, height: '2px' },
    userButtonPopoverCard: { border: `4px solid ${ink}`, borderRadius: 0, boxShadow: 'none' },
    userButtonPopoverActionButton: { color: ink },
    modalContent: { borderRadius: 0 },
    avatarBox: { border: `2px solid ${ink}`, borderRadius: 0 },
  },
};

/** The sign-in and sign-up forms sit on the drawn console's screen, so their own card goes. */
export const onScreen = {
  elements: {
    rootBox: { width: '100%' },
    cardBox: { width: '100%', maxWidth: '100%', border: 'none', boxShadow: 'none' },
    card: { background: 'transparent', border: 'none', boxShadow: 'none', padding: '0.5rem' },
    footer: { background: 'transparent' },
  },
};
