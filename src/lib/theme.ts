import { createValue, load, save } from './store';

export interface Theme {
  preset: string;
  rail: string;
  side: string;
  main: string;
  input: string;
  accent: string;
  text: string;
  background2: string; // second colour of the chat gradient; equal to main for a flat colour
  font: string;
  radius: number;
  compact: boolean;
  animations: 'off' | 'normal' | 'extra';
}

// name: rail, side, main, input, accent, text, gradient end
const rows = [
  ['Classic', '#202225 #2f3136 #36393e #484b52 #5865f2 #ffffff #36393e'],
  ['Snake', '#0b1f10 #12301a #173b22 #21502f #7ed957 #eaffea #0f2a18'],
  ['Midnight', '#000000 #0a0a0f #101018 #1c1c28 #7c6cff #e8e8ff #101018'],
  ['Light', '#e3e5e8 #f2f3f5 #ffffff #ebedef #5865f2 #1f2124 #ffffff'],
  ['Sunset', '#2b0f2e #4a1942 #6b2752 #8a3a62 #ff8c42 #fff1e6 #a0483f'],
  ['Ocean', '#041c32 #04293a #064663 #0b5c80 #3ad6c9 #e8fbff #0a2a4a'],
  ['Cherry', '#2a0a12 #3d0f1c #55152a #6f1f39 #ff5d8f #ffeef4 #3a0c1a'],
  ['Forest', '#111a14 #1b2a20 #24392b #2f4a38 #c9a227 #f1f6ec #1a2b1f'],
  ['Cotton Candy', '#ffd6e8 #ffe9f3 #f4f0ff #ffffff #ff5fa2 #3a2440 #e0f4ff'],
  ['Citrus', '#ffe8a3 #fff3c9 #fffbe8 #ffffff #ff8a00 #33240a #ffeed2'],
  ['Mint', '#cdeee0 #def7ec #f0fdf7 #ffffff #0f9d6e #0f2e22 #e2f7f2'],
  ['Lavender', '#d9d0f5 #e8e2fb #f6f3ff #ffffff #7a55e6 #231a44 #efe6ff'],
  ['Neon', '#05010f #0d0221 #150434 #24094f #ff2bd6 #c9fffb #02202b'],
  ['Matrix', '#000000 #020d02 #041604 #082608 #00ff66 #b6ffc8 #000000'],
  ['Blood Moon', '#0d0000 #1c0303 #2a0707 #3d0d0d #ff3b30 #ffe9e6 #120000'],
  ['Galaxy', '#0b0826 #151045 #1f1760 #2e237f #b28dff #f0eaff #3b1a5e'],
  ['Coffee', '#1f1510 #2c1f17 #3a2a1f #4b372a #d9a066 #f7ecdf #2b1d15'],
  ['Ice', '#cfe4f5 #e2f0fb #f3f9ff #ffffff #1e7fd0 #12304a #dbeeff'],
  ['Lava', '#1a0500 #2e0b02 #471304 #63200a #ff6a00 #fff0e0 #7a1f00'],
  ['Slate', '#1e2430 #2a3242 #343e52 #45516a #69a7ff #edf2fb #343e52'],
  ['Retro', '#2d1b4e #43286b #5a3a8a #7350a8 #ffd23f #fff6d5 #1f6f8b'],
  ['Mono', '#111111 #1b1b1b #262626 #363636 #e5e5e5 #f5f5f5 #262626'],
  ['Gold', '#14110a #221d10 #302916 #443a1f #ffcc33 #fff8e1 #221d10'],
  ['Rainbow Night', '#12002b #002b36 #1a0933 #2a1850 #00e5ff #ffffff #33001f']
];

export const presets: { [name: string]: Partial<Theme> } = {};
rows.forEach(([preset, colors]) => {
  const [rail, side, main, input, accent, text, background2] = colors.split(' ');
  presets[preset] = { preset, rail, side, main, input, accent, text, background2 };
});

export const fonts = ['Roboto', 'Arial', 'Verdana', 'Trebuchet MS', 'Georgia', 'Courier New', 'Comic Sans MS', 'Impact'];

const defaults = { ...presets.Classic, font: 'Roboto', radius: 14, compact: false, animations: 'normal' } as Theme;

const saved = load('snakecord-theme', {});
// 4 was the old, sharper default; 'rounded' marks a choice made since
if (saved.radius === 4 && !saved.rounded) delete saved.radius;

export const theme = createValue<Theme>({ ...defaults, ...saved });

const apply = (t: Theme) => {
  const root = document.documentElement;
  ['rail', 'side', 'main', 'input', 'accent', 'text', 'background2'].forEach(k =>
    root.style.setProperty(`--sc-${k}`, (t as any)[k])
  );
  root.style.setProperty('--sc-font', `'${t.font}'`);
  root.style.setProperty('--sc-radius', `${t.radius}px`);
  root.setAttribute('data-compact', String(t.compact));
  root.setAttribute('data-anim', t.animations);
};
apply(theme.get());

export const setTheme = (next: Partial<Theme>) => {
  theme.set(next);
  apply(theme.get());
  save('snakecord-theme', { ...theme.get(), rounded: true });
};
