// Dev only: a page that lays out views, poses, expressions, items and effects to check their shapes
import { EFFECTS } from './effects';
import { ALL_EXPRS } from './expressions';
import { render, toCanvas } from './figure';
import { CATS, ITEMS } from './items';
import { DEFAULT_STATE, POSES, VIEWS, type State } from './state';
import { el } from './svg';

const root = document.getElementById('g')!;
const base = (mut: (s: State) => void): State => {
  const s = structuredClone(DEFAULT_STATE);
  s.scene = { ...s.scene, shadow: true, bg: 'none', texts: [] };
  mut(s);
  return s;
};
function pic(s: State, [cx, cy, side]: [number, number, number]) {
  const svg = el('svg', {});
  const L = render(svg, s);
  const [x, y] = toCanvas(L, cx - side / 2, cy - side / 2);
  svg.setAttribute('viewBox', `${x} ${y} ${side * L.k} ${side * L.k}`);
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  return svg;
}
const FULL: [number, number, number] = [200, 220, 640];
function row(title: string, cells: [string, State][]) {
  const h2 = document.createElement('h2');
  h2.textContent = title;
  const g = document.createElement('div');
  g.className = 'grid';
  cells.forEach(([label, s]) => {
    const f = document.createElement('figure');
    f.append(pic(s, FULL));
    const c = document.createElement('figcaption');
    c.textContent = label;
    f.append(c);
    g.append(f);
  });
  root.append(h2, g);
}

row('View × pose', POSES.flatMap(p => VIEWS.filter(v => p.views.includes(v.value)).map(v =>
  [`${p.label} · ${v.label}`, base(s => { s.gopher.pose = p.value; s.gopher.view = v.value; s.gopher.expr = p.expr ?? 'normal'; })] as [string, State])));
row('Mirrored', VIEWS.map(v => [`${v.label} · facing left`, base(s => { s.gopher.view = v.value; s.gopher.flip = true; s.gopher.expr = 'puzzled'; s.acc = ['flag', 'tshirt']; })] as [string, State]));
// Use the same expression list as the UI (expressions.ts)
const EX = ALL_EXPRS;
row('Expressions (front)', EX.map(e => [e, base(s => { s.gopher.expr = e; })] as [string, State]));
row('Expressions (three-quarter)', EX.map(e => [e, base(s => { s.gopher.expr = e; s.gopher.view = 'three-quarter'; })] as [string, State]));
row('Expressions (side)', EX.map(e => [e, base(s => { s.gopher.expr = e; s.gopher.view = 'side'; })] as [string, State]));
CATS.forEach(c => {
  const names = Object.keys(ITEMS).filter(k => ITEMS[k].cat === c.id);
  row(`${c.label} (front)`, names.map(n => [ITEMS[n].label, base(s => { s.acc = [n]; })] as [string, State]));
  row(`${c.label} (three-quarter)`, names.map(n => [ITEMS[n].label, base(s => { s.acc = [n]; s.gopher.view = 'three-quarter'; })] as [string, State]));
  row(`${c.label} (side)`, names.map(n => [ITEMS[n].label, base(s => { s.acc = [n]; s.gopher.view = 'side'; })] as [string, State]));
});
row('Recoloring', [
  ['Hat & clothes colors', base(s => { s.acc = ['beanie', 'sweater', 'scarf']; s.colors = { 'acc:beanie': '#3b82f6', 'acc:sweater': '#2bb673', 'acc:scarf': '#f5c542' }; })],
  ['Brown', base(s => { s.gopher.body = '#c9a98a'; s.acc = ['cowboy']; })],
  ['Pink', base(s => { s.gopher.body = '#f7a8c4'; s.acc = ['crown', 'cape']; s.colors = { 'acc:cape': '#6e4bc4' }; })],
]);
row('Effects', Object.keys(EFFECTS).map(n => [EFFECTS[n].label, base(s => { s.effects = [n]; })] as [string, State]));
