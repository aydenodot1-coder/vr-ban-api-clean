import os
import zipfile

ban_js = r"""const https = require("https");

const BANNER_IMAGE_URL = "https://i.imgur.com/q3EAoM5.png";
const FALLBACK_BANNER_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="640" height="200" viewBox="0 0 640 200">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1b0936"/>
          <stop offset="55%" stop-color="#0d2b45"/>
          <stop offset="100%" stop-color="#09382b"/>
        </linearGradient>
      </defs>
      <rect width="640" height="200" rx="18" fill="url(#g)"/>
      <text x="40" y="92" fill="#ffffff" font-family="Arial, sans-serif" font-size="30" font-weight="900">VR MODERATION CONSOLE</text>
      <text x="40" y="128" fill="#00f5d4" font-family="Arial, sans-serif" font-size="15" font-weight="700">PLAYFAB SERVER ADMIN + UNITY ANTI-CHEAT RELAY</text>
    </svg>
  `);

function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Password");
}

function playFabRequest(titleId, secretKey, path, payloadObj) {
  const postData = JSON.stringify(payloadObj);

  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: `${titleId}.playfabapi.com`,
        path,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-SecretKey": secretKey,
          "Content-Length": Buffer.byteLength(postData)
        }
      },
      (res) => {
        let raw = "";
        res.on("data", (chunk) => {
          raw += chunk;
        });
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(raw) });
          } catch {
            resolve({ status: res.statusCode, body: raw });
          }
        });
      }
    );

    req.on("error", reject);
    req.write(postData);
    req.end();
  });
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (req.body && typeof req.body === "object") {
      return resolve(req.body);
    }
    if (typeof req.body === "string" && req.body.trim().length > 0) {
      try {
        return resolve(JSON.parse(req.body));
      } catch {
        return reject(new Error("Invalid JSON body"));
      }
    }

    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw || raw.trim().length === 0) {
        return resolve({});
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

async function resolvePlayFabId(titleId, secretKey, body) {
  const cleanPlayFab = String(body.playFabId || "").trim();
  const lookupId = String(body.customId || body.photonUserId || "").trim();

  if (body.idType === "custom" && lookupId) {
    const lookupRes = await playFabRequest(
      titleId,
      secretKey,
      "/Server/GetPlayFabIDsFromGenericIDs",
      { GenericIDs: [{ ServiceName: "CustomID", UserId: lookupId }] }
    );
    return lookupRes?.body?.data?.Data?.[0]?.PlayFabId || "";
  }

  if (cleanPlayFab) {
    return cleanPlayFab;
  }

  if (lookupId) {
    const lookupRes = await playFabRequest(
      titleId,
      secretKey,
      "/Server/GetPlayFabIDsFromGenericIDs",
      { GenericIDs: [{ ServiceName: "CustomID", UserId: lookupId }] }
    );
    return lookupRes?.body?.data?.Data?.[0]?.PlayFabId || "";
  }

  return "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderDashboardPage(titleId, hasSecretKey, hasPanelPassword) {
  const safeTitle = escapeHtml(titleId);
  const safeImg = escapeHtml(BANNER_IMAGE_URL);
  const safeFallback = escapeHtml(FALLBACK_BANNER_SVG);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VR Ban API & Mod Console</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      background: radial-gradient(circle at top, #1d1135, #090b12 72%);
      color: #f8fafc;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      padding: 24px 16px 48px;
      display: flex;
      justify-content: center;
    }
    .wrap {
      width: 100%;
      max-width: 860px;
      display: grid;
      gap: 18px;
    }
    .card {
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(0, 245, 212, 0.28);
      border-radius: 20px;
      padding: 22px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
    }
    .hero { text-align: center; }
    .banner {
      width: 100%;
      max-height: 210px;
      object-fit: cover;
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      margin-bottom: 16px;
      background: #0f172a;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.16);
      border: 1px solid rgba(16, 185, 129, 0.45);
      color: #34d399;
      font-weight: 800;
      font-size: 12px;
      letter-spacing: 1.2px;
      margin-bottom: 10px;
    }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: #34d399;
      box-shadow: 0 0 10px #34d399;
      animation: pulse 1.4s infinite;
    }
    @keyframes pulse {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.35); opacity: 0.65; }
    }
    h1 { font-size: 26px; font-weight: 900; margin-bottom: 6px; }
    h2 { font-size: 17px; font-weight: 800; margin-bottom: 12px; color: #00f5d4; }
    .sub { color: #94a3b8; font-size: 13px; margin-bottom: 16px; }
    .meta {
      display: flex;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }
    .pill {
      background: rgba(30, 41, 59, 0.92);
      border: 1px solid rgba(148, 163, 184, 0.24);
      border-radius: 10px;
      padding: 7px 12px;
      font-size: 12px;
      color: #e2e8f0;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(340px, 1fr));
      gap: 18px;
    }
    label {
      display: block;
      font-size: 12px;
      font-weight: 700;
      color: #cbd5e1;
      margin-bottom: 6px;
    }
    input, select {
      width: 100%;
      background: #0b1220;
      border: 1px solid rgba(148, 163, 184, 0.28);
      border-radius: 10px;
      padding: 10px 12px;
      color: #f8fafc;
      font-size: 13px;
      margin-bottom: 12px;
      outline: none;
    }
    input:focus, select:focus {
      border-color: #00f5d4;
    }
    .row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    button {
      cursor: pointer;
      border: none;
      border-radius: 10px;
      padding: 11px 16px;
      font-size: 13px;
      font-weight: 800;
      color: #071018;
      background: linear-gradient(90deg, #00f5d4, #38bdf8);
      transition: transform 0.12s ease, filter 0.12s ease;
    }
    button:hover { transform: translateY(-1px); filter: brightness(1.06); }
    button:active { transform: translateY(1px); }
    .btn-danger {
      background: linear-gradient(90deg, #fb7185, #ef4444);
      color: #fff;
      width: 100%;
    }
    .btn-secondary {
      background: rgba(51, 65, 85, 0.95);
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.28);
    }
    .btn-full { width: 100%; }
    .music-status {
      margin-top: 8px;
      font-size: 12px;
      color: #a5b4fc;
    }
    pre {
      background: #060a12;
      border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 12px;
      padding: 14px;
      font-size: 12px;
      color: #34d399;
      overflow-x: auto;
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 280px;
    }
    .ban-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: #0b1220;
      border: 1px solid rgba(248, 113, 113, 0.3);
      border-radius: 10px;
      padding: 10px 12px;
      margin-top: 8px;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="card hero">
      <img
        class="banner"
        src="${safeImg}"
        alt="VR Ban API Banner"
        onerror="if (!this.dataset.fb) { this.dataset.fb = '1'; this.src='${safeFallback}'; }"
      />
      <div class="badge"><span class="dot"></span> API ONLINE</div>
      <h1>VR Anti-Cheat & Mod Console</h1>
      <p class="sub">Unity POST Ban Relay + Live PlayFab Moderation Dashboard</p>

      <div class="meta">
        <div class="pill">Title ID: <strong>${safeTitle}</strong></div>
        <div class="pill">Secret Key: <strong>${hasSecretKey ? "CONFIGURED" : "MISSING"}</strong></div>
        <div class="pill">Admin Lock: <strong>${hasPanelPassword ? "ENABLED" : "SET PANEL_ADMIN_PASSWORD"}</strong></div>
      </div>

      <button id="musicBtn" type="button">Play Synth Music</button>
      <div class="music-status" id="musicStatus">Music paused — click button to start beat</div>
    </div>

    <div class="card">
      <h2>1. Admin Key Unlock</h2>
      <p class="sub">Enter your <code>PANEL_ADMIN_PASSWORD</code> from Vercel to unlock ban, lookup, and reward tools.</p>
      <div class="row">
        <input id="adminPass" type="password" placeholder="Admin Password..." />
        <button id="savePassBtn" type="button" class="btn-secondary">Save Password Locally</button>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <h2>2. Ban Player</h2>
        <div class="row">
          <div>
            <label>ID Type</label>
            <select id="banIdType">
              <option value="playfab">PlayFab ID</option>
              <option value="custom">Custom ID / Photon ID</option>
            </select>
          </div>
          <div>
            <label>Player ID</label>
            <input id="banPlayerId" placeholder="e.g. A1B2C3D4E5F6" />
          </div>
        </div>

        <div class="row">
          <div>
            <label>Reason Preset</label>
            <select id="banReason">
              <option value="Cheating / Mods">Cheating / Mods</option>
              <option value="Speed Hacks">Speed Hacks</option>
              <option value="Long Arms / Reach">Long Arms / Reach</option>
              <option value="Flying / NoClip">Flying / NoClip</option>
              <option value="Toxicity / Slurs">Toxicity / Slurs</option>
              <option value="Ban Evasion">Ban Evasion</option>
            </select>
          </div>
          <div>
            <label>Duration</label>
            <select id="banHours">
              <option value="1">1 Hour</option>
              <option value="24" selected>24 Hours (1 Day)</option>
              <option value="168">168 Hours (7 Days)</option>
              <option value="720">720 Hours (30 Days)</option>
              <option value="0">Permanent (0)</option>
            </select>
          </div>
        </div>

        <label>Extra Details (Optional)</label>
        <input id="banDetail" placeholder="e.g. Detected in Forest lobby #4" />

        <button id="banBtn" type="button" class="btn-danger">Execute PlayFab Ban</button>
      </div>

      <div class="card">
        <h2>3. Player Lookup & Unban</h2>
        <div class="row">
          <div>
            <label>ID Type</label>
            <select id="lookupIdType">
              <option value="playfab">PlayFab ID</option>
              <option value="custom">Custom ID / Photon ID</option>
            </select>
          </div>
          <div>
            <label>Player ID</label>
            <input id="lookupPlayerId" placeholder="Enter Player ID..." />
          </div>
        </div>
        <button id="lookupBtn" type="button" class="btn-full">Inspect Player & Active Bans</button>
        <div id="activeBansList"></div>
      </div>

      <div class="card">
        <h2>4. Grant Virtual Currency</h2>
        <div class="row">
          <div>
            <label>PlayFab ID</label>
            <input id="currencyPlayerId" placeholder="e.g. A1B2C3D4E5F6" />
          </div>
          <div>
            <label>Currency Code (2 chars)</label>
            <input id="currencyCode" value="SR" maxlength="2" placeholder="SR" />
          </div>
        </div>
        <label>Amount to Grant</label>
        <input id="currencyAmount" type="number" value="500" min="1" />
        <button id="grantCurrencyBtn" type="button" class="btn-full">Send Currency</button>
      </div>

      <div class="card">
        <h2>5. Update Player Display Name</h2>
        <label>PlayFab ID</label>
        <input id="namePlayerId" placeholder="e.g. A1B2C3D4E5F6" />
        <label>New Display Name (3-25 chars)</label>
        <input id="newDisplayName" placeholder="e.g. MonkeMod" maxlength="25" />
        <button id="renameBtn" type="button" class="btn-full">Set Display Name</button>
      </div>
    </div>

    <div class="card">
      <h2>Console Output</h2>
      <pre id="consoleOut">Ready. Enter your admin password and run an action above.</pre>
    </div>
  </div>

  <script>
    const passInput = document.getElementById("adminPass");
    const consoleOut = document.getElementById("consoleOut");
    const activeBansList = document.getElementById("activeBansList");

    passInput.value = localStorage.getItem("vr_mod_pass") || "";
    document.getElementById("savePassBtn").addEventListener("click", () => {
      localStorage.setItem("vr_mod_pass", passInput.value);
      logOut({ status: "Saved admin password in this browser." });
    });

    function logOut(data) {
      consoleOut.textContent = typeof data === "string" ? data : JSON.stringify(data, null, 2);
    }

    function escapeText(str) {
      return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    async function callAdminApi(payload) {
      logOut("Sending request to PlayFab...");
      const res = await fetch("/api/ban", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Password": passInput.value
        },
        body: JSON.stringify(payload)
      });
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = { status: res.status, raw: text };
      }
      logOut(json);
      return json;
    }

    document.getElementById("banBtn").addEventListener("click", async () => {
      const idType = document.getElementById("banIdType").value;
      const idVal = document.getElementById("banPlayerId").value.trim();
      if (!idVal) return logOut({ error: "Please enter a Player ID first." });

      await callAdminApi({
        action: "ban",
        idType,
        playFabId: idType === "playfab" ? idVal : "",
        customId: idType === "custom" ? idVal : "",
        reason: document.getElementById("banReason").value,
        detail: document.getElementById("banDetail").value.trim(),
        durationHours: Number(document.getElementById("banHours").value)
      });
    });

    async function revokeBan(banId) {
      await callAdminApi({ action: "unban", banId });
      document.getElementById("lookupBtn").click();
    }
    window.revokeBan = revokeBan;

    document.getElementById("lookupBtn").addEventListener("click", async () => {
      const idType = document.getElementById("lookupIdType").value;
      const idVal = document.getElementById("lookupPlayerId").value.trim();
      if (!idVal) return logOut({ error: "Please enter a Player ID to inspect." });

      const data = await callAdminApi({
        action: "lookup",
        idType,
        playFabId: idType === "playfab" ? idVal : "",
        customId: idType === "custom" ? idVal : ""
      });

      activeBansList.innerHTML = "";
      const bans = Array.isArray(data && data.bans) ? data.bans : [];
      bans.forEach((b) => {
        const div = document.createElement("div");
        div.className = "ban-item";
        const reasonText = escapeText(b.Reason || "Banned");
        const activeText = escapeText(String(Boolean(b.Active)));
        const expiresText = escapeText(b.Expires || "Permanent");
        const banIdAttr = escapeText(b.BanId || "");
        const unbanBtn = b.Active
          ? '<button type="button" onclick="revokeBan(\'' + banIdAttr + '\')">Unban</button>'
          : "";
        div.innerHTML =
          "<div><strong>" +
          reasonText +
          "</strong><br/><span>Active: " +
          activeText +
          " • Expires: " +
          expiresText +
          "</span></div>" +
          unbanBtn;
        activeBansList.appendChild(div);
      });
    });

    document.getElementById("grantCurrencyBtn").addEventListener("click", async () => {
      const playFabId = document.getElementById("currencyPlayerId").value.trim();
      const virtualCurrency = document.getElementById("currencyCode").value.trim().toUpperCase();
      const amount = Number(document.getElementById("currencyAmount").value);
      if (!playFabId || !virtualCurrency || !amount) {
        return logOut({ error: "Fill out PlayFab ID, Currency Code, and Amount." });
      }
      await callAdminApi({
        action: "grant_currency",
        playFabId,
        virtualCurrency,
        amount
      });
    });

    document.getElementById("renameBtn").addEventListener("click", async () => {
      const playFabId = document.getElementById("namePlayerId").value.trim();
      const displayName = document.getElementById("newDisplayName").value.trim();
      if (!playFabId || !displayName) {
        return logOut({ error: "Fill out PlayFab ID and Display Name." });
      }
      await callAdminApi({
        action: "set_name",
        playFabId,
        displayName
      });
    });

    const btn = document.getElementById("musicBtn");
    const statusEl = document.getElementById("musicStatus");
    let ctx = null;
    let timer = null;
    let playing = false;
    let step = 0;
    const notes = [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];

    function playStep() {
      if (!ctx || !playing) return;
      const now = ctx.currentTime;
      const freq = notes[step % notes.length];
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.23);
      step++;
    }

    btn.addEventListener("click", async () => {
      if (!playing) {
        if (!ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          ctx = new AudioCtx();
        }
        if (ctx.state === "suspended") await ctx.resume();
        playing = true;
        btn.textContent = "Stop Music";
        statusEl.textContent = "Playing synth loop...";
        playStep();
        timer = setInterval(playStep, 240);
      } else {
        playing = false;
        clearInterval(timer);
        btn.textContent = "Play Synth Music";
        statusEl.textContent = "Music paused";
      }
    });
  </script>
</body>
</html>`;
}

module.exports = async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const titleId = process.env.PLAYFAB_TITLE_ID || "10BF09";
  const secretKey = process.env.PLAYFAB_DEV_SECRET_KEY;
  const adminPassword = process.env.PANEL_ADMIN_PASSWORD || "";

  if (req.method === "GET") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res
      .status(200)
      .send(renderDashboardPage(titleId, Boolean(secretKey), Boolean(adminPassword)));
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  if (!secretKey) {
    return res.status(500).json({ error: "Missing PLAYFAB_DEV_SECRET_KEY environment variable" });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  const action = body.action || "ban";
  const isDashboardCall = Boolean(body.action);

  if (isDashboardCall) {
    if (!adminPassword) {
      return res.status(500).json({
        error: "Set PANEL_ADMIN_PASSWORD in Vercel Environment Variables to use the web panel."
      });
    }
    const providedPass = req.headers["x-admin-password"] || "";
    if (providedPass !== adminPassword) {
      return res.status(401).json({ error: "Invalid Admin Password" });
    }
  }

  try {
    if (action === "unban") {
      if (!body.banId) return res.status(400).json({ error: "Missing banId" });
      const unbanRes = await playFabRequest(titleId, secretKey, "/Server/RevokeBans", {
        BanIds: [String(body.banId)]
      });
      return res.status(200).json({ success: true, playFabResponse: unbanRes.body });
    }

    if (action === "grant_currency") {
      const targetId = await resolvePlayFabId(titleId, secretKey, body);
      if (!targetId) return res.status(400).json({ error: "Could not resolve PlayFabId" });

      const grantRes = await playFabRequest(
        titleId,
        secretKey,
        "/Server/AddUserVirtualCurrency",
        {
          PlayFabId: targetId,
          VirtualCurrency: String(body.virtualCurrency || "SR").toUpperCase(),
          Amount: Number(body.amount) || 0
        }
      );
      return res.status(200).json({ success: true, playFabId: targetId, playFabResponse: grantRes.body });
    }

    if (action === "set_name") {
      const targetId = await resolvePlayFabId(titleId, secretKey, body);
      if (!targetId) return res.status(400).json({ error: "Could not resolve PlayFabId" });

      const nameRes = await playFabRequest(
        titleId,
        secretKey,
        "/Admin/UpdateUserTitleDisplayName",
        {
          PlayFabId: targetId,
          DisplayName: String(body.displayName || "").slice(0, 25)
        }
      );
      return res.status(200).json({ success: true, playFabId: targetId, playFabResponse: nameRes.body });
    }

    if (action === "lookup") {
      const targetId = await resolvePlayFabId(titleId, secretKey, body);
      if (!targetId) return res.status(400).json({ error: "Player not found" });

      const [accountRes, bansRes] = await Promise.all([
        playFabRequest(titleId, secretKey, "/Server/GetUserAccountInfo", { PlayFabId: targetId }),
        playFabRequest(titleId, secretKey, "/Server/GetUserBans", { PlayFabId: targetId })
      ]);

      return res.status(200).json({
        success: true,
        playFabId: targetId,
        accountInfo: accountRes.body?.data?.UserInfo || accountRes.body,
        bans: bansRes.body?.data?.BanData || []
      });
    }

    const targetPlayFabId = await resolvePlayFabId(titleId, secretKey, body);
    if (!targetPlayFabId) {
      return res.status(400).json({ error: "Could not resolve a PlayFabId from request" });
    }

    const hours = Number(body.durationHours) || 0;
    const banReason = body.detail
      ? `${body.reason || "Anti-Cheat Violation"} - ${body.detail}`
      : (body.reason || "Anti-Cheat Violation");

    const banObj = {
      PlayFabId: String(targetPlayFabId),
      Reason: banReason.slice(0, 140)
    };

    if (hours > 0) {
      banObj.DurationInHours = hours;
    }

    const banRes = await playFabRequest(titleId, secretKey, "/Server/BanUsers", {
      Bans: [banObj]
    });

    return res.status(200).json({
      success: true,
      bannedPlayFabId: targetPlayFabId,
      playFabResponse: banRes.body
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
"""

os.makedirs("vr-ban-api-fixed/api", exist_ok=True)
with open("vr-ban-api-fixed/api/ban.js", "w", encoding="utf-8") as f:
    f.write(ban_js.strip() + "\n")

with open("vr-ban-api-fixed/package.json", "w", encoding="utf-8") as f:
    f.write('{\n  "name": "vr-ban-api",\n  "version": "1.0.0",\n  "private": true,\n  "engines": {\n    "node": ">=18"\n  }\n}\n')

with open("vr-ban-api-fixed/vercel.json", "w", encoding="utf-8") as f:
    f.write('{\n  "version": 2,\n  "rewrites": [\n    { "source": "/api/ban", "destination": "/api/ban.js" }\n  ]\n}\n')

zip_name = "vr-ban-api-fixed.zip"
with zipfile.ZipFile(zip_name, "w", zipfile.ZIP_DEFLATED) as zf:
    for root, dirs, files in os.walk("vr-ban-api-fixed"):
        for file in sorted(files):
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, "vr-ban-api-fixed")
            zf.write(full_path, rel_path)

print("Fixed zip ready:", os.path.exists(zip_name), os.path.getsize(zip_name))
