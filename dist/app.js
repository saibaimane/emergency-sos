const storageKey = "emergency-sos-practice-v1";
const categories = {
  general: "General emergency",
  injury: "Injury",
  breathing: "Breathing difficulty",
  other: "Other"
};
const stages = {
  waiting: { title: "SOS sent", event: "Requester sent SOS" },
  accepted: { title: "Hospital preparing help", event: "Hospital accepted request" },
  ready: { title: "Hospital help is ready", event: "Hospital marked help ready" },
  complete: { title: "Request complete", event: "Hospital completed the request" }
};
const nextStage = { waiting: "accepted", accepted: "ready", ready: "complete" };
const stageMessages = {
  waiting: ["Waiting for Riverside Hospital to accept the request.", "Review the pickup and accept the incoming request."],
  accepted: ["Riverside Hospital accepted your request and is preparing help.", "Mark help ready when the practice team is prepared."],
  ready: ["Riverside Hospital marked help ready for the practice request.", "Complete the request to close this practice handoff."],
  complete: ["Riverside Hospital closed the practice request.", "The practice handoff is complete."]
};
const hospitalActions = { waiting: "Accept request", accepted: "Mark help ready", ready: "Complete request" };

const screen = document.querySelector("#screen");
const context = document.querySelector("#context");
const dispatch = document.querySelector("#dispatch");
const announcement = document.querySelector("#announcement");
const reset = document.querySelector('[data-action="reset"]');
const installButton = document.querySelector("#install-app");
const timeFormat = new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit", second: "2-digit" });

let incident = null;
let syncTimer;
let requestPending = false;

async function syncIncident() {
  if (!navigator.onLine || requestPending) return;
  try {
    const response = await fetch("/api/sos", { cache: "no-store" });
    if (!response.ok) throw new Error("Request sync failed");
    const payload = await response.json();
    if (JSON.stringify(payload.incident) !== JSON.stringify(incident)) {
      incident = payload.incident;
      render();
    }
    announcement.textContent = payload.incident ? stages[payload.incident.stage].title : "";
  } catch {
    announcement.textContent = "Could not sync with the hospital. Check your connection.";
  }
}

async function updateIncident(method, body) {
  requestPending = true;
  try {
    const response = await fetch("/api/sos", {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined
    });
    if (!response.ok) throw new Error("Request could not be saved");
    incident = (await response.json()).incident;
    render(true);
  } catch {
    announcement.textContent = "Could not save this update. Check your connection and retry.";
    window.setTimeout(syncIncident, 500);
  } finally {
    requestPending = false;
  }
}

function choicePage() {
  return `
    <h1 tabindex="-1">Choose your role</h1>
    <p class="intro">Send a practice SOS, then switch roles to see how the hospital responds.</p>
    <div class="role-links">
      <a class="role-link" href="#requester"><strong>I'm requesting help</strong><span>Send an SOS and follow its status.</span></a>
      <a class="role-link" href="#hospital"><strong>I'm helping from a hospital</strong><span>Accept the request and prepare help.</span></a>
    </div>`;
}

function requesterPage() {
  return `
    <h1 tabindex="-1">Request emergency help</h1>
    <p class="intro">Send an SOS to Riverside Hospital using the demo pickup point.</p>
    <form id="sos-form">
      <label class="field-label" for="category">Emergency type</label>
      <select id="category" name="category">
        ${Object.entries(categories).map(([id, label]) => `<option value="${id}">${label}</option>`).join("")}
      </select>
      <button class="button sos" type="submit">Send SOS</button>
    </form>`;
}

function activePage(hospital) {
  const { stage } = incident;
  const action = hospital && Object.hasOwn(hospitalActions, stage)
    ? `<button class="button" type="button" data-action="advance" data-stage="${stage}">${hospitalActions[stage]}</button>`
    : "";
  const nextRequest = !hospital && stage === "complete"
    ? '<button class="button" type="button" data-action="reset">Start another request</button>'
    : "";
  return `
    <h1 tabindex="-1">${stages[stage].title}</h1>
    <p class="intro">${stageMessages[stage][hospital ? 1 : 0]}</p>
    ${action}${nextRequest}`;
}

