/** Vector drawing model. Coordinates are CSS pixels (DIPs) of the overlay's display. */

export type Point = readonly [x: number, y: number, pressure: number];

interface Base {
  id: string;
  color: string;
}

export interface StrokeElement extends Base {
  kind: 'stroke';
  /** Highlighter strokes are wide, flat and translucent. */
  highlighter: boolean;
  points: Point[];
  width: number;
}

export type ShapeKind = 'line' | 'arrow' | 'rectangle' | 'ellipse';

export interface ShapeElement extends Base {
  kind: ShapeKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

export interface TextElement extends Base {
  kind: 'text';
  x: number;
  y: number;
  text: string;
  fontSize: number;
  /** Measured box, used for hit testing. */
  w: number;
  h: number;
}

export interface MarkerElement extends Base {
  kind: 'marker';
  x: number;
  y: number;
  n: number;
  radius: number;
}

/**
 * Partial erase (right-click with the eraser): a path that cuts away everything drawn
 * *before* it, whatever kind it is. Undo simply removes the cut.
 */
export interface EraseElement {
  id: string;
  kind: 'erase';
  points: [x: number, y: number][];
  radius: number;
}

export type DrawElement = StrokeElement | ShapeElement | TextElement | MarkerElement | EraseElement;

export interface Command {
  apply(doc: DrawDocument): void;
  revert(doc: DrawDocument): void;
}

export class DrawDocument {
  elements: DrawElement[] = [];
}

export class AddElementCommand implements Command {
  constructor(private readonly element: DrawElement) {}
  apply(doc: DrawDocument): void {
    doc.elements.push(this.element);
  }
  revert(doc: DrawDocument): void {
    const index = doc.elements.lastIndexOf(this.element);
    if (index !== -1) doc.elements.splice(index, 1);
  }
}

/** Removes a set of elements (eraser), restoring them at their original positions on undo. */
export class RemoveElementsCommand implements Command {
  private removed: { element: DrawElement; index: number }[] = [];
  constructor(private readonly ids: ReadonlySet<string>) {}
  apply(doc: DrawDocument): void {
    this.removed = [];
    doc.elements = doc.elements.filter((element, index) => {
      if (!this.ids.has(element.id)) return true;
      this.removed.push({ element, index });
      return false;
    });
  }
  revert(doc: DrawDocument): void {
    for (const { element, index } of this.removed) doc.elements.splice(index, 0, element);
  }
}

export class ClearCommand implements Command {
  private removed: DrawElement[] = [];
  apply(doc: DrawDocument): void {
    this.removed = doc.elements;
    doc.elements = [];
  }
  revert(doc: DrawDocument): void {
    doc.elements = [...this.removed, ...doc.elements];
  }
}

/** Unlimited undo/redo using the command pattern. */
export class History {
  private readonly undoStack: Command[] = [];
  private readonly redoStack: Command[] = [];

  constructor(readonly doc: DrawDocument = new DrawDocument()) {}

  execute(command: Command): void {
    command.apply(this.doc);
    this.undoStack.push(command);
    this.redoStack.length = 0;
  }

  undo(): boolean {
    const command = this.undoStack.pop();
    if (!command) return false;
    command.revert(this.doc);
    this.redoStack.push(command);
    return true;
  }

  redo(): boolean {
    const command = this.redoStack.pop();
    if (!command) return false;
    command.apply(this.doc);
    this.undoStack.push(command);
    return true;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }
}

/** Next number for the numbered-marker tool: one more than the highest visible badge. */
export function nextMarkerNumber(doc: DrawDocument): number {
  let max = 0;
  for (const el of doc.elements) if (el.kind === 'marker') max = Math.max(max, el.n);
  return max + 1;
}

/**
 * Shift-constrains a shape: lines/arrows snap to 45°, rectangles/ellipses become square/circle.
 */
export function constrainShape(
  kind: ShapeKind,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): [number, number] {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (kind === 'line' || kind === 'arrow') {
    const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
    const len = Math.hypot(dx, dy);
    return [x1 + Math.cos(angle) * len, y1 + Math.sin(angle) * len];
  }
  const size = Math.max(Math.abs(dx), Math.abs(dy));
  return [x1 + Math.sign(dx || 1) * size, y1 + Math.sign(dy || 1) * size];
}

let counter = 0;
export function newId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}`;
}
