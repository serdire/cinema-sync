# Cinema Sync — Complete Setup & Run Guide

Full-stack Netflix-style private watch-together software built in 100% TypeScript:
- **Backend (`apps/server`)**: Express + Socket.IO (synchronized playback with `< 300ms` drift correction, private rooms, live online presence, persistent Continue Watching, floating chat/emojis, and WebRTC voice signaling).
- **Desktop & Responsive Web (`apps/web`)**: Vite + React + Tailwind CSS + `hls.js` + YouTube IFrame API + WebRTC Voice Pill.
- **Android Mobile App (`apps/mobile`)**: React Native + Expo SDK 52 (test live over Wi-Fi with Expo Go; build installable APKs in the cloud with EAS Build — zero Android Studio needed).

---

## Prerequisites (Windows Laptop)

1. Install **Node.js 18+ or 20 LTS** from https://nodejs.org
2. Install **Git** from https://git-scm.com
3. On your Android phone, install **Expo Go** from the Google Play Store (optional if you only want to use the mobile browser first).

---

## 1. Extract & Install Dependencies (Windows PowerShell)

Open PowerShell in the folder where you extracted `cinema-sync`:

```powershell
cd cinema-sync
npm install
```

Verify everything compiles cleanly:

```powershell
npm run typecheck
npm run build:server
npm run build:web
```

---

## 2. Run the Server & Web App Together

Open **two PowerShell windows** inside `cinema-sync`:

**Terminal 1 — Start the Sync Server (Port 4000):**
```powershell
npm run dev:server
```
Look at the printed **Wi-Fi URL** (for example `http://192.168.1.5:4000`). Keep this IP handy for your phone!

**Terminal 2 — Start the Web App (Port 5173):**
```powershell
npm run dev:web
```

Open **`http://localhost:5173`** on your Windows laptop:
- Enter your name and Room Code (`CINEMA-01`).
- Click **Play Together** on any movie or click **Load Link** to paste an MP4, HLS (`.m3u8`), or YouTube URL.
- Open the same URL on a second device (or your Android phone's Chrome browser via `http://<YOUR-LAPTOP-WIFI-IP>:5173`) and join `CINEMA-01` to watch in sync!

---

## 3. Run the Native Android App (Expo Go over Wi-Fi)

No Android Studio required. In a **third PowerShell window**:

```powershell
cd apps\mobile
npm install
npx expo start
```

1. Scan the QR code with **Expo Go** on your Samsung Android phone (make sure laptop and phone are on the same Wi-Fi).
2. In the app's **Laptop Wi-Fi Server URL** box, type the Wi-Fi IP printed by Terminal 1 (e.g., `http://192.168.1.5:4000`).
3. Enter your name and `CINEMA-01` to join the exact same room as your laptop!

---

## 4. Build an Installable Android APK (Cloud Build via EAS)

When you want a standalone `.apk` file without installing Android Studio:

```powershell
cd apps\mobile
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

Expo builds the `.apk` in the cloud and gives you a direct download link for your phone.

---

## 5. Initialize Git with One Branch per Phase (Optional)

```powershell
git init -b main
git add .
git commit -m "chore: complete cinema-sync baseline (web, server, mobile)"
```

---

## Quick Troubleshooting

- **Phone cannot reach laptop over Wi-Fi:** Allow ports `4000` and `5173` in Windows Defender Firewall (PowerShell as Administrator):
  ```powershell
  New-NetFirewallRule -DisplayName "CinemaSync Server" -Direction Inbound -Protocol TCP -LocalPort 4000 -Action Allow
  New-NetFirewallRule -DisplayName "CinemaSync Web" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow
  ```
- **Voice Pill microphone permission:** Browsers allow microphone access on `http://localhost` and `https://` URLs. For voice chat across two different devices on the internet, deploy `apps/web` to Vercel/Cloudflare Pages (free HTTPS) and `apps/server` to Render/Railway (free HTTPS).
