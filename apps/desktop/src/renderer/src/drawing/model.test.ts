import { describe, expect, it } from 'vitest';
import { AddElementCommand, ClearCommand, History, type StrokeElement } from './model';

const stroke = (id: string): StrokeElement => ({
  id,
  kind: 'stroke',
  points: [[0, 0, 0.5]],
  color: '#ff0000',
  width: 4,
});

describe('History', () => {
  it('undoes and redoes additions in order', () => {
    const h = new History();
    h.execute(new AddElementCommand(stroke('a')));
    h.execute(new AddElementCommand(stroke('b')));
    expect(h.doc.elements.map((e) => e.id)).toEqual(['a', 'b']);
    expect(h.undo()).toBe(true);
    expect(h.doc.elements.map((e) => e.id)).toEqual(['a']);
    expect(h.redo()).toBe(true);
    expect(h.doc.elements.map((e) => e.id)).toEqual(['a', 'b']);
  });

  it('clear is undoable', () => {
    const h = new History();
    h.execute(new AddElementCommand(stroke('a')));
    h.execute(new ClearCommand());
    expect(h.doc.elements).toHaveLength(0);
    h.undo();
    expect(h.doc.elements.map((e) => e.id)).toEqual(['a']);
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
