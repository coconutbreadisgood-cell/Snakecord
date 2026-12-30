import React, { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { StoreState } from '../../reducers';
import history from '../../history';
import { BlockDef, GRID, Placed, blocks, exportCode, findBlock, importCode, isDecoration, layout, setItems } from '../../lib/blocks';
import Widget from './widgets';
import GifPicker from '../Gif/GifPicker';
import './builder.css';

const categories = ['All', 'Widgets', 'Notes', 'Text', 'Shapes', 'Effects', 'Stickers'];
const defaultText = ['banner', 'link', 'countdown', 'counter', 'checklist', 'greeting', 'note'];

export default function Builder() {
  const user = useSelector((state: StoreState) => state.user);
  const { activeServer, activeChannel } = useSelector((state: StoreState) => state.chat);
  const { items } = layout.useValue();
  const [building, setBuilding] = useState(false);
  const [selected, setSelected] = useState('');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [code, setCode] = useState('');
  const [codeNote, setCodeNote] = useState('');
  const [gifOpen, setGifOpen] = useState(false);
  const [path, setPath] = useState(history.location.pathname);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const drag = useRef(null as null | { uid: string; mode: 'move' | 'size'; px: number; py: number; start: Placed });

  useEffect(() => history.listen(location => setPath(location.pathname)), []);
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const inApp = path === '/dashboard' && user.isSignedIn;
  const screen = inApp ? activeChannel || 'home' : 'login';
  const where = inApp
    ? `${(activeServer || 'home').split('-')[0]} / ${(activeChannel || '').split('-')[0]}`
    : 'Sign in screen';

  const patch = (uid: string, change: Partial<Placed>) =>
    setItems(layout.get().items.map(p => (p.uid === uid ? { ...p, ...change } : p)));

  const place = (def: BlockDef, at?: { x: number; y: number }) => {
    // New blocks cascade from the upper left so they do not hide each other
    const n = items.length % 10;
    const x = at ? at.x : 3 + n * 2;
    const y = at ? at.y : 4 + n * 2;
    const uid = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    setItems([
      ...layout.get().items,
      { uid, block: def.id, x, y, w: def.w, h: def.h, scope: screen, color: def.kind === 'note' ? def.arg : undefined, opacity: 100 }
    ]);
    setSelected(uid);
  };

  const startDrag = (e: React.PointerEvent, item: Placed, mode: 'move' | 'size') => {
    if (!building) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    setSelected(item.uid);
    drag.current = { uid: item.uid, mode, px: e.clientX, py: e.clientY, start: item };
  };

  // Everything snaps to the grid and stays on screen
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = Math.round((e.clientX - d.px) / GRID);
    const dy = Math.round((e.clientY - d.py) / GRID);
    const maxX = Math.max(0, Math.floor(size.w / GRID) - d.start.w);
    const maxY = Math.max(0, Math.floor(size.h / GRID) - d.start.h);
    if (d.mode === 'move')
      patch(d.uid, { x: Math.min(maxX, Math.max(0, d.start.x + dx)), y: Math.min(maxY, Math.max(0, d.start.y + dy)) });
    else patch(d.uid, { w: Math.min(100, Math.max(1, d.start.w + dx)), h: Math.min(100, Math.max(1, d.start.h + dy)) });
  };
  const endDrag = () => (drag.current = null);

  const shown = items.filter(p => p.scope === 'all' || p.scope === screen);
  const current = shown.find(p => p.uid === selected);
  const currentDef = current && findBlock(current.block);
  const list = blocks.filter(
    b => (category === 'All' || b.category === category) && b.name.toLowerCase().indexOf(query.toLowerCase()) >= 0
  );

  return (
    <>
      <button
        className="build-toggle"
        onClick={() => {
          setBuilding(!building);
          setSelected('');
        }}
      >
        {building ? 'Done building' : '🧱 Build'}
      </button>

      <div
        className={`build-layer ${building ? 'on' : ''}`}
        onPointerDown={() => setSelected('')}
        onDragOver={e => building && e.preventDefault()}
        onDrop={e => {
          e.preventDefault();
          const def = findBlock(e.dataTransfer.getData('text'));
          if (def) place(def, { x: Math.floor(e.clientX / GRID), y: Math.floor(e.clientY / GRID) });
        }}
      >
        {shown.map(item => {
          const def = findBlock(item.block) as BlockDef;
          const width = item.w * GRID;
          const height = item.h * GRID;
          return (
            <div
              key={item.uid}
              data-block={def.id}
              className={`block block-${def.kind} ${isDecoration(def) ? 'decoration' : 'card'} ${
                building && item.uid === selected ? 'selected' : ''
              }`}
              style={{
                left: Math.max(0, Math.min(item.x * GRID, size.w - width)),
                top: Math.max(0, Math.min(item.y * GRID, size.h - height)),
                width,
                height,
                opacity: (item.opacity || 100) / 100,
                ['--b' as any]: item.color || 'var(--sc-accent)',
                background: def.kind === 'note' ? item.color || def.arg : undefined
              }}
              onPointerDown={e => {
                e.stopPropagation();
                startDrag(e, item, 'move');
              }}
              onPointerMove={onMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              <div className="block-content">
                <Widget def={def} item={item} where={where} user={user.userName || ''} update={c => patch(item.uid, c)} />
              </div>
              {building && (
                <span
                  className="block-resize"
                  title="Resize"
                  onPointerDown={e => startDrag(e, item, 'size')}
                  onPointerMove={onMove}
                  onPointerUp={endDrag}
                />
              )}
            </div>
          );
        })}
      </div>

      {building && (
        <div className="build-panel">
          {current && currentDef ? (
            <div className="build-edit">
              <div className="build-row">
                <strong>{currentDef.name}</strong>
                <button onClick={() => setSelected('')}>Back to blocks</button>
              </div>
              {defaultText.indexOf(currentDef.kind) >= 0 && (
                <input
                  aria-label="Block text"
                  placeholder="Text"
                  value={current.text || ''}
                  onChange={e => patch(current.uid, { text: e.target.value })}
                />
              )}
              {currentDef.kind === 'countdown' && (
                <input
                  aria-label="Countdown date"
                  type="datetime-local"
                  value={(current.data && current.data.target) || ''}
                  onChange={e => patch(current.uid, { data: { ...current.data, target: e.target.value } })}
                />
              )}
              {currentDef.kind === 'link' && (
                <input
                  aria-label="Block link"
                  placeholder="https://..."
                  value={(current.data && current.data.url) || ''}
                  onChange={e => patch(current.uid, { data: { ...current.data, url: e.target.value } })}
                />
              )}
              {currentDef.kind === 'image' && <button onClick={() => setGifOpen(true)}>Choose a GIF</button>}
              <label>
                Color{' '}
                <input
                  type="color"
                  value={current.color || '#5865f2'}
                  onChange={e => patch(current.uid, { color: e.target.value })}
                />
              </label>
              <label>
                See-through{' '}
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={current.opacity || 100}
                  onChange={e => patch(current.uid, { opacity: Number(e.target.value) })}
                />
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={current.scope === 'all'}
                  onChange={e => patch(current.uid, { scope: e.target.checked ? 'all' : screen })}
                />{' '}
                Show on every screen
              </label>
              <div className="build-row">
                <button onClick={() => setItems([...items.filter(p => p.uid !== current.uid), current])}>Bring to front</button>
                <button onClick={() => setItems([current, ...items.filter(p => p.uid !== current.uid)])}>Send back</button>
                <button className="danger" onClick={() => setItems(items.filter(p => p.uid !== current.uid))}>
                  Delete
                </button>
              </div>
            </div>
          ) : (
            <>
              <input aria-label="Search blocks" placeholder={`Search ${blocks.length} blocks`} value={query} onChange={e => setQuery(e.target.value)} />
              <div className="build-tabs">
                {categories.map(c => (
                  <button key={c} className={c === category ? 'on' : ''} onClick={() => setCategory(c)}>
                    {c}
                  </button>
                ))}
              </div>
              <div className="build-list">
                {list.map(b => (
                  <button
                    key={b.id}
                    className="build-block"
                    draggable
                    onDragStart={e => e.dataTransfer.setData('text', b.id)}
                    onClick={() => place(b)}
                  >
                    <span>{b.category === 'Stickers' || b.category === 'Effects' ? b.arg : '▦'}</span>
                    {b.name}
                  </button>
                ))}
              </div>
              <div className="build-row">
                <input
                  aria-label="Layout code"
                  placeholder="Layout code"
                  value={code}
                  onChange={e => setCode(e.target.value)}
                />
                <button
                  onClick={() => {
                    setCode(exportCode());
                    setCodeNote('Copy the code to share your layout.');
                  }}
                >
                  Share
                </button>
                <button
                  onClick={() => {
                    const next = importCode(code);
                    if (next.length) setItems(next);
                    setCodeNote(next.length ? `Loaded ${next.length} blocks.` : 'That code did not work.');
                  }}
                >
                  Load
                </button>
              </div>
              <small>{codeNote || 'Tap a block to add it, then drag it. Only you see your layout.'}</small>
              {shown.length > 0 && (
                <button
                  className="danger"
                  onClick={() => window.confirm('Remove all blocks on this screen?') && setItems(items.filter(p => shown.indexOf(p) < 0))}
                >
                  Clear this screen
                </button>
              )}
            </>
          )}
        </div>
      )}
      <GifPicker
        open={gifOpen}
        onClose={() => setGifOpen(false)}
        onPick={url => current && patch(current.uid, { data: { ...current.data, url } })}
      />
    </>
  );
}
