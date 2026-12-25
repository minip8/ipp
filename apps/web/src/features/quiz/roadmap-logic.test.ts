import { describe, expect, it } from 'vitest';
import {
  assignLayers,
  type LayoutNodeInput,
  layoutRoadmap,
  nodeState,
  openCounts,
  roadmapStatuses,
  weakestAreas,
} from './roadmap-logic';

const node = (id: string, ...requires: string[]): LayoutNodeInput => ({ id, requires });
const OPTS = { nodeWidth: 100, nodeHeight: 60, columnGap: 20, rowGap: 40 };

const GRAPH = [
  node('a'),
  node('b'),
  node('c', 'a'),
  node('d', 'a', 'b'),
  node('e', 'b'),
  node('f', 'c'),
  node('g', 'c', 'e'),
  node('h', 'b', 'f', 'g'),
];

const layerOf = (nodes: LayoutNodeInput[], max = 3) => {
  const { layer } = assignLayers(nodes, max);
  return Object.fromEntries(nodes.map((n) => [n.id, layer.get(n.id)]));
};

describe('assignLayers', () => {
  it('ignores unknown prerequisites and survives a cycle', () => {
    expect(layerOf([node('a', 'nope'), node('b', 'a')])).toEqual({ a: 0, b: 1 });
    const cyclic = layerOf([node('a', 'b'), node('b', 'a')]);
    expect(Object.keys(cyclic).sort()).toEqual(['a', 'b']);
  });
});

describe('layoutRoadmap', () => {
  const layout = layoutRoadmap(GRAPH, OPTS);
  const at = (id: string) => {
    const n = layout.nodes.find((x) => x.id === id);
    if (!n) throw new Error(id);
    return n;
  };
  it('keeps nodes of a layer apart and inside the drawing', () => {
    for (let l = 0; l < layout.layers; l++) {
      const row = layout.nodes.filter((n) => n.layer === l).sort((a, b) => a.x - b.x);
      for (let i = 1; i < row.length; i++)
        expect((row[i]?.x ?? 0) - (row[i - 1]?.x ?? 0)).toBeGreaterThanOrEqual(
          OPTS.nodeWidth + OPTS.columnGap - 1e-6,
        );
    }
    for (const n of layout.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(-1e-6);
      expect(n.x + OPTS.nodeWidth).toBeLessThanOrEqual(layout.width + 1e-6);
    }
  });
  it('draws an edge per prerequisite from the bottom of one node to the top of the other', () => {
    expect(layout.edges).toHaveLength(GRAPH.reduce((s, n) => s + n.requires.length, 0));
    for (const e of layout.edges) {
      const from = at(e.from);
      const to = at(e.to);
      expect(e.start.y).toBe(from.y + OPTS.nodeHeight);
      expect(e.end.y).toBe(to.y);
      expect(e.start.x).toBeGreaterThanOrEqual(from.x);
      expect(e.start.x).toBeLessThanOrEqual(from.x + OPTS.nodeWidth);
      expect(e.end.x).toBeGreaterThanOrEqual(to.x);
      expect(e.end.x).toBeLessThanOrEqual(to.x + OPTS.nodeWidth);
      expect(e.d.startsWith('M')).toBe(true);
    }
  });
  it('routes an edge that skips layers through the gaps, never under a node', () => {
    const long = layout.edges.find((e) => e.from === 'b' && e.to === 'h');
    expect(long?.d.match(/ L/g)).toHaveLength(2);
    const xs = [...(long?.d.matchAll(/ L(-?[\d.]+) (-?[\d.]+)/g) ?? [])].map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
    }));
    for (const p of xs) {
      const layer = Math.round((p.y - OPTS.nodeHeight) / (OPTS.nodeHeight + OPTS.rowGap));
      for (const n of layout.nodes.filter((x) => x.layer === layer))
        expect(p.x < n.x || p.x > n.x + OPTS.nodeWidth, `${n.id}`).toBe(true);
    }
  });
});

describe('nodeState', () => {
  const practice = { questionCount: 8, answered: 8, correct: 8, accuracy: 1 };
  const area = { questionCount: 12, shortCount: 4, answered: 8, accuracy: 1, practice };

  it('is complete once practice has asked everything it can, whatever the open answers', () => {
    expect(nodeState(area)).toBe('complete');
    expect(openCounts(area)).toEqual({ questionCount: 4, answered: 0 });
    // Four open answers graded 0 take the accuracy over everything below what completion needs.
    expect(nodeState({ ...area, answered: 12, accuracy: 0.66 })).toBe('complete');
    expect(nodeState({ ...area, practice: { ...practice, answered: 7 }, answered: 11 })).toBe(
      'in_progress',
    );
    expect(nodeState({ ...area, practice: { ...practice, accuracy: 0.6 } })).toBe('in_progress');
  });

  it('counts the open questions of an area that has no others', () => {
    const none = { questionCount: 0, answered: 0, correct: 0, accuracy: null };
    const only = { questionCount: 2, shortCount: 2, answered: 1, accuracy: 1, practice: none };
    expect(nodeState(only)).toBe('in_progress');
    expect(nodeState({ ...only, answered: 2 })).toBe('complete');
    expect(openCounts(only).questionCount).toBe(0);
  });

  it('opens the next area when the one before it is complete', () => {
    const next = { ...area, answered: 0, practice: { ...practice, answered: 0, accuracy: null } };
    const st = roadmapStatuses([
      { id: 'a', requires: [], ...area },
      { id: 'b', requires: ['a'], ...next },
    ]);
    expect(st.get('b')).toEqual({ state: 'not_started', next: true });
  });
});

describe('weakestAreas', () => {
  const area = (id: string, answered: number, accuracy: number | null) => ({
    id,
    title: id,
    questionCount: 10,
    shortCount: 2,
    answered,
    accuracy,
  });
  const ids = (...nodes: ReturnType<typeof area>[]) =>
    weakestAreas([{ slug: 't', nodes }]).map((a) => a.id);

  it('takes the lowest three with enough answers, and none before three areas have them', () => {
    const [a, b, c, d] = [area('a', 5, 0.9), area('b', 8, 0.4), area('c', 6, 0.6), area('d', 5, 1)];
    expect(ids(a, b, area('few', 4, 0.1))).toEqual([]);
    expect(ids(a, b, c, d, area('few', 4, 0.1), area('new', 0, null))).toEqual(['b', 'c', 'a']);
    expect(ids(d, { ...d, id: 'e' }, { ...d, id: 'f' })).toEqual([]);
  });
});
