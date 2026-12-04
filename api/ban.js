const https = require("https");

const BANNER_IMAGE_URL = "https://i.imgur.com/q3EAoM5.png";
const FALLBACK_BANNER_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="640" height="220" viewBox="0 0 640 220">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1b0936"/>
          <stop offset="55%" stop-color="#0d2b45"/>
          <stop offset="100%" stop-color="#09382b"/>
        </linearGradient>
      </defs>
      <rect width="640" height="220" rx="18" fill="url(#g)"/>
      <rect x="52" y="84" width="84" height="52" rx="16" fill="#0b1020" stroke="#00f5d4" stroke-width="3"/>
      <circle cx="77" cy="110" r="8" fill="#00f5d4"/>
      <circle cx="111" cy="110" r="8" fill="#ff2a85"/>
      <text x="160" y="98" fill="#ffffff" font-family="Arial, sans-serif" font-size="30" font-weight="900">VR BAN API ONLINE</text>
      <text x="160" y="132" fill="#00f5d4" font-family="Arial, sans-serif" font-size="15" font-weight="700">PLAYFAB + PHOTON PUN2 ANTI-CHEAT RELAY</text>
      <text x="160" y="158" fill="#cbd5e1" font-family="Arial, sans-serif" font-size="13">GET Status UI • POST /api/ban PlayFab Enforcement</text>
    </svg>
  `);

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
        res.on("data", (chunk) => (raw += chunk));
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
      } catch (err) {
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

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderOnlinePage(titleId, hasSecretKey) {
  const safeTitle = escapeHtml(titleId);
  const safeImg = escapeHtml(BANNER_IMAGE_URL);
  const safeFallback = escapeHtml(FALLBACK_BANNER_SVG);

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>VR Ban API — ONLINE</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: grid;
      place-items: center;
      background: radial-gradient(circle at top, #1d1135, #090b12 72%);
      color: #f8fafc;
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      padding: 20px;
    }
    .card {
      width: 100%;
      max-width: 560px;
      background: rgba(15, 23, 42, 0.92);
      border: 1px solid rgba(0, 245, 212, 0.35);
      border-radius: 22px;
      padding: 24px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.7), 0 0 32px rgba(0, 245, 212, 0.14);
      text-align: center;
    }
    .banner {
      width: 100%;
      max-height: 230px;
      object-fit: cover;
      border-radius: 16px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      margin-bottom: 18px;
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
      font-size: 13px;
      letter-spacing: 1.2px;
      margin-bottom: 12px;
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
    h1 {
      font-size: 28px;
      font-weight: 900;
      margin-bottom: 8px;
    }
    .sub {
      color: #94a3b8;
      font-size: 14px;
      margin-bottom: 18px;
    }
    .meta {
      display: flex;
      justify-content: center;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 20px;
    }
    .pill {
      background: rgba(30, 41, 59, 0.92);
      border: 1px solid rgba(148, 163, 184, 0.24);
      border-radius: 10px;
      padding: 8px 12px;
      font-size: 12px;
      color: #e2e8f0;
    }
    button {
      cursor: pointer;
      border: none;
      border-radius: 12px;
      padding: 12px 24px;
      font-size: 14px;
      font-weight: 800;
      color: #071018;
      background: linear-gradient(90deg, #00f5d4, #38bdf8);
      transition: transform 0.12s ease, filter 0.12s ease;
    }
    button:hover { transform: translateY(-1px); filter: brightness(1.06); }
    button:active { transform: translateY(1px); }
    .music-status {
      margin-top: 10px;
      font-size: 12px;
      color: #a5b4fc;
    }
  </style>
</head>
<body>
  <div class="card">
    <img
      class="banner"
      src="${safeImg}"
      alt="VR Ban API Banner"
      onerror="if (!this.dataset.fb) { this.dataset.fb = '1'; this.src='${safeFallback}'; }"
    />
    <div class="badge"><span class="dot"></span> API ONLINE</div>
    <h1>VR Anti-Cheat Ban Endpoint</h1>
    <p class="sub">Ready for Unity POST ban requests &amp; PlayFab Server enforcement.</p>

    <div class="meta">
      <div class="pill">Title ID: <strong>${safeTitle}</strong></div>
      <div class="pill">Secret Key Env: <strong>${hasSecretKey ? "CONFIGURED" : "MISSING"}</strong></div>
    </div>

    <button id="musicBtn" type="button">Play Synth Music</button>
    <div class="music-status" id="musicStatus">Music paused — click button to start beat</div>
  </div>

  <script>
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
        if (ctx.state === "suspended") {
          await ctx.resume();
        }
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
  const titleId = process.env.PLAYFAB_TITLE_ID || "10BF09";
  const secretKey = process.env.PLAYFAB_DEV_SECRET_KEY;

  if (req.method === "GET") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(renderOnlinePage(titleId, Boolean(secretKey)));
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

  const {
    playFabId,
    photonUserId,
    customId,
    reason,
    detail,
    durationHours
  } = body || {};

  let targetPlayFabId = playFabId || "";

  try {
    const lookupId = customId || photonUserId;
    if (!targetPlayFabId && lookupId) {
      const lookupRes = await playFabRequest(
        titleId,
        secretKey,
        "/Server/GetPlayFabIDsFromGenericIDs",
        {
          GenericIDs: [{ ServiceName: "CustomID", UserId: String(lookupId) }]
        }
      );

      const found = lookupRes?.body?.data?.Data?.[0]?.PlayFabId;
      if (found) {
        targetPlayFabId = found;
      }
    }

    if (!targetPlayFabId) {
      return res.status(400).json({ error: "Could not resolve a PlayFabId from request" });
    }

    const hours = Number(durationHours) || 0;
    const banReason = detail
      ? `${reason || "Anti-Cheat Violation"} - ${detail}`
      : (reason || "Anti-Cheat Violation");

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
