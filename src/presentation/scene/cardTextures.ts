import { CanvasTexture, SRGBColorSpace } from 'three';
import { Card, Rank, Suit } from '../../core/domain/card/Card';

const WIDTH = 384;
const HEIGHT = 540;
const RED = '#c4122f';
const BLACK = '#15161f';
/** 絵札の絵の地の色。違う色にすると、絵の四角い縁が見える */
const PAPER = '#fbf7ec';

/** 単位の正方形（-1〜1）に収まるスートの形 */
const SUIT_PATHS: Record<Exclude<Suit, Suit.JOKER>, string> = {
  [Suit.HEART]: 'M0 .92C-.25 .6 -.95 .2 -.95 -.32C-.95 -.68 -.7 -.88 -.46 -.88C-.22 -.88 -.06 -.72 0 -.5C.06 -.72 .22 -.88 .46 -.88C.7 -.88 .95 -.68 .95 -.32C.95 .2 .25 .6 0 .92Z',
  [Suit.DIAMOND]: 'M0 -1C.2 -.62 .48 -.28 .76 0C.48 .28 .2 .62 0 1C-.2 .62 -.48 .28 -.76 0C-.48 -.28 -.2 -.62 0 -1Z',
  [Suit.SPADE]: 'M0 -1C.22 -.62 .92 -.2 .92 .28C.92 .6 .68 .76 .46 .76C.28 .76 .14 .66 .07 .52C.1 .74 .18 .9 .34 1L-.34 1C-.18 .9 -.1 .74 -.07 .52C-.14 .66 -.28 .76 -.46 .76C-.68 .76 -.92 .6 -.92 .28C-.92 -.2 -.22 -.62 0 -1Z',
  [Suit.CLUB]: 'M0 -1C.27 -1 .47 -.8 .47 -.54C.47 -.4 .41 -.28 .32 -.2C.38 -.23 .45 -.24 .5 -.24C.77 -.24 .96 -.04 .96 .22C.96 .48 .77 .68 .5 .68C.3 .68 .14 .58 .07 .44C.1 .7 .18 .88 .34 1L-.34 1C-.18 .88 -.1 .7 -.07 .44C-.14 .58 -.3 .68 -.5 .68C-.77 .68 -.96 .48 -.96 .22C-.96 -.04 -.77 -.24 -.5 -.24C-.45 -.24 -.38 -.23 -.32 -.2C-.41 -.28 -.47 -.4 -.47 -.54C-.47 -.8 -.27 -1 0 -1Z',
};

