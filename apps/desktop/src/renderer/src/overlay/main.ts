import {
  DEFAULT_SHORTCUTS,
  DEFAULT_TOOL_STATE,
  PRESET_COLORS,
  fontSizeForWidth,
  keyEventToAccelerator,
  normalizeAccelerator,
  type ActionId,
  type BoardMode,
  type DrawMode,
  type ShortcutMap,
  type ToolState,
} from '@markly/shared';
import {
  AddElementCommand,
  ClearCommand,
  History,
  RemoveElementsCommand,
  constrainShape,
  newId,
  nextMarkerNumber,
  type DrawElement,
  type EraseElement,
  type Point,
  type ShapeElement,
  type ShapeKind,
  type StrokeElement,
} from '../drawing/model';
import { drawCursor } from '../drawing/cursor';
import { hitTest } from '../drawing/hit';
import { drawElement, drawErase, measureText, textFont } from '../drawing/render';
import './overlay.css';

const api = window.markly;
const baked = document.getElementById('baked') as HTMLCanvasElement;
const live = document.getElementById('live') as HTMLCanvasElement;
const editor = document.getElementById('text-editor') as HTMLTextAreaElement;
const bakedCtx = baked.getContext('2d') as CanvasRenderingContext2D;
const liveCtx = live.getContext('2d') as CanvasRenderingContext2D;

const history = new History();
let mode: DrawMode = 'click-through';
let tool: ToolState = { ...DEFAULT_TOOL_STATE };
let keyMap = new Map<string, ActionId>();

// In-progress interaction state.
let active: StrokeElement | ShapeElement | null = null;
let shapeStart: [number, number] | null = null;
let erasing: Set<string> | null = null;
/** Right-click with the eraser: partial erase in progress. */
let cutting: EraseElement | null = null;
let pointer: [number, number] | null = null;
let shiftDown = false;
let textAt: [number, number] | null = null;
let frameRequested = false;

const eraserRadius = () => 8 + tool.width;

// ---- sizing (crisp on high-DPI: backing store = CSS size × devicePixelRatio) ----
function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  for (const [canvas, ctx] of [
    [baked, bakedCtx],
    [live, liveCtx],
  ] as const) {
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  rebake();
  renderLive();
}

