const API_URL = "https://mental-health-score-check-wc8m.onrender.com/predict";
// Set to the top of your target scale (e.g. 10) once you have confirmed it in your dataset.
const SCORE_MAX = null;

// [API key, label, icon, help, options or [min, max, step]]
const STEPS = [
  { title: "Personal information", fields: [
    ["Age", "Age", "cake-candles", "In years", [10, 100, 1]],
    ["Gender", "Gender", "user", "Select one", ["Male", "Female"]],
    ["Country", "Country", "earth-asia", "Where you live", ["India","USA","Canada","Australia","UK","Germany","Mexico","Turkey","France","Other"]],
    ["Academic_Level", "Academic level", "graduation-cap", "Your current level", ["High School","Undergraduate","Graduate","Postgraduate"]]
  ]},
  { title: "Digital lifestyle", fields: [
    ["Most_Used_Platform", "Most used platform", "hashtag", "Where you spend the most time", ["Facebook","LinkedIn","Instagram","Snapchat","Twitter","YouTube","TikTok","LINE","KakaoTalk","VKontakte","WhatsApp","WeChat"]],
    ["Purpose_Of_Use", "Purpose of use", "bullseye", "Your main reason", ["Networking","Education","Entertainment","News"]],
    ["Avg_Daily_Usage_Hours", "Daily usage hours", "clock", "Average hours a day", [0.1, 24, 0.1]],
    ["Daily_Unlocks", "Daily unlocks", "unlock", "Times you unlock your phone a day", [1, 1000, 1]]
  ]},
  { title: "Health and lifestyle", fields: [
    ["Study_Hours", "Study hours", "book-open", "Per day, at least 0.1", [0.1, 24, 0.1]],
    ["Physical_Activity_Hours", "Physical activity hours", "person-running", "Per day, at least 0.1", [0.1, 24, 0.1]],
    ["Sleep_Hours_Per_Night", "Sleep hours per night", "moon", "A typical night", [0.1, 24, 0.1]],
    ["Stress_Level", "Stress level", "heart-pulse", "How you usually feel", ["Low","Medium","High","Very High"]]
  ]}
];

const $ = id => document.getElementById(id);
const form = $("form");
let current = 0;

function fieldHTML([key, label, icon, help, rule]) {
  const title = `<i class="fa-solid fa-${icon}"></i>${label}`;
  const extra = `<small>${help}</small>`;
  const error = `<p class="err" id="err-${key}" role="alert"></p>`;
  if (typeof rule[0] === "number") {
    const [min, max, step] = rule;
    return `<div class="field"><label for="${key}">${title}</label>${extra}<input type="number" id="${key}" name="${key}" min="${min}" max="${max}" step="${step}">${error}</div>`;
  }
  if (rule.length > 4) {
    return `<div class="field"><label for="${key}">${title}</label>${extra}<select id="${key}" name="${key}"><option value="">Choose…</option>${rule.map(o => `<option>${o}</option>`).join("")}</select>${error}</div>`;
  }
  return `<fieldset class="field"><legend>${title}</legend>${extra}<div class="chips">${rule.map(o => `<label><input type="radio" name="${key}" value="${o}"><span>${o}</span></label>`).join("")}</div>${error}</fieldset>`;
}

$("steps").innerHTML = STEPS.map(s => `<div class="step"><h2>${s.title}</h2><div class="grid">${s.fields.map(fieldHTML).join("")}</div></div>`).join("");

function showView(id) {
  ["home", "assess", "results"].forEach(v => $(v).hidden = v !== id);
  window.scrollTo(0, 0);
}

function showStep(n) {
  current = n;
  document.querySelectorAll(".step").forEach((el, i) => el.hidden = i !== n);
  $("stepText").textContent = `Step ${n + 1} of ${STEPS.length}`;
  $("bar").style.width = `${(n + 1) / STEPS.length * 100}%`;
  $("prev").textContent = n ? "Previous" : "Back to home";
  $("next").textContent = n === STEPS.length - 1 ? "Get my score" : "Next";
  $("apiError").hidden = true;
}

function validateStep(n) {
  let valid = true;
  for (const [key, , , , rule] of STEPS[n].fields) {
    const value = new FormData(form).get(key) || "";
    let message = value ? "" : "Please fill in this field.";
    if (value && typeof rule[0] === "number") {
      const [min, max, step] = rule;
      const num = Number(value);
      if (num < min || num > max) message = `Enter a value from ${min} to ${max}.`;
      else if (step === 1 && !Number.isInteger(num)) message = "Enter a whole number.";
    }
    $(`err-${key}`).textContent = message;
    if (message) valid = false;
  }
  return valid;
}

function getPayload() {
  const data = new FormData(form);
  return Object.fromEntries(STEPS.flatMap(s => s.fields).map(([key, , , , rule]) =>
    [key, typeof rule[0] === "number" ? Number(data.get(key)) : data.get(key)]));
}

async function predict(payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!res.ok) throw new Error(res.status === 422 ? "The server rejected some values. Please check your answers." : `The server returned an error (${res.status}). Check the FastAPI terminal.`);
    const score = (await res.json()).predicted_mental_health_score;
    if (typeof score !== "number") throw new Error("The server response did not include a score.");
    return score;
  } catch (err) {
    if (err.name === "AbortError") throw new Error("The server took too long to respond. Please try again.");
    if (err instanceof TypeError) throw new Error("Cannot reach the server. Make sure FastAPI is running at http://127.0.0.1:8000.");
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function setLoading(on) {
  $("loader").hidden = !on;
  $("prev").disabled = $("next").disabled = on;
}

function renderResults(score, p) {
  $("score").textContent = score;
  $("scale").textContent = SCORE_MAX ? `out of ${SCORE_MAX}` : "predicted score";
  $("summary").textContent = `The model predicted a score of ${score} from the answers you gave. It is an estimate to support reflection, not an assessment of your health.`;
  const items = [
    ["moon", "Sleep", `${p.Sleep_Hours_Per_Night} h a night`],
    ["book-open", "Study", `${p.Study_Hours} h a day`],
    ["person-running", "Activity", `${p.Physical_Activity_Hours} h a day`],
    ["heart-pulse", "Stress", p.Stress_Level],
    ["mobile-screen", "Social media", `${p.Avg_Daily_Usage_Hours} h a day, mostly ${p.Most_Used_Platform}`]
  ];
  $("life").innerHTML = items.map(([i, t, v]) => `<article><i class="fa-solid fa-${i}"></i><h3>${t}</h3><p>${v}</p></article>`).join("");
  showView("results");
  // Without a confirmed scale the ring fills completely and shows no proportion.
  const fill = SCORE_MAX ? Math.min(score / SCORE_MAX, 1) * 100 : 100;
  $("arc").style.strokeDashoffset = 100;
  setTimeout(() => $("arc").style.strokeDashoffset = 100 - fill, 50);
}

form.addEventListener("submit", async e => {
  e.preventDefault();
  if (!validateStep(current)) return;
  if (current < STEPS.length - 1) return showStep(current + 1);
  const payload = getPayload();
  $("apiError").hidden = true;
  setLoading(true);
  try {
    renderResults(await predict(payload), payload);
  } catch (err) {
    $("apiError").textContent = err.message;
    $("apiError").hidden = false;
  } finally {
    setLoading(false);
  }
});

$("start").onclick = () => { showView("assess"); showStep(0); };
$("prev").onclick = () => current ? showStep(current - 1) : showView("home");
$("again").onclick = () => { form.reset(); showView("assess"); showStep(0); };
$("print").onclick = () => window.print();