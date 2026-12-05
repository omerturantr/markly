/** Neutral sample content shown "behind" Markly in the Store screenshots. */
const base = `
  *{box-sizing:border-box} body{margin:0;width:1920px;height:1080px;font-family:'Segoe UI',system-ui,sans-serif;overflow:hidden}
`;

export const lessonSlide = `<!doctype html><html><head><style>${base}
  body{background:linear-gradient(160deg,#eef6ff,#f8fbff 60%);color:#0f172a}
  h1{position:absolute;left:140px;top:110px;margin:0;font-size:84px;letter-spacing:-1px}
  p.sub{position:absolute;left:144px;top:225px;margin:0;font-size:30px;color:#475569}
  .stage{position:absolute;width:330px;height:150px;border-radius:24px;background:#fff;box-shadow:0 10px 30px rgba(15,23,42,.08);
    display:grid;place-content:center;text-align:center;font-size:34px;font-weight:600}
  .stage small{display:block;font-size:22px;font-weight:400;color:#64748b;margin-top:6px}
  .sun{position:absolute;right:170px;top:100px;width:170px;height:170px;border-radius:50%;background:radial-gradient(#fde68a,#f59e0b)}
  .sea{position:absolute;left:0;right:0;bottom:0;height:150px;background:linear-gradient(#93c5fd,#3b82f6)}
</style></head><body>
  <h1>The Water Cycle</h1><p class="sub">Biology · Lesson 4</p><div class="sun"></div>
  <div class="stage" style="left:230px;top:420px">Evaporation<small>water → vapour</small></div>
  <div class="stage" style="left:800px;top:330px">Condensation<small>clouds form</small></div>
  <div class="stage" style="left:1370px;top:420px">Precipitation<small>rain, snow</small></div>
  <div class="stage" style="left:800px;top:640px">Collection<small>rivers, oceans</small></div>
  <div class="sea"></div>
</body></html>`;

export const dashboard = `<!doctype html><html><head><style>${base}
  body{background:#0b1020;color:#e2e8f0}
  .card{position:absolute;left:120px;top:110px;width:1680px;height:860px;border-radius:28px;background:#121a33;padding:56px 64px}
  h2{margin:0;font-size:46px} .muted{color:#94a3b8;font-size:24px;margin-top:8px}
  .bars{position:absolute;left:120px;right:120px;bottom:110px;height:520px;display:flex;align-items:flex-end;gap:36px}
  .bar{flex:1;border-radius:14px 14px 4px 4px;background:linear-gradient(#60a5fa,#2563eb);position:relative}
  .bar span{position:absolute;bottom:-44px;left:0;right:0;text-align:center;color:#94a3b8;font-size:22px}
  .kpi{position:absolute;right:64px;top:56px;text-align:right} .kpi b{font-size:56px;display:block}
</style></head><body><div class="card">
  <h2>Monthly active users</h2><div class="muted">Product analytics · 2026</div>
  <div class="kpi"><b>48.2k</b><span class="muted">this month</span></div>
  <div class="bars">
    ${[34, 38, 41, 40, 45, 47, 52, 58, 80, 86, 90, 96]
      .map(
        (h, i) =>
          `<div class="bar" style="height:${h}%"><span>${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i]}</span></div>`,
      )
      .join('')}
  </div></div></body></html>`;

export const desktop = `<!doctype html><html><head><style>${base}
  body{background:radial-gradient(circle at 30% 20%,#334155,#0f172a 70%)}
</style></head><body></body></html>`;
