const getPageText = () => {
  const sel = ["article", "main", "section", "div", "body"];
  let s = "";
  sel.forEach((q) => {
    const el = document.querySelector(q);
    if (el) s += "\n" + el.innerText;
  });
  return s;
};
const findAttachments = () => {
  const links = Array.from(document.querySelectorAll("a[href]"));
  return links
    .filter((a) => /\.(pdf|docx)$/i.test(a.href))
    .map((a) => ({ href: a.href, name: a.textContent || "" }));
};
const fmt = (v) => (Math.round(v * 1000) / 10).toFixed(1) + "%";
const ensureOverlay = () => {
  let box = document.getElementById("ai-resume-overlay");
  if (!box) {
    box = document.createElement("div");
    box.id = "ai-resume-overlay";
    box.className = "ai-resume-overlay";
    box.innerHTML =
      '<div class="header"><span>AI Resume评分</span><div class="drag-handle"></div></div><div class="content"><div class="overall" id="ai-overall">-</div><div class="grid"><div class="cell"><span>技能</span><b id="ai-skill">-</b></div><div class="cell"><span>经验</span><b id="ai-exp">-</b></div><div class="cell"><span>教育</span><b id="ai-edu">-</b></div><div class="cell"><span>模型</span><b id="ai-llm">-</b></div></div><div class="footer"><button id="ai-open-popup">详情</button><button id="ai-hide" class="secondary">隐藏</button></div></div>';
    document.documentElement.appendChild(box);
    const posKey = "ai_resume_overlay_pos_" + location.host;
    chrome.storage.local.get([posKey]).then((s) => {
      const p = s[posKey];
      if (p && typeof p.x === "number" && typeof p.y === "number") {
        box.style.left = p.x + "px";
        box.style.top = p.y + "px";
      }
    });
    let dragging = false;
    let sx = 0,
      sy = 0,
      bx = 0,
      by = 0;
    const header = box.querySelector(".header");
    header.addEventListener("mousedown", (e) => {
      dragging = true;
      sx = e.clientX;
      sy = e.clientY;
      const r = box.getBoundingClientRect();
      bx = r.left;
      by = r.top;
      e.preventDefault();
    });
    window.addEventListener("mousemove", (e) => {
      if (!dragging) return;
      const nx = bx + (e.clientX - sx);
      const ny = by + (e.clientY - sy);
      box.style.left = Math.max(0, Math.min(window.innerWidth - 20, nx)) + "px";
      box.style.top = Math.max(0, Math.min(window.innerHeight - 20, ny)) + "px";
    });
    window.addEventListener("mouseup", () => {
      if (!dragging) return;
      dragging = false;
      const r = box.getBoundingClientRect();
      const data = {};
      data[posKey] = { x: r.left, y: r.top };
      chrome.storage.local.set(data);
    });
    document.getElementById("ai-open-popup").addEventListener("click", () => {
      chrome.runtime.openOptionsPage();
    });
    document.getElementById("ai-hide").addEventListener("click", () => {
      box.style.display = "none";
    });
  }
  return box;
};
const renderOverlay = (item) => {
  const box = ensureOverlay();
  document.getElementById("ai-overall").textContent = fmt(item.scores.overall);
  document.getElementById("ai-skill").textContent = fmt(item.scores.skill);
  document.getElementById("ai-exp").textContent = fmt(item.scores.experience);
  document.getElementById("ai-edu").textContent = fmt(item.scores.education);
  document.getElementById("ai-llm").textContent =
    item.llm && item.llm.ok ? "DeepSeek" : "本地";
  ensureOverlay().style.display = "block";
};
const send = () => {
  const text = getPageText();
  const atts = findAttachments();
  chrome.runtime.sendMessage(
    { type: "analyze_resume", text, attachments: atts, url: location.href },
    (r) => {
      if (!r || !r.ok) return;
      const evt = new CustomEvent("ai_resume_scores", { detail: r.item });
      window.dispatchEvent(evt);
      renderOverlay(r.item);
    }
  );
};
const debounce = (fn, ms) => {
  let t;
  return () => {
    clearTimeout(t);
    t = setTimeout(fn, ms);
  };
};
const init = () => {
  send();
};
document.addEventListener("readystatechange", debounce(init, 500));
window.addEventListener("load", debounce(init, 500));
window.addEventListener("ai_resume_scores", (e) => {
  if (e && e.detail) renderOverlay(e.detail);
});
