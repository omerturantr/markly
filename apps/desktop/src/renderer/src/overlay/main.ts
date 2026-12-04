import { DEFAULT_TOOL_STATE, PRESET_COLORS, type DrawMode, type ToolState } from '@markly/shared';
import {
  AddElementCommand,
  ClearCommand,
  History,
  newId,
  type Point,
  type StrokeElement,
} from '../drawing/model';
import { drawElement, drawStroke } from '../drawing/render';
import './overlay.css';

const api = window.markly;
const baked = document.getElementById('baked') as HTMLCanvasElement;
const live = document.getElementById('live') as HTMLCanvasElement;
const bakedCtx = baked.getContext('2d') as CanvasRenderingContext2D;
const liveCtx = live.getContext('2d') as CanvasRenderingContext2D;

const history = new History();
let mode: DrawMode = 'click-through';
let tool: ToolState = { ...DEFAULT_TOOL_STATE };
let active: StrokeElement | null = null;
let frameRequested = false;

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

/** Redraw every finished element onto the baked layer (only on undo/redo/clear/resize). */
function rebake(): void {
  clearCtx(bakedCtx);
  for (const el of history.doc.elements) drawElement(bakedCtx, el);
}

/** Only the in-progress stroke is redrawn per frame. */
function renderLive(): void {
  frameRequested = false;
  clearCtx(liveCtx);
  if (active) drawStroke(liveCtx, active, false);
}

function requestFrame(): void {
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(renderLive);
}

// ---- pointer input ----
function toPoint(e: PointerEvent): Point {
  // Mice report 0 (no button) or 0.5 (button down); treat both as "no pressure data".
  const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5;
  return [e.clientX, e.clientY, pressure];
}

live.addEventListener('pointerdown', (e) => {
  if (mode !== 'draw' || e.button !== 0) return;
  live.setPointerCapture(e.pointerId);
  active = {
    id: newId(),
    kind: 'stroke',
    points: [toPoint(e)],
    color: tool.color,
    width: tool.width,
  };
  requestFrame();
});

live.addEventListener('pointermove', (e) => {
  if (!active) return;
  const events = e.getCoalescedEvents?.() ?? [e];
  for (const ev of events.length ? events : [e]) active.points.push(toPoint(ev));
  requestFrame();
});

function finishStroke(): void {
  if (!active) return;
  const element = active;
  active = null;
  history.execute(new AddElementCommand(element));
  drawElement(bakedCtx, element);
  clearCtx(liveCtx);
  api.didCanvasAction();
}
live.addEventListener('pointerup', finishStroke);
live.addEventListener('pointercancel', finishStroke);
live.addEventListener('lostpointercapture', finishStroke);

// ---- keyboard (only reaches us while the overlay is focused, i.e. draw mode) ----
window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (key === 'escape') {
    void api.setMode('click-through');
  } else if (mod && key === 'z' && !e.shiftKey) {
    api.requestCanvas('undo');
  } else if (mod && (key === 'y' || (key === 'z' && e.shiftKey))) {
    api.requestCanvas('redo');
  } else if (!mod && /^[1-8]$/.test(e.key)) {
    const color = PRESET_COLORS[Number(e.key) - 1];
    if (color) api.setTool({ color });
  } else {
    return;
  }
  e.preventDefault();
});

// ---- state from main ----
function applyMode(next: DrawMode): void {
  mode = next;
  document.body.classList.toggle('drawing', mode === 'draw');
  if (mode !== 'draw') finishStroke();
}

function applyTool(next: ToolState): void {
  tool = next;
  document.body.style.setProperty('--frame-color', tool.color);
}

api.onModeChanged(applyMode);
api.onToolChanged(applyTool);
api.onCanvasCommand((command) => {
  finishStroke();
  if (command === 'undo') history.undo();
  else if (command === 'redo') history.redo();
  else if (command === 'clear') {
    if (history.doc.elements.length === 0) return;
    history.execute(new ClearCommand());
    api.didCanvasAction();
  }
  rebake();
});

void api.getTool().then(applyTool);
void api.getMode().then(applyMode);
window.addEventListener('resize', resize);
resize();

// Read-only hook for end-to-end tests.
(window as unknown as { __marklyOverlay: unknown }).__marklyOverlay = {
  elementCount: () => history.doc.elements.length,
};
