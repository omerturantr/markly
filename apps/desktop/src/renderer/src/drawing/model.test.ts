import { describe, expect, it } from 'vitest';
import {
  AddElementCommand,
  ClearCommand,
  constrainShape,
  History,
  nextMarkerNumber,
  RemoveElementsCommand,
  type DrawElement,
  type StrokeElement,
} from './model';
import { hitTest } from './hit';

const stroke = (id: string): StrokeElement => ({
  id,
  kind: 'stroke',
  highlighter: false,
  points: [
    [0, 0, 0.5],
    [100, 0, 0.5],
  ],
  color: '#ff0000',
  width: 4,
});

const ids = (h: History) => h.doc.elements.map((e) => e.id);

describe('History', () => {
  it('undoes and redoes additions in order', () => {
    const h = new History();
    h.execute(new AddElementCommand(stroke('a')));
    h.execute(new AddElementCommand(stroke('b')));
    expect(ids(h)).toEqual(['a', 'b']);
    expect(h.undo()).toBe(true);
    expect(ids(h)).toEqual(['a']);
    expect(h.redo()).toBe(true);
    expect(ids(h)).toEqual(['a', 'b']);
  });

  it('clear is undoable', () => {
    const h = new History();
    h.execute(new AddElementCommand(stroke('a')));
    h.execute(new ClearCommand());
    expect(h.doc.elements).toHaveLength(0);
    h.undo();
    expect(ids(h)).toEqual(['a']);
  });

  it('erasing restores elements at their original positions on undo', () => {
    const h = new History();
    for (const id of ['a', 'b', 'c', 'd']) h.execute(new AddElementCommand(stroke(id)));
    h.execute(new RemoveElementsCommand(new Set(['b', 'd'])));
    expect(ids(h)).toEqual(['a', 'c']);
    h.undo();
    expect(ids(h)).toEqual(['a', 'b', 'c', 'd']);
    h.redo();
    expect(ids(h)).toEqual(['a', 'c']);
  });

  it('a new action clears the redo stack', () => {
    const h = new History();
    h.execute(new AddElementCommand(stroke('a')));
    h.undo();
    expect(h.canRedo).toBe(true);
    h.execute(new AddElementCommand(stroke('b')));
    expect(h.canRedo).toBe(false);
  });

  it('undo/redo on empty history are no-ops', () => {
    const h = new History();
    expect(h.undo()).toBe(false);
    expect(h.redo()).toBe(false);
    expect(h.canUndo).toBe(false);
  });

  it('supports unlimited depth', () => {
    const h = new History();
    for (let i = 0; i < 5000; i++) h.execute(new AddElementCommand(stroke(String(i))));
    while (h.undo());
    expect(h.doc.elements).toHaveLength(0);
  });
});

describe('nextMarkerNumber', () => {
  it('counts up from the highest visible marker', () => {
    const h = new History();
    expect(nextMarkerNumber(h.doc)).toBe(1);
    const marker = (n: number): DrawElement => ({
      id: `m${n}`,
      kind: 'marker',
      x: 0,
      y: 0,
      n,
      radius: 14,
      color: '#f00',
    });
    h.execute(new AddElementCommand(marker(1)));
    h.execute(new AddElementCommand(marker(2)));
    expect(nextMarkerNumber(h.doc)).toBe(3);
    h.undo();
    expect(nextMarkerNumber(h.doc)).toBe(2);
  });
});

describe('constrainShape', () => {
  it('snaps lines to 45°', () => {
    const [x, y] = constrainShape('line', 0, 0, 100, 10);
    expect(Math.round(y)).toBe(0);
    expect(Math.round(x)).toBe(100);
  });
  it('makes rectangles square', () => {
    expect(constrainShape('rectangle', 0, 0, 100, -40)).toEqual([100, -100]);
  });
});

describe('hitTest', () => {
  it('hits strokes near their path only', () => {
    expect(hitTest(stroke('a'), 50, 5, 4)).toBe(true);
    expect(hitTest(stroke('a'), 50, 40, 4)).toBe(false);
  });
  it('hits rectangle edges, not the empty inside', () => {
    const rect: DrawElement = {
      id: 'r',
      kind: 'rectangle',
      x1: 0,
      y1: 0,
      x2: 200,
      y2: 200,
      width: 4,
      color: '#f00',
    };
    expect(hitTest(rect, 0, 100, 4)).toBe(true);
    expect(hitTest(rect, 100, 100, 4)).toBe(false);
  });
  it('hits ellipse outlines', () => {
    const el: DrawElement = {
      id: 'e',
      kind: 'ellipse',
      x1: 0,
      y1: 0,
      x2: 200,
      y2: 100,
      width: 4,
      color: '#f00',
    };
    expect(hitTest(el, 200, 50, 4)).toBe(true);
    expect(hitTest(el, 100, 50, 4)).toBe(false);
  });
  it('never hits partial-erase paths with the object eraser', () => {
    const el: DrawElement = { id: 'x', kind: 'erase', points: [[0, 0]], radius: 10 };
    expect(hitTest(el, 0, 0, 10)).toBe(false);
  });
  it('hits text by its box', () => {
    const el: DrawElement = {
      id: 't',
      kind: 'text',
      x: 10,
      y: 10,
      text: 'hi',
      fontSize: 20,
      w: 30,
      h: 25,
      color: '#f00',
    };
    expect(hitTest(el, 20, 20, 2)).toBe(true);
    expect(hitTest(el, 80, 80, 2)).toBe(false);
  });
});
