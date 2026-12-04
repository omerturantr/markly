/** Vector drawing model. Coordinates are CSS pixels (DIPs) of the overlay's display. */

export type Point = readonly [x: number, y: number, pressure: number];

export interface StrokeElement {
  id: string;
  kind: 'stroke';
  points: Point[];
  color: string;
  width: number;
}

export type DrawElement = StrokeElement;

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

let counter = 0;
export function newId(): string {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}`;
}
