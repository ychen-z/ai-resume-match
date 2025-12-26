const fmt = (v) => (Math.round(v * 1000) / 10).toFixed(1) + "%";
const drawRadar = (ctx, scores) => {
  const w = ctx.canvas.width,
    h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2,
    cy = h / 2,
    r = Math.min(w, h) / 2 - 20;
  const axes = ["技能", "经验", "教育", "总体"];
  const vals = [
    scores.skill,
    scores.experience,
    scores.education,
    scores.overall,
  ];
  const pts = axes.map((_, i) => {
    const a = ((Math.PI * 2) / axes.length) * i - Math.PI / 2;
    return {
      x: cx + Math.cos(a) * r * vals[i],
      y: cy + Math.sin(a) * r * vals[i],
    };
  });
  ctx.strokeStyle = "#ddd";
  ctx.fillStyle = "#f0f0f0";
  ctx.beginPath();
  for (let i = 0; i < axes.length; i++) {
    const a = ((Math.PI * 2) / axes.length) * i - Math.PI / 2;
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.stroke();
  ctx.strokeStyle = "#1677ff";
  ctx.fillStyle = "rgba(22,119,255,0.2)";
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#333";
  axes.forEach((label, i) => {
    const a = ((Math.PI * 2) / axes.length) * i - Math.PI / 2;
    const lx = cx + Math.cos(a) * (r + 12);
    const ly = cy + Math.sin(a) * (r + 12);
    ctx.fillText(label, lx - 10, ly);
  });
};
const render = (item) => {
  const s = item.scores;
  document.getElementById("score-overall").textContent = fmt(s.overall);
  document.getElementById("score-skill").textContent = fmt(s.skill);
  document.getElementById("score-exp").textContent = fmt(s.experience);
  document.getElementById("score-edu").textContent = fmt(s.education);
  const ctx = document.getElementById("radar").getContext("2d");
  drawRadar(ctx, s);
  const report = [];
  report.push("URL: " + item.url);
  report.push("技能: " + item.model.skills.join(", "));
  report.push(
    "教育: " +
      item.model.education
        .map((e) => `${e.school} ${e.degree} ${e.time}`)
        .join("; ")
  );
  report.push(
    "经验: " +
      item.model.experience
        .map((e) => `${e.company} ${e.role} ${e.time}`)
        .join("; ")
  );
  if (item.llm && item.llm.ok) report.push("LLM: " + item.llm.content);
  document.getElementById("report").textContent = report.join("\n\n");
};
const loadLatest = async () => {
  const h = (await chrome.storage.local.get(["history"]))?.history || [];
  if (h.length) render(h[0]);
};
document.getElementById("export").addEventListener("click", () => {
  window.print();
});
document.getElementById("openOptions").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});
document.getElementById("openHistory").addEventListener("click", async () => {
  const h = (await chrome.storage.local.get(["history"]))?.history || [];
  const lines = h
    .slice(0, 10)
    .map((i) => new Date(i.time).toLocaleString() + " " + (i.url || ""));
  alert(lines.join("\n"));
});
loadLatest();
