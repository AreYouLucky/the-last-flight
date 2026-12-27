import { AGAIN, GIFTS, PRIZE, WEEK } from './flight/visits.ts';
import { wareIn } from './flight/looks.ts';
import { make } from './workshop-screen.ts';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** What a gift was: coins, or the costume. */
export const nameOfGift = (day: number, prize: boolean) => (
  day < WEEK ? `${GIFTS[day - 1]} coins` : prize ? wareIn(PRIZE.part, PRIZE.id).name : `${AGAIN} coins`
);

/** The button on the title screen. It is only there while a gift waits. */
export function offerGift(day: number | null): void {
  find('#to-gift').hidden = day === null;
  find('#gift-day').textContent = `Day ${day} gift`;
}

/** The week of gifts, with the one he just took. `prize` is true if the seventh is the costume, and `won` if that was today. */
export function showWeek(day: number, prize: boolean, won: boolean, picture: string): void {
  find('#gift-title').textContent = won ? `${nameOfGift(WEEK, true)} feathers!` : `+${nameOfGift(day, prize)}`;
  find('#gift-days').replaceChildren(...Array.from({ length: WEEK }, (_, i) => {
    const number = i + 1;
    const item = make('li');
    item.dataset.state = number < day ? 'had' : number === day ? 'today' : 'coming';
    const last = number === WEEK && prize;
    const what = make('b', last ? 'prize' : 'price', last ? '' : String(GIFTS[i] ?? AGAIN));
    if (last) {
      what.role = 'img';
      what.ariaLabel = nameOfGift(WEEK, true);
      what.style.backgroundImage = `url(${picture})`;
    }
    item.append(make('span', '', `Day ${number}`), what);
    return item;
  }));
  const left = WEEK - day;
  const goal = prize ? `the ${nameOfGift(WEEK, true)} feathers` : `${AGAIN} coins`;
  find('#gift-note').textContent = won ? 'Seven days in a row! You can’t buy these.'
    : left === 0 ? 'Seven days in a row! A new week starts tomorrow.'
      : `Come back ${left === 1 ? 'tomorrow' : `${left} more days in a row`} for ${goal}.`;
  find('#gift-wear').hidden = !won;
}
