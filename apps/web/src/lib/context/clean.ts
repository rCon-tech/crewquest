const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;
const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/gi;
/** Phone numbers, and bank, card and booking numbers: seven or more digits, however they're spaced. */
const LONG_NUMBER = /\+?\(?\d(?:[ \u00a0().-]{0,3}\d){6,}/g;
/** UK postcodes and Irish Eircodes. */
const POSTCODE =
  /\b(?:[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}|(?:[AC-FHKNPRTV-Y]\d{2}|D6W) ?[AC-FHKNPRTV-Y\d]{4})\b/g;

/** Takes out contact details that a program can spot. This runs on the organiser's own device. */
export const cleanText = (text: string) =>
  text
    .replace(LINK, '')
    .replace(EMAIL, '')
    .replace(LONG_NUMBER, '')
    .replace(POSTCODE, '')
    .replace(/[ \t]{2,}/g, ' ');
