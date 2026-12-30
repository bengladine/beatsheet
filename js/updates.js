// Drumsheet: "What's new". Add a new entry at the TOP with a higher id when you ship something
// users should know about, and keep the older entries below it. Each entry is shown once:
// a returning visitor gets every entry newer than the last one they saw, by date.
export const UPDATES = [
  {
    id: 10,
    date: '23 Dec 2026',
    items: [
      '<b>1/32 notes and triplets together:</b> every beat can have its own grid now, e.g. triplets, 16ths, sextuplets and 32nds in one bar.',
      '<b>Keeps playing in the background:</b> on a computer the groove plays on when you switch to another tab. Phones and tablets still pause.',
    ],
  },
  {
    id: 9,
    date: '17 Dec 2026',
    items: [
      '<b>Only the toms and cymbals you use:</b> in the Instruments menu, pick Tom 1 to Tom 4, the crash or the ride one by one, or tick Toms or Cymbals for all of them.',
      '<b>On phones too:</b> the phone editor has the Instruments menu, with Kick L and HH foot.',
    ],
  },
  {
    id: 8,
    date: '16 Dec 2026',
    items: [
      '<b>Left kick:</b> a second bass drum row for the left foot (written on mi, under the kick on fa).',
      '<b>Hi-hat foot has its own row:</b> a kick and a hi-hat foot on the same beat no longer share one cell.',
      '<b>One Instruments button per bar:</b> tick Toms, Cymbals, Stickings, Kick L or HH foot for that bar, or tick "Same rows in every bar" (untick it to give each bar its own rows back).',
    ],
  },
  {
    id: 7,
    date: '30 Nov 2026',
    items: [
      '<b>Suggestions:</b> got an idea for Drumsheet? Tap <b>Suggestions</b> on the right side of the screen to post it, or vote for the ideas you want most. The most-wanted ones are built first, and you can see what is planned and what is done.',
    ],
  },
  {
    id: 6,
    date: '30 Nov 2026',
    items: [
      '<b>Hi-hat patterns:</b> tap the <b>Hi-hat</b> row label and fill a bar with quarters, 8ths, 16ths, triplets, off-beats, accents on the beat or open hi-hats.',
      '<b>Ctrl can wipe too:</b> hold Ctrl and move over the cells. Start on a note and it wipes, start on an empty cell and it adds.',
      '<b>Sheet on the right</b> or left, on top or in its own window: choose under <b>Sheet music</b> in the brush menu (top bar). It stays that way next time. The own window now has Play, Loop and clickable bars.',
    ],
  },
  {
    id: 5,
    date: '26 Nov 2026',
    items: [
      '<b>Snare taps are normal strokes now</b> (they used to be accented). Prefer accents or ghost notes? Tap the <b>Snare</b> row label and choose under <b>Tap adds</b>: Normal, Accent or Ghost. Your choice is remembered in this browser.',
    ],
  },
  {
    id: 4,
    date: '25 Nov 2026',
    items: [
      '<b>Move bars by dragging:</b> grab a bar by its ≡ handle in the editor, or drag it in the sheet music (on a phone: hold it a moment first), and drop it in front of or behind another bar.',
      '<b>Loop button</b> on the sheet: tap it, then tap a bar or drag the orange handles to choose which bars repeat.',
      'The play cursor now keeps moving over rests too.',
    ],
  },
  {
    id: 3,
    date: '24 Nov 2026',
    items: [
      '<b>Accounts (optional):</b> sign in with Google or email under ★ My grooves, and your grooves are saved online on all your devices.',
      '<b>★ My grooves:</b> save, name and reopen your grooves (Ctrl+S). Without an account they are only stored in this browser, and clearing your browser data (cookies, history) deletes them. Sign in to keep them safe.',
    ],
  },
  {
    id: 2,
    date: '20 Nov 2026',
    items: [
      '<b>Tap tempo:</b> the TAP button next to the BPM, or press T.',
      '<b>Crash 2</b> in the cymbals row (right-click a crash cell).',
      'Cymbals in the sheet now follow standard drum notation (ride on the top line, ride bell as a diamond).',
      'Longer grooves: links now keep up to 64 bars.',
      'Fixed: the grid per beat is kept after undo, reload and sharing.',
    ],
  },
];