function clearCtx(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

/** Redraw finished elements onto the baked layer (only on undo/redo/erase/clear/resize). */
function rebake(): void {
  clearCtx(bakedCtx);
  for (const el of history.doc.elements) if (!erasing?.has(el.id)) drawElement(bakedCtx, el);
}

/** Only the in-progress element (and eraser cursor) is redrawn per frame. */
function renderLive(): void {
  frameRequested = false;
  clearCtx(liveCtx);
  if (active) drawElement(liveCtx, active, false);
  if (mode === 'draw' && tool.tool === 'eraser' && pointer) {
    liveCtx.save();
    liveCtx.beginPath();
    liveCtx.arc(pointer[0], pointer[1], eraserRadius(), 0, Math.PI * 2);
    liveCtx.fillStyle = 'rgba(255,255,255,0.25)';
    liveCtx.fill();
    liveCtx.lineWidth = 1.5;
    liveCtx.strokeStyle = 'rgba(0,0,0,0.7)';
    liveCtx.stroke();
    liveCtx.restore();
  }
}

function requestFrame(): void {
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(renderLive);
}

function commit(element: DrawElement): void {
  history.execute(new AddElementCommand(element));
  drawElement(bakedCtx, element);
  api.didCanvasAction();
}

// ---- pointer input ----
function toPoint(e: PointerEvent): Point {
  // Mice report 0 (no button) or 0.5 (button down); treat both as "no pressure data".
  const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
  return [e.clientX, e.clientY, pressure];
}

function eraseAt(x: number, y: number): void {
  if (!erasing) return;
  let changed = false;
  for (const el of history.doc.elements) {
    if (!erasing.has(el.id) && hitTest(el, x, y, eraserRadius())) {
      erasing.add(el.id);
      changed = true;
    }
  }
  if (changed) rebake();
}

/** The eraser end of a stylus reports button 5. */
const isPenEraser = (e: PointerEvent) =>
  e.pointerType === 'pen' && (e.button === 5 || (e.buttons & 32) !== 0);

// Clicking the overlay activates it, and Windows then stacks it above the toolbar; let main
// lift the toolbar back (on press and again on release, after activation has happened).
live.addEventListener('pointerdown', () => api.overlayInteracted());
live.addEventListener('pointerup', () => api.overlayInteracted());

live.addEventListener('pointerdown', (e) => {
  const penEraser = isPenEraser(e);
  const partialErase = e.button === 2 && tool.tool === 'eraser';
  if (mode !== 'draw' || (e.button !== 0 && !penEraser && !partialErase)) return;
  // Stop the browser from treating pen/touch drags as gestures (scroll, press-and-hold, flicks).
  if (e.pointerType !== 'mouse') e.preventDefault();
  if (textAt) {
    commitText();
    return;
  }
  const [x, y] = [e.clientX, e.clientY];
  if (partialErase) {
    // Right-click erases only where the eraser passes; the cut is applied to the baked
    // layer live and committed as one undoable element.
    cutting = { id: newId(), kind: 'erase', points: [[x, y]], radius: eraserRadius() };
    drawErase(bakedCtx, cutting);
    live.setPointerCapture(e.pointerId);
    return;
  }
  if (penEraser) {
    // Flipping the stylus erases, whatever tool is selected.
    erasing = new Set();
    eraseAt(x, y);
    live.setPointerCapture(e.pointerId);
    return;
  }
  switch (tool.tool) {
    case 'pen':
    case 'highlighter':
      active = {
        id: newId(),
        kind: 'stroke',
        highlighter: tool.tool === 'highlighter',
        points: [toPoint(e)],
        color: tool.color,
        width: tool.width,
      };
      break;
    case 'line':
    case 'arrow':
    case 'rectangle':
    case 'ellipse':
      shapeStart = [x, y];
      active = {
        id: newId(),
        kind: tool.tool,
        x1: x,
        y1: y,
        x2: x,
        y2: y,
        color: tool.color,
        width: tool.width,
      };
      break;
    case 'eraser':
      erasing = new Set();
      eraseAt(x, y);
      break;
    case 'marker':
      commit({
        id: newId(),
        kind: 'marker',
        x,
        y,
        n: nextMarkerNumber(history.doc),
        radius: Math.round(11 + tool.width * 1.1),
        color: tool.color,
      });
      return;
    case 'text':
      // Stop the click from moving focus back to <body> (that would blur the editor).
      e.preventDefault();
      startText(x, y);
      return;
  }
  live.setPointerCapture(e.pointerId);
  requestFrame();
});

function updateShape(): void {
  if (!active || active.kind === 'stroke' || !shapeStart || !pointer) return;
  let [x2, y2] = pointer;
  if (shiftDown)
    [x2, y2] = constrainShape(active.kind as ShapeKind, shapeStart[0], shapeStart[1], x2, y2);
  active.x2 = x2;
  active.y2 = y2;
}

live.addEventListener('pointermove', (e) => {
  pointer = [e.clientX, e.clientY];
  shiftDown = e.shiftKey;
  if (active?.kind === 'stroke') {
    const events = e.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) active.points.push(toPoint(ev));
  } else if (active) {
    updateShape();
  } else if (erasing) {
    const events = e.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) eraseAt(ev.clientX, ev.clientY);
  } else if (cutting) {
    const from = cutting.points.length;
    const events = e.getCoalescedEvents?.() ?? [];
    for (const ev of events.length ? events : [e]) cutting.points.push([ev.clientX, ev.clientY]);
    drawErase(bakedCtx, cutting, from);
  }
  if (active || tool.tool === 'eraser') requestFrame();
});

live.addEventListener('pointerleave', () => {
  pointer = null;
  requestFrame();
});

function finishPointer(): void {
  if (active) {
    const element = active;
    active = null;
    shapeStart = null;
    const tiny =
      element.kind !== 'stroke' && Math.hypot(element.x2 - element.x1, element.y2 - element.y1) < 3;
    if (!tiny) commit(element);
    clearCtx(liveCtx);
  }
  if (cutting) {
    const cut = cutting;
    cutting = null;
    // Already applied to the baked layer while dragging; just record it.
    history.execute(new AddElementCommand(cut));
    api.didCanvasAction();
  }
  if (erasing) {
    const ids = erasing;
    erasing = null;
    if (ids.size > 0) {
      history.execute(new RemoveElementsCommand(ids));
      api.didCanvasAction();
    }
    rebake();
  }
  requestFrame();
}
live.addEventListener('pointerup', finishPointer);
live.addEventListener('pointercancel', finishPointer);
live.addEventListener('lostpointercapture', finishPointer);

// ---- text tool ----
function startText(x: number, y: number): void {
  const size = fontSizeForWidth(tool.width);
  textAt = [x, y - size / 2];
  editor.hidden = false;
  editor.value = '';
  editor.style.left = `${textAt[0]}px`;
  editor.style.top = `${textAt[1]}px`;
  editor.style.font = textFont(size);
  editor.style.setProperty('--text-color', tool.color);
  autosizeEditor();
  editor.focus();
  requestAnimationFrame(() => editor.focus());
}

function autosizeEditor(): void {
  const size = fontSizeForWidth(tool.width);
  const { w, h } = measureText(liveCtx, editor.value || ' ', size);
  editor.style.width = `${Math.ceil(w) + size}px`;
  editor.style.height = `${Math.ceil(h)}px`;
}

