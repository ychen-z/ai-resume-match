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
const renderWeights = (el, data) => {
  el.innerHTML = "";
  KNOWN_SKILLS.forEach((s) => {
    const d = document.createElement("div");
    const lab = document.createElement("label");
    lab.textContent = s;
    const inp = document.createElement("input");
    inp.type = "number";
    inp.step = "0.1";
    inp.min = "0";
    inp.max = "5";
    inp.value = data[s] || 1;
    d.appendChild(lab);
    d.appendChild(inp);
    el.appendChild(d);
  });
};
const renderBoost = (el, data) => {
  el.innerHTML = "";
  KNOWN_SKILLS.forEach((s) => {
    const d = document.createElement("div");
    const lab = document.createElement("label");
    lab.textContent = s;
    const inp = document.createElement("input");
    inp.type = "number";
    inp.step = "0.1";
    inp.min = "0";
    inp.max = "1";
    inp.value = data[s] || 0;
    d.appendChild(lab);
    d.appendChild(inp);
    el.appendChild(d);
  });
};
const load = async () => {
  const cfg = await chrome.storage.sync.get(["rules", "DEEPSEEK_KEY"]);
  const rules = cfg.rules || {
    skillWeights: {},
    prefer985211: false,
    skillBoost: {},
    thresholds: { skill: 0.6, experience: 0.5, education: 0.5 },
  };
  document.getElementById("prefer985211").checked = !!rules.prefer985211;
  document.getElementById("thr-skill").value = rules.thresholds.skill;
  document.getElementById("thr-exp").value = rules.thresholds.experience;
  document.getElementById("thr-edu").value = rules.thresholds.education;
  document.getElementById("deepseek").value = cfg.DEEPSEEK_KEY || "";
  renderWeights(
    document.getElementById("skillWeights"),
    rules.skillWeights || {}
  );
  renderBoost(document.getElementById("skillBoost"), rules.skillBoost || {});
};
const save = async () => {
  const prefer = document.getElementById("prefer985211").checked;
  const thr = {
    skill: parseFloat(document.getElementById("thr-skill").value || "0.6"),
    experience: parseFloat(document.getElementById("thr-exp").value || "0.5"),
    education: parseFloat(document.getElementById("thr-edu").value || "0.5"),
  };
  const wInputs = Array.from(document.querySelectorAll("#skillWeights input"));
  const bInputs = Array.from(document.querySelectorAll("#skillBoost input"));
  const weights = {};
  const boost = {};
  KNOWN_SKILLS.forEach((s, i) => {
    weights[s] = parseFloat(wInputs[i].value || "1");
    boost[s] = parseFloat(bInputs[i].value || "0");
  });
  const rules = {
    prefer985211: prefer,
    thresholds: thr,
    skillWeights: weights,
    skillBoost: boost,
  };
  const key = document.getElementById("deepseek").value || "";
  await chrome.storage.sync.set({ rules, DEEPSEEK_KEY: key });
  alert("已保存");
};
document.getElementById("save").addEventListener("click", save);
load();
