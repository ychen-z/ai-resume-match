const DEFAULT_RULES = {
  skillWeights: {},
  prefer985211: false,
  skillBoost: {},
  thresholds: { skill: 0.6, experience: 0.5, education: 0.5 },
};
const KNOWN_SKILLS = [
  "JavaScript",
  "TypeScript",
  "React",
  "Vue",
  "Angular",
  "Node",
  "Python",
  "Java",
  "Go",
  "Rust",
  "SQL",
  "NoSQL",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Redis",
  "GraphQL",
  "REST",
  "HTML",
  "CSS",
];
const normalizeText = (t) =>
  t
    .replace(/\u00A0/g, " ")
    .replace(/[\t\r]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
const detectEducation = (t) => {
  const res = [];
  const re = /(本科|学士|硕士|研究生|博士|PhD|Master|Bachelor)[^\n]{0,80}/gi;
  const lineRe = /(\d{4}[\.|年]\d{1,2}[\.|月]|\d{4})[^\n]{0,40}/g;
  const uniRe = /([\u4e00-\u9fa5A-Za-z\s]{2,})(大学|University|学院)/g;
  const lines = t.split(/\n|。|；/);
  lines.forEach((l) => {
    const u = l.match(uniRe);
    const d = l.match(lineRe);
    const e = l.match(re);
    if (u || e)
      res.push({
        school: u ? u[0] : "",
        degree: e ? e[0] : "",
        time: d ? d[0] : "",
        major: "",
      });
  });
  return res;
};
const detectExperience = (t) => {
  const res = [];
  const blocks = t.split(/\n{2,}/);
  blocks.forEach((b) => {
    const company =
      (b.match(
        /([\u4e00-\u9fa5A-Za-z0-9&\-\.]{2,})\s*(有限公司|公司|Inc\.|LLC|Co\.|Corporation)?/
      ) || [])[0] || "";
    const role =
      (b.match(
        /(工程师|开发|后端|前端|全栈|产品|设计|运营|Manager|Engineer|Developer|Lead)/
      ) || [])[0] || "";
    const time =
      (b.match(
        /(\d{4}[\.|年]\d{1,2}[\.|月]?\s*[-~至]\s*\d{4}[\.|年]\d{1,2}[\.|月]?|\d{4}[\.|年]\d{1,2}[\.|月]?\s*[-~至]\s*今)/
      ) || [])[0] || "";
    if (role || time) res.push({ company, role, time, desc: b.slice(0, 300) });
  });
  return res;
};
const detectSkills = (t) => {
  const found = new Set();
  KNOWN_SKILLS.forEach((s) => {
    if (new RegExp(`(^|[^A-Za-z])${s}([^A-Za-z]|$)`, "i").test(t)) found.add(s);
  });
  return Array.from(found);
};
const toVector = (skills, weights) => {
  const v = {};
  skills.forEach((s) => {
    v[s] = weights && weights[s] ? weights[s] : 1;
  });
  return v;
};
const scoreSkills = (skills, rules) => {
  const v = toVector(skills, rules.skillWeights);
  const base = Object.values(v).reduce((a, b) => a + b, 0);
  const boostKeys = Object.keys(rules.skillBoost || {});
  const boost = skills.reduce(
    (a, s) => a + (boostKeys.includes(s) ? rules.skillBoost[s] || 0 : 0),
    0
  );
  return Math.min(1, (base + boost) / Math.max(1, skills.length * 1.5));
};
const scoreExperience = (exps) => {
  const totalYears = exps
    .map((e) => {
      const m = e.time.match(/(\d{4}).*?(\d{4}|今)/);
      if (!m) return 0;
      const start = parseInt(m[1]);
      const end = m[2] === "今" ? new Date().getFullYear() : parseInt(m[2]);
      return Math.max(0, end - start);
    })
    .reduce((a, b) => a + b, 0);
  return Math.min(1, totalYears / 8);
};
const scoreEducation = (eds, rules) => {
  if (!eds.length) return 0;
  const degScore = eds.some((e) => /(硕士|博士|Master|PhD)/.test(e.degree))
    ? 1
    : eds.some((e) => /(本科|学士|Bachelor)/.test(e.degree))
    ? 0.7
    : 0.5;
  const prefer = rules.prefer985211
    ? eds.some((e) =>
        /(清华|北大|复旦|上海交通|浙江大学|中国科学技术大学|南京大学)/.test(
          e.school
        )
      )
      ? 0.2
      : 0
    : 0;
  return Math.min(1, degScore + prefer);
};
const computeScores = (model, rules) => {
  const s = scoreSkills(model.skills, rules);
  const e = scoreExperience(model.experience);
  const ed = scoreEducation(model.education, rules);
  const overall = Math.min(1, s * 0.5 + e * 0.3 + ed * 0.2);
  return { skill: s, experience: e, education: ed, overall };
};
const callLLM = async (text, key) => {
  if (!key) return { ok: false, reason: "no_key" };
  const body = {
    model: "deepseek-chat",
    messages: [
      {
        role: "user",
        content:
          "分析以下简历并提取关键优势与风险，输出JSON: " + text.slice(0, 6000),
      },
    ],
  };
  const r = await fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + key,
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) return { ok: false, reason: "http_" + r.status };
  const j = await r.json();
  const c =
    (j.choices &&
      j.choices[0] &&
      j.choices[0].message &&
      j.choices[0].message.content) ||
    "";
  return { ok: true, content: c };
};
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "analyze_resume") {
    (async () => {
      const raw = normalizeText(msg.text || "");
      const education = detectEducation(raw);
      const experience = detectExperience(raw);
      const skills = detectSkills(raw);
      const model = { education, experience, skills, projects: [] };
      const cfg = await chrome.storage.sync.get(["rules", "DEEPSEEK_KEY"]);
      const rules = Object.assign({}, DEFAULT_RULES, cfg.rules || {});
      const scores = computeScores(model, rules);
      let llm = null;
      try {
        llm = await callLLM(raw, cfg.DEEPSEEK_KEY);
      } catch (e) {
        llm = { ok: false, reason: "error" };
      }
      const item = { url: msg.url || "", time: Date.now(), model, scores, llm };
      const history =
        (await chrome.storage.local.get(["history"]))?.history || [];
      history.unshift(item);
      await chrome.storage.local.set({ history });
      sendResponse({ ok: true, item });
    })();
    return true;
  }
});