/** 数札の印の位置。x は列（-1〜1）、y は行（-1〜1） */
const PIPS: Partial<Record<Rank, readonly (readonly [number, number])[]>> = {
  '2': [[0, -1], [0, 1]],
  '3': [[0, -1], [0, 0], [0, 1]],
  '4': [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  '5': [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  '6': [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  '7': [[-1, -1], [1, -1], [0, -.5], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  '8': [[-1, -1], [1, -1], [0, -.5], [-1, 0], [1, 0], [0, .5], [-1, 1], [1, 1]],
  '9': [[-1, -1], [1, -1], [-1, -.33], [1, -.33], [0, 0], [-1, .33], [1, .33], [-1, 1], [1, 1]],
  '10': [[-1, -1], [1, -1], [0, -.66], [-1, -.33], [1, -.33], [-1, .33], [1, .33], [0, .66], [-1, 1], [1, 1]],
};

/** カードに描く絵 */
export interface CardArt {
  /** 絵札の上半分。正方形で、下端が札の中央に来る */
  courts: Record<'red' | 'black', Partial<Record<Rank, HTMLImageElement>>>;
  jokers: Record<string, HTMLImageElement>;
  back: HTMLImageElement;
}

function createCanvas(): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  return canvas.getContext('2d')!;
}

function toTexture({ canvas }: CanvasRenderingContext2D): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function drawSuit(ctx: CanvasRenderingContext2D, suit: Exclude<Suit, Suit.JOKER>, x: number, y: number, size: number, flipped = false): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, flipped ? -size : size);
  ctx.fill(new Path2D(SUIT_PATHS[suit]));
  ctx.restore();
}

/** 上下のどちらから見ても同じになるように、そのままと半回転させたものを描く */
function drawBothEnds(ctx: CanvasRenderingContext2D, drawEnd: () => void): void {
  drawEnd();
  ctx.save();
  ctx.translate(WIDTH, HEIGHT);
  ctx.rotate(Math.PI);
  drawEnd();
  ctx.restore();
}

export function drawCardFace(card: Card, art: CardArt): CanvasTexture {
  const ctx = createCanvas();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  if (card.suit === Suit.JOKER) drawJoker(ctx, card.id === 'JOKER-1' ? RED : BLACK, art.jokers[card.id]);
  else drawSuitCard(ctx, card.suit, card.rank, art.courts);
  return toTexture(ctx);
}

function drawSuitCard(ctx: CanvasRenderingContext2D, suit: Exclude<Suit, Suit.JOKER>, rank: Rank, courts: CardArt['courts']): void {
  const isRed = suit === Suit.HEART || suit === Suit.DIAMOND;
  const color = isRed ? RED : BLACK;
  const court = courts[isRed ? 'red' : 'black'][rank];
  if (court) drawCourt(ctx, court);

  ctx.fillStyle = color;
  drawBothEnds(ctx, () => {
    ctx.font = `700 ${rank === '10' ? 84 : 100}px "Playfair Display", Georgia, serif`;
    // 絵札の絵と重なっても読めるように、文字のまわりに紙の色を残す
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = 16;
    ctx.lineJoin = 'round';
    ctx.strokeText(rank, 54, 98, 84);
    ctx.fillText(rank, 54, 98, 84);
    drawSuit(ctx, suit, 54, 146, 28);
  });

  if (rank === 'A') {
    drawSuit(ctx, suit, WIDTH / 2, HEIGHT / 2, 104);
  }
  for (const [x, y] of PIPS[rank] ?? []) {
    drawSuit(ctx, suit, WIDTH / 2 + x * 60, HEIGHT / 2 + y * 176, 34, y > 0);
  }
}

function drawCourt(ctx: CanvasRenderingContext2D, court: HTMLImageElement): void {
  const size = 256;
  drawBothEnds(ctx, () => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, WIDTH, HEIGHT / 2);
    ctx.clip();
    // 絵の下端の縁が札の中央に線として残らないように、少しはみ出させて切り落とす
    ctx.drawImage(court, (WIDTH - size) / 2, HEIGHT / 2 - size + 4, size, size);
    ctx.restore();
  });
}

function drawJoker(ctx: CanvasRenderingContext2D, color: string, image: HTMLImageElement): void {
  ctx.drawImage(image, 0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = color;
  drawBothEnds(ctx, () => {
    ctx.font = '900 38px "Playfair Display", Georgia, serif';
    'JOKER'.split('').forEach((letter, i) => ctx.fillText(letter, 38, 56 + i * 36));
  });
}

export function drawCardBack({ back }: CardArt): CanvasTexture {
  const ctx = createCanvas();
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // 重なっても1枚ずつ見分けられるように、まわりに紙の余白を残す
  const margin = 13;
  ctx.beginPath();
  ctx.roundRect(margin, margin, WIDTH - margin * 2, HEIGHT - margin * 2, 18);
  ctx.clip();
  ctx.drawImage(back, margin, margin, WIDTH - margin * 2, HEIGHT - margin * 2);
  return toTexture(ctx);
}

/** 54枚分を描く前に呼ぶ。読み込めなければ代わりの書体で描く */
export async function loadCardFonts(): Promise<void> {
  await Promise.allSettled([
    document.fonts.load('700 100px "Playfair Display"', 'AJQK0123456789'),
    document.fonts.load('900 42px "Playfair Display"', 'JOKER'),
  ]);
}