function commitText(): void {
  if (!textAt) return;
  const text = editor.value.replace(/\s+$/, '');
  const [x, y] = textAt;
  textAt = null;
  editor.hidden = true;
  editor.blur();
  if (!text) return;
  const fontSize = fontSizeForWidth(tool.width);
  const { w, h } = measureText(bakedCtx, text, fontSize);
  commit({ id: newId(), kind: 'text', x, y, text, fontSize, w, h, color: tool.color });
}

function cancelText(): void {
  textAt = null;
  editor.hidden = true;
  editor.blur();
}

editor.addEventListener('input', autosizeEditor);
editor.addEventListener('keydown', (e) => {
  e.stopPropagation(); // typing must never trigger tool shortcuts
  if (e.key === 'Escape') {
    e.preventDefault();
    cancelText();
  } else if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    commitText();
  }
});
editor.addEventListener('blur', () => {
  if (textAt) commitText();
});

// ---- keyboard (only reaches us while the overlay is focused, i.e. draw mode) ----
window.addEventListener('keydown', (e) => {
  shiftDown = e.shiftKey;
  if (active) {
    updateShape();
    requestFrame();
  }
  const accel = keyEventToAccelerator(e, api.platform);
  if (!accel) return;
  const action = keyMap.get(normalizeAccelerator(accel, api.platform));
  if (action) {
    e.preventDefault();
    api.runAction(action);
    return;
  }
  // 1–8 pick a preset color unless the user bound those keys to something else.
  if (/^[1-8]$/.test(accel)) {
    const color = PRESET_COLORS[Number(accel) - 1];
    if (color) api.setTool({ color });
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => {
  shiftDown = e.shiftKey;
  if (active) {
    updateShape();
    requestFrame();
  }
});

// ---- state from main ----
function applyMode(next: DrawMode): void {
  mode = next;
  document.body.classList.toggle('drawing', mode === 'draw');
  if (mode !== 'draw') {
    if (textAt) commitText();
    finishPointer();
    pointer = null;
  }
  requestFrame();
}

function applyTool(next: ToolState): void {
  if (next.tool !== tool.tool && textAt) commitText();
  tool = next;
  document.body.style.setProperty('--frame-color', tool.color);
  for (const c of [...document.body.classList])
    if (c.startsWith('tool-')) document.body.classList.remove(c);
  document.body.classList.add(`tool-${tool.tool}`);
  const cursor = drawCursor(tool);
  if (cursor) document.body.style.setProperty('--draw-cursor', cursor);
  else document.body.style.removeProperty('--draw-cursor');
  if (textAt) {
    editor.style.font = textFont(fontSizeForWidth(tool.width));
    editor.style.setProperty('--text-color', tool.color);
    autosizeEditor();
  }
  requestFrame();
}

function applyBoard(board: BoardMode): void {
  document.body.classList.remove('board-white', 'board-black');
  if (board !== 'off') document.body.classList.add(`board-${board}`);
}

function applyShortcuts(map: ShortcutMap): void {
  keyMap = new Map();
  for (const [action, binding] of Object.entries(map) as [ActionId, { key: string }][]) {
    if (binding.key) keyMap.set(normalizeAccelerator(binding.key, api.platform), action);
  }
}

api.onModeChanged(applyMode);
api.onToolChanged(applyTool);
api.onBoardChanged(applyBoard);
api.onShortcutsChanged((s) => applyShortcuts(s.map));
api.onCanvasCommand((command) => {
  if (textAt) commitText();
  finishPointer();
  if (command === 'undo') history.undo();
  else if (command === 'redo') history.redo();
  else if (command === 'clear') {
    if (history.doc.elements.length === 0) return;
    history.execute(new ClearCommand());
    api.didCanvasAction();
  }
  rebake();
});

applyShortcuts(DEFAULT_SHORTCUTS);
void api.getTool().then(applyTool);
void api.getMode().then(applyMode);
void api.getBoard().then(applyBoard);
void api.getShortcuts().then((s) => applyShortcuts(s.map));
window.addEventListener('resize', resize);
// Pen barrel button / press-and-hold would open a context menu.
window.addEventListener('contextmenu', (e) => e.preventDefault());
resize();

// Read-only hook for end-to-end tests.
(window as unknown as { __marklyOverlay: unknown }).__marklyOverlay = {
  elementCount: () => history.doc.elements.length,
  kinds: () => history.doc.elements.map((e) => e.kind),
  strokes: () =>
    history.doc.elements.flatMap((e) =>
      e.kind === 'stroke' ? [{ points: e.points.length, pressure: e.points.map((p) => p[2]) }] : [],
    ),
  touchAction: () => getComputedStyle(live).touchAction,
  cursor: () => getComputedStyle(document.body).cursor,
  /** Alpha (0–255) of the baked layer at a CSS-pixel position. */
  alphaAt: (x: number, y: number) => {
    const dpr = window.devicePixelRatio || 1;
    return bakedCtx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data[3];
  },
};
