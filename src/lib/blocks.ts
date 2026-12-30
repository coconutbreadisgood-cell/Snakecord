/** The catalog for build mode, plus saving and sharing of a layout. */
import { createValue, load, save } from './store';
import { safeUrl } from './profiles';
import { isMediaUrl } from './gif';

export interface BlockDef {
  id: string;
  name: string;
  category: 'Widgets' | 'Notes' | 'Text' | 'Shapes' | 'Effects' | 'Stickers';
  kind: string; // which renderer draws it
  w: number; // default size in grid cells
  h: number;
  arg?: string;
  anim?: string;
}

export interface Placed {
  uid: string;
  block: string;
  x: number;
  y: number;
  w: number;
  h: number;
  scope: string; // 'all', 'login' or a channel key
  text?: string;
  color?: string;
  opacity?: number;
  data?: any;
}

export const GRID = 20;
export const blocks: BlockDef[] = [];

const add = (category: BlockDef['category'], kind: string, name: string, w: number, h: number, extra?: Partial<BlockDef>) =>
  blocks.push({ id: `${category}-${name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, category, kind, w, h, ...extra });

[
  ['clock24', 'Clock', 8, 4], ['clock12', 'AM/PM clock', 9, 4], ['seconds', 'Clock with seconds', 10, 4], ['date', 'Date', 10, 3],
  ['weekday', 'Day of the week', 8, 3], ['greeting', 'Greeting', 10, 3], ['countdown', 'Countdown', 10, 5], ['stopwatch', 'Stopwatch', 9, 6],
  ['timer', 'Focus timer', 9, 6], ['session', 'Time online', 8, 4], ['counter', 'Counter', 8, 5], ['calculator', 'Calculator', 10, 6],
  ['d6', 'Dice', 6, 6], ['d20', '20-sided die', 6, 6], ['coin', 'Coin flip', 7, 6], ['eightball', 'Magic 8 ball', 10, 6],
  ['rps', 'Rock paper scissors', 10, 6], ['random', 'Random 1-100', 7, 6], ['quote', 'Random quote', 13, 6], ['link', 'Link button', 9, 3],
  ['image', 'Picture or GIF', 10, 9], ['where', 'Where am I', 10, 3]
].forEach(([kind, name, w, h]) => add('Widgets', kind as string, name as string, w as number, h as number));

[['Yellow note', '#ffe066'], ['Pink note', '#ff9ec4'], ['Blue note', '#8ecbff'], ['Green note', '#a6e88a'], ['Purple note', '#c7a8ff'], ['Orange note', '#ffb46b']].forEach(
  ([name, color]) => add('Notes', 'note', name, 10, 8, { arg: color })
);
add('Notes', 'checklist', 'Checklist', 11, 10);
add('Notes', 'checklist', 'Shopping list', 11, 10);
add('Notes', 'checklist', 'Games to play', 11, 10);

['Plain', 'Neon', 'Rainbow', 'Glitch', 'Wave', 'Shadow', 'Outline', 'Scrolling', 'Typewriter', 'Sign'].forEach(name =>
  add('Text', 'banner', `${name} text`, 14, 3, { arg: name.toLowerCase() })
);

[
  'Square', 'Rounded box', 'Circle', 'Pill', 'Triangle', 'Diamond', 'Hexagon', 'Octagon', 'Star', 'Heart', 'Arrow', 'Speech bubble',
  'Line', 'Upright line', 'Picture frame', 'Gradient panel', 'Glass panel', 'Color cycling panel'
].forEach(name => {
  const arg = name.toLowerCase().replace(/ /g, '-');
  add('Shapes', 'shape', name, arg === 'upright-line' ? 1 : 8, arg === 'line' || arg === 'pill' ? (arg === 'line' ? 1 : 3) : 8, { arg });
});

[
  ['Snow', '❄️'], ['Rain', '💧'], ['Hearts', '💖'], ['Stars', '✨'], ['Snakes', '🐍'], ['Bubbles', '🫧'], ['Embers', '🔥'],
  ['Confetti', '🎉'], ['Leaves', '🍃'], ['Music notes', '🎵'], ['Petals', '🌸'], ['Coins', '🪙'], ['Ghosts', '👻'], ['Lightning', '⚡'], ['Planets', '🪐']
].forEach(([name, icon]) => add('Effects', 'particles', `${name} effect`, 14, 14, { arg: icon }));

const moves = ['bounce', 'pulse', 'wiggle', 'float', 'spin'];
[
  ['Snake', '🐍'], ['Dragon', '🐉'], ['Lizard', '🦎'], ['Turtle', '🐢'], ['Frog', '🐸'], ['Cat', '🐱'], ['Dog', '🐶'], ['Fox', '🦊'],
  ['Panda', '🐼'], ['Unicorn', '🦄'], ['Octopus', '🐙'], ['Butterfly', '🦋'], ['Bee', '🐝'], ['Penguin', '🐧'], ['Owl', '🦉'], ['Shark', '🦈'],
  ['Skull', '💀'], ['Alien', '👽'], ['Robot', '🤖'], ['Ghost', '👻'], ['Fire', '🔥'], ['Sparkles', '✨'], ['Rainbow', '🌈'], ['Moon', '🌙'],
  ['Sun', '☀️'], ['Planet', '🪐'], ['Rocket', '🚀'], ['UFO', '🛸'], ['Crown', '👑'], ['Gem', '💎'], ['Trophy', '🏆'], ['Game pad', '🎮'],
  ['Headphones', '🎧'], ['Guitar', '🎸'], ['Microphone', '🎤'], ['Pizza', '🍕'], ['Burger', '🍔'], ['Taco', '🌮'], ['Donut', '🍩'], ['Coffee', '☕'],
  ['Boba', '🧋'], ['Cake', '🎂'], ['Balloon', '🎈'], ['Gift', '🎁'], ['Heart eyes', '😍'], ['Cool face', '😎'], ['Party face', '🥳'], ['Mind blown', '🤯'],
  ['Eyes', '👀'], ['Thumbs up', '👍'], ['Clover', '🍀'], ['Cactus', '🌵'], ['Mushroom', '🍄'], ['Lightning bolt', '⚡']
].forEach(([name, icon], i) => add('Stickers', 'sticker', name, 5, 5, { arg: icon, anim: moves[i % moves.length] }));

export const findBlock = (id: string) => blocks.find(b => b.id === id);

/** Decorations let clicks pass through to the app behind them. */
export const isDecoration = (def: BlockDef) => ['banner', 'shape', 'particles', 'sticker'].indexOf(def.kind) >= 0;

const num = (v: any, min: number, max: number, fallback: number) =>
  typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : fallback;
const str = (v: any, max: number) => (typeof v === 'string' ? v.slice(0, max) : undefined);

/** Layouts can come from a friend's share code, so every field is checked. */
export const cleanLayout = (input: any): Placed[] => {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 200).reduce((out: Placed[], p: any, i: number) => {
    const def = p && findBlock(p.block);
    if (!def) return out;
    const data: any = {};
    const d = p.data || {};
    if (typeof d.count === 'number' && isFinite(d.count)) data.count = d.count;
    if (str(d.target, 30)) data.target = str(d.target, 30);
    if (typeof d.url === 'string' && d.url.length < 500) data.url = def.kind === 'image' ? (isMediaUrl(d.url) ? d.url : '') : safeUrl(d.url);
    if (Array.isArray(d.items))
      data.items = d.items.slice(0, 50).map((it: any) => ({ text: str(it && it.text, 100) || '', done: !!(it && it.done) }));
    out.push({
      uid: `${Date.now().toString(36)}-${i}-${Math.floor(Math.random() * 1e6).toString(36)}`,
      block: def.id,
      x: num(p.x, 0, 300, 0),
      y: num(p.y, 0, 300, 0),
      w: num(p.w, 1, 100, def.w),
      h: num(p.h, 1, 100, def.h),
      scope: str(p.scope, 80) || 'all',
      text: str(p.text, 500),
      color: typeof p.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(p.color) ? p.color : undefined,
      opacity: num(p.opacity, 20, 100, 100),
      data
    });
    return out;
  }, []);
};

export const layout = createValue<{ items: Placed[] }>({ items: cleanLayout(load('snakecord-layout', [])) });

export const setItems = (items: Placed[]) => {
  layout.set({ items });
  save('snakecord-layout', items);
};

export const exportCode = () => btoa(unescape(encodeURIComponent(JSON.stringify(layout.get().items))));

export const importCode = (code: string): Placed[] => {
  try {
    return cleanLayout(JSON.parse(decodeURIComponent(escape(atob(code.trim())))));
  } catch (e) {
    return [];
  }
};
