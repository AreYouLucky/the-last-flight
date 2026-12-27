/** The pages that hide in the dream nest: what he wrote and drew when he was a chick. */
export const PAGES = [
  { title: 'Me', text: 'This is me. I am the small one. The sky did not fit on the page, so I will draw it tomorrow.' },
  { title: 'The birds', text: 'They flew over the farm again. I waved. One of them waved back, or it had an itch.' },
  { title: 'My first try', text: 'I jumped from the fence. I flew for one whole second! Then the ground did a very mean thing.' },
  { title: 'What they said', text: 'Chickens do not fly, said the rooster. He has said that every morning, at five, very loudly.' },
  { title: 'The plan', text: 'If feathers are not enough, I will use canvas, and brass, and the good umbrella. Do not tell Mama about the umbrella.' },
  { title: 'For later', text: 'Dear big me. If you are reading this in the air, then it worked. Say hello to the birds.' },
] as const;

/** Coins for the last page. */
export const PAGES_REWARD = 500;

/** Which pages he has, out of anything that was saved. */
export const readPages = (saved: unknown): number => (Number.isInteger(saved) && (saved as number) > 0 ? Math.min(PAGES.length, saved as number) : 0);