function requestHistory() {
  const events = incident.events.map(({ stage, at }) => {
    const date = new Date(at);
    return `<li><strong>${stages[stage].event}</strong><time datetime="${date.toISOString()}">${timeFormat.format(date)}</time></li>`;
  }).join("");
  return `
    <section class="card" aria-labelledby="timeline-title">
      <h2 id="timeline-title">Request history</h2>
      <ol class="timeline">${events}</ol>
    </section>`;
}

function render(focusHeading = false) {
  const hash = location.hash.slice(1);
  const view = ["requester", "hospital"].includes(hash) ? hash : "choose";
  const hospital = view === "hospital";
  context.hidden = view === "choose";
  reset.hidden = view === "choose";

  let content = choicePage();
  if (view !== "choose") {
    if (incident) content = activePage(hospital);
    else if (hospital) content = `
      <h1 tabindex="-1">Riverside Hospital</h1>
      <p class="intro">Waiting for an SOS. Open the requester page to send a practice request.</p>
      <a class="button secondary" href="#requester">Open requester</a>`;
    else content = requesterPage();
  }
  const history = incident && view !== "choose" ? requestHistory() : "";
  screen.innerHTML = `<section class="card" aria-labelledby="page-title">${content}</section>${history}`;
  const heading = screen.querySelector("h1");
  heading.id = "page-title";
  document.title = `${heading.textContent} · Emergency SOS`;

  dispatch.innerHTML = incident
    ? `<h2 id="dispatch-title">Request details</h2>
       <dl>
         <div><dt>Hospital</dt><dd>Riverside Hospital</dd></div>
         <div><dt>Emergency</dt><dd>${categories[incident.category]}</dd></div>
         <div><dt>Status</dt><dd>${stages[incident.stage].title}</dd></div>
       </dl>`
    : '<h2 id="dispatch-title">Hospital</h2><p>Riverside Hospital · Practice facility</p>';
  if (focusHeading) heading.focus();
}

screen.addEventListener("submit", async (event) => {
  event.preventDefault();
  const category = new FormData(event.target).get("category");
  if (incident || !Object.hasOwn(categories, category)) return;
  await updateIncident("POST", { category });
});

document.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  if (button.dataset.action === "reset") {
    if (!window.confirm("Reset the shared practice demo for everyone? This clears the current request.")) return;
    await updateIncident("DELETE");
  } else {
    if (!incident || button.dataset.stage !== incident.stage) return;
    const stage = nextStage[incident.stage];
    if (!stage) return;
    await updateIncident("PATCH", { stage });
  }
});

window.addEventListener("hashchange", () => render(true));

function showConnection() {
  document.querySelector("#offline").hidden = navigator.onLine;
}

window.addEventListener("online", showConnection);
window.addEventListener("offline", showConnection);
window.addEventListener("online", syncIncident);

let installPrompt;

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  installButton.hidden = true;
});

installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  installButton.hidden = true;
});

function drawPickupMap() {
  const map = document.querySelector("#map");
  const ctx = map.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#e8ece4";
  ctx.fillRect(0, 0, map.width, map.height);

  function line(points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  ctx.fillStyle = "#cddec4";
  ctx.fillRect(20, 215, 155, 162);
  ctx.fillRect(485, 14, 128, 116);
  line([[668, -20], [580, 156], [627, 249], [519, 420]], "#aed9e4", 50);
  for (let y = -40; y < 450; y += 43) {
    line([[-20, y], [280, y + 54], [580, y - 30], [740, y + 6]], "#fff", 5);
  }
  for (let x = -100; x < 810; x += 48) {
    line([[x, -20], [x - 15, 103], [x + 91, 425]], "#fff", 5);
  }
  const parkview = [[-10, 321], [196, 268], [378, 220], [598, 188], [735, 148]];
  line(parkview, "#c5cbbd", 17);
  line(parkview, "#fff4cf", 12);
  ctx.fillStyle = "#b42318";
  ctx.beginPath();
  ctx.moveTo(378, 224);
  ctx.lineTo(360, 198);
  ctx.arc(378, 189, 20, Math.PI * .85, Math.PI * .15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(378, 189, 7, 0, 2 * Math.PI);
  ctx.fill();
}

render();
drawPickupMap();
showConnection();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((error) => console.warn("Offline setup failed", error));
}

syncIncident();
syncTimer = window.setInterval(syncIncident, 2500);
