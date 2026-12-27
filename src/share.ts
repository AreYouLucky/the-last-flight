import { GAME_TITLE } from './config.ts';

export interface Death {
  picture: HTMLCanvasElement;
  /** What it says under the picture. */
  cause: string;
  joke: string;
  /** What he achieved, such as "1,200 points". */
  score: string;
  /** Where to try it: the game, or a race against this flight. */
  link?: string;
}

const [WIDE, HIGH] = [1080, 1350];
const CREAM = '#fff4dc';
const BARK = '#2b1c12';
const BRASS = '#f0b53c';

/** Splits a text over two lines of about the same length, if it doesn't fit on one. */
function lines(c: CanvasRenderingContext2D, text: string, most: number): string[] {
  if (c.measureText(text).width <= most) return [text];
  const words = text.split(' ');
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const longest = (split: string[]) => Math.max(...split.map((line) => c.measureText(line).width));
  return splits.reduce((a, b) => (longest(b) < longest(a) ? b : a), [text]);
}

/** A picture to post: the snapshot, the joke, the points and a challenge. */
export function draw({ picture, cause, joke, score }: Death): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WIDE;
  canvas.height = HIGH;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#d98a3a';
  c.fillRect(0, 0, WIDE, HIGH);
  c.fillStyle = '#e39a48';
  for (let i = 0; i < 14; i++) {
    const [from, to] = [i / 14, (i + 0.5) / 14].map((part) => part * Math.PI * 2);
    c.beginPath();
    c.moveTo(WIDE / 2, 560);
    for (const angle of [from, to]) c.lineTo(WIDE / 2 + Math.cos(angle) * 1500, 560 + Math.sin(angle) * 1500);
    c.fill();
  }

  c.textAlign = 'center';
  c.save();
  c.translate(WIDE / 2, 510);
  c.rotate(-0.035);
  c.shadowColor = 'rgb(20 10 4 / 0.55)';
  c.shadowBlur = 50;
  c.shadowOffsetY = 20;
  c.fillStyle = '#fffaf0';
  c.beginPath();
  c.roundRect(-450, -440, 900, 880, 12);
  c.fill();
  c.shadowColor = 'transparent';
  c.drawImage(picture, -420, -410, 840, 630);
  c.fillStyle = '#a3331f';
  c.font = "700 46px 'Alegreya Sans'";
  c.fillText(cause, 0, 280, 840);
  c.fillStyle = BARK;
  c.font = "54px 'Caprasimo'";
  const said = lines(c, joke, 820);
  said.forEach((line, i) => c.fillText(line, 0, said.length === 1 ? 368 : 342 + i * 58, 840));
  c.restore();

  /** Cream or brass letters with a dark edge, to be read on any background. */
  const loud = (text: string, y: number, size: number, color: string) => {
    c.font = `${size}px 'Caprasimo'`;
    c.lineJoin = 'round';
    c.lineWidth = size * 0.2;
    c.strokeStyle = BARK;
    c.strokeText(text, WIDE / 2, y, WIDE - 80);
    c.fillStyle = color;
    c.fillText(text, WIDE / 2, y, WIDE - 80);
  };
  loud(score, 1092, 104, BRASS);
  loud('Can you beat me?', 1194, 72, CREAM);
  c.fillStyle = BARK;
  c.fillRect(0, 1250, WIDE, 100);
  c.fillStyle = CREAM;
  c.font = "700 44px 'Alegreya Sans'";
  c.fillText(`${GAME_TITLE} · ${location.host}`, WIDE / 2, 1314, WIDE - 80);
  return canvas;
}

/** Opens the phone's own share menu, or saves the picture where there is none. Finishes with what to say about it. */
export async function share(death: Death): Promise<string> {
  const blob = await new Promise<Blob | null>((done) => draw(death).toBlob(done, 'image/jpeg', 0.9));
  if (!blob) return 'No picture';
  const file = new File([blob], 'the-last-flight.jpg', { type: 'image/jpeg' });
  const text = `${death.score}. ${death.cause}. Can you beat me? ${death.link ?? `${location.origin}/`}`;
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return 'Share';
    } catch (error) {
      // They closed the menu. Anything else: save the picture instead.
      if (error instanceof DOMException && error.name === 'AbortError') return 'Share';
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  // The words to post with it.
  await navigator.clipboard?.writeText(text).catch(() => {});
  return 'Picture saved';
}
