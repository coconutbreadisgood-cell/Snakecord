import React, { useEffect, useState } from 'react';
import { BlockDef, Placed } from '../../lib/blocks';
import { safeUrl } from '../../lib/profiles';
import { isMediaUrl } from '../../lib/gif';

interface Props {
  def: BlockDef;
  item: Placed;
  where: string;
  user: string;
  update: (patch: Partial<Placed>) => void;
}

const useNow = () => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  return now;
};

const startedAt = Date.now();
const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);
const span = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(s / 86400);
  return `${days ? `${days}d ` : ''}${pad(Math.floor(s / 3600) % 24)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};
const pick = <T extends any>(list: T[]) => list[Math.floor(Math.random() * list.length)];

const quotes = [
  'Stay hydrated.', 'Small steps still count.', 'You are doing better than you think.', 'Snakes shed. So can bad days.',
  'Touch grass, then come back.', 'Be the friend you want in the call.', 'Save your game.', 'One more song.', 'Mute before you sneeze.'
];
const answers = ['Yes', 'No', 'Maybe', 'Definitely', 'Ask again later', 'Not looking good', 'For sure', 'Very doubtful'];

/** Plain arithmetic (+ - * / and brackets) without eval. */
export const calculate = (input: string): string => {
  const tokens = input.match(/\d+\.?\d*|\.\d+|[-+*/()]/g) || [];
  if (tokens.join('') !== input.replace(/\s/g, '')) return '?';
  let at = 0;
  const factor = (): number => {
    const t = tokens[at++];
    if (t === '-') return -factor();
    if (t === '(') {
      const v = sum();
      if (tokens[at++] !== ')') throw new Error('bracket');
      return v;
    }
    const v = Number(t);
    if (isNaN(v)) throw new Error('number');
    return v;
  };
  const product = (): number => {
    let v = factor();
    while (tokens[at] === '*' || tokens[at] === '/') v = tokens[at++] === '*' ? v * factor() : v / factor();
    return v;
  };
  const sum = (): number => {
    let v = product();
    while (tokens[at] === '+' || tokens[at] === '-') v = tokens[at++] === '+' ? v + product() : v - product();
    return v;
  };
  try {
    const result = sum();
    return at === tokens.length && isFinite(result) ? String(Math.round(result * 1e8) / 1e8) : '?';
  } catch (e) {
    return '?';
  }
};

function Clock({ kind }: { kind: string }) {
  const d = new Date(useNow());
  const text =
    kind === 'date'
      ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
      : kind === 'weekday'
      ? d.toLocaleDateString(undefined, { weekday: 'long' })
      : d.toLocaleTimeString(undefined, {
          hour12: kind === 'clock12',
          hour: '2-digit',
          minute: '2-digit',
          second: kind === 'seconds' ? '2-digit' : undefined
        });
  return <div className="w-big">{text}</div>;
}

function Stopwatch({ countFrom }: { countFrom?: number }) {
  const now = useNow();
  const [run, setRun] = useState({ since: 0, before: 0 });
  const elapsed = run.before + (run.since ? now - run.since : 0);
  const shown = countFrom ? Math.max(0, countFrom - elapsed + 999) : elapsed;
  return (
    <>
      <div className="w-big">{countFrom && elapsed >= countFrom ? 'Done!' : span(shown)}</div>
      <div>
        <button onClick={() => setRun(run.since ? { since: 0, before: elapsed } : { since: Date.now(), before: run.before })}>
          {run.since ? 'Pause' : 'Start'}
        </button>
        <button onClick={() => setRun({ since: 0, before: 0 })}>Reset</button>
      </div>
    </>
  );
}

function Chance({ kind }: { kind: string }) {
  const [result, setResult] = useState('');
  const roll = () => {
    const n = (max: number) => `${1 + Math.floor(Math.random() * max)}`;
    if (kind === 'd6') setResult(pick(['⚀', '⚁', '⚂', '⚃', '⚄', '⚅']));
    else if (kind === 'd20') setResult(n(20));
    else if (kind === 'random') setResult(n(100));
    else if (kind === 'coin') setResult(pick(['Heads', 'Tails']));
    else if (kind === 'eightball') setResult(pick(answers));
    else setResult(pick(quotes));
  };
  const label: any = { d6: 'Roll', d20: 'Roll d20', random: 'Pick', coin: 'Flip', eightball: 'Ask the 8 ball', quote: 'New quote' };
  return (
    <>
      <div className={kind === 'quote' ? 'w-mid' : 'w-big'}>{result || (kind === 'quote' ? quotes[0] : '?')}</div>
      <button onClick={roll}>{label[kind]}</button>
    </>
  );
}

function Rps() {
  const [result, setResult] = useState('Pick one');
  const hands = ['✊', '✋', '✌️'];
  const play = (mine: number) => {
    const theirs = Math.floor(Math.random() * 3);
    const outcome = ['Tie', 'You win', 'You lose'][(mine - theirs + 3) % 3];
    setResult(`${hands[mine]} vs ${hands[theirs]}: ${outcome}`);
  };
  return (
    <>
      <div className="w-mid">{result}</div>
      <div>
        {hands.map((h, i) => (
          <button key={h} onClick={() => play(i)}>
            {h}
          </button>
        ))}
      </div>
    </>
  );
}

function Calculator() {
  const [input, setInput] = useState('');
  return (
    <>
      <input value={input} placeholder="12*(3+4)" onChange={e => setInput(e.target.value)} />
      <div className="w-big">{input ? calculate(input) : '0'}</div>
    </>
  );
}

function Checklist({ def, item, update }: Props) {
  const [draft, setDraft] = useState('');
  const items: { text: string; done: boolean }[] = (item.data && item.data.items) || [];
  const put = (next: typeof items) => update({ data: { ...item.data, items: next } });
  return (
    <div className="w-list">
      <strong>{item.text || def.name}</strong>
      {items.map((it, i) => (
        <label key={i}>
          <input type="checkbox" checked={it.done} onChange={() => put(items.map((o, j) => (j === i ? { ...o, done: !o.done } : o)))} />
          <span style={{ textDecoration: it.done ? 'line-through' : 'none' }}>{it.text}</span>
          <button title="Remove" onClick={() => put(items.filter((_, j) => j !== i))}>
            ×
          </button>
        </label>
      ))}
      <input
        value={draft}
        placeholder="Add and press Enter"
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' && draft.trim()) {
            put([...items, { text: draft.trim(), done: false }]);
            setDraft('');
          }
        }}
      />
    </div>
  );
}

function Countdown({ item }: Props) {
  const now = useNow();
  const target = item.data && item.data.target ? new Date(item.data.target).getTime() : 0;
  return (
    <>
      <div>{item.text || 'Countdown'}</div>
      <div className="w-big">{!target ? 'Set a date' : target > now ? span(target - now) : "It's here!"}</div>
    </>
  );
}

export default function Widget(props: Props) {
  const { def, item, update } = props;
  const now = useNow();
  const data = item.data || {};
  switch (def.kind) {
    case 'clock24':
    case 'clock12':
    case 'seconds':
    case 'date':
    case 'weekday':
      return <Clock kind={def.kind} />;
    case 'greeting': {
      const h = new Date(now).getHours();
      const hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
      return <div className="w-mid">{`${item.text || hello}${props.user ? `, ${props.user}` : ''}`}</div>;
    }
    case 'countdown':
      return <Countdown {...props} />;
    case 'stopwatch':
      return <Stopwatch />;
    case 'timer':
      return <Stopwatch countFrom={25 * 60 * 1000} />;
    case 'session':
      return (
        <>
          <div>Online for</div>
          <div className="w-big">{span(now - startedAt)}</div>
        </>
      );
    case 'counter': {
      const count = data.count || 0;
      return (
        <>
          <div>{item.text || 'Counter'}</div>
          <div className="w-big">{count}</div>
          <div>
            <button onClick={() => update({ data: { ...data, count: count - 1 } })}>−</button>
            <button onClick={() => update({ data: { ...data, count: count + 1 } })}>+</button>
          </div>
        </>
      );
    }
    case 'calculator':
      return <Calculator />;
    case 'd6':
    case 'd20':
    case 'coin':
    case 'eightball':
    case 'random':
    case 'quote':
      return <Chance kind={def.kind} />;
    case 'rps':
      return <Rps />;
    case 'link':
      return safeUrl(data.url) ? (
        <a className="w-link" href={safeUrl(data.url)} target="_blank" rel="noopener noreferrer">
          {item.text || 'Open link'}
        </a>
      ) : (
        <div className="w-link">{item.text || 'Add an https link'}</div>
      );
    case 'image':
      return data.url && isMediaUrl(data.url) ? (
        <img className="w-image" src={data.url} alt="" />
      ) : (
        <div className="w-mid">Pick a GIF in build mode</div>
      );
    case 'where':
      return <div className="w-mid">{props.where}</div>;
    case 'note':
      return <textarea value={item.text || ''} placeholder="Type a note" onChange={e => update({ text: e.target.value })} />;
    case 'checklist':
      return <Checklist {...props} />;
    case 'banner':
      return <div className={`w-banner banner-${def.arg}`}>{item.text || def.name}</div>;
    case 'shape':
      return <div className={`w-shape shape-${def.arg}`} />;
    case 'sticker':
      return (
        <svg className={`w-sticker move-${def.anim}`} viewBox="0 0 100 100">
          <text x="50" y="54" fontSize="72" textAnchor="middle" dominantBaseline="middle">
            {def.arg}
          </text>
        </svg>
      );
    case 'particles':
      return (
        <div className="w-particles">
          {Array.from({ length: 16 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 92}%`,
                animationDuration: `${3 + (i % 5)}s`,
                animationDelay: `-${(i * 7) % 9}s`,
                fontSize: 12 + (i % 4) * 5
              }}
            >
              {def.arg}
            </span>
          ))}
        </div>
      );
    default:
      return null;
  }
}
