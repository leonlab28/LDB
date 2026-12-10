# iPhone-App

Expo SDK 58 (React Native, TypeScript). Entwicklung unter Windows, Test auf dem iPhone mit **Expo Go**. Zwei Wege aufs iPhone, beide ohne Mac:

- **Web-App** auf dem Home-Bildschirm, gebaut und veröffentlicht von GitHub Pages: kostenlos, Updates sofort, aber ohne Widgets. Siehe [Web-App über GitHub Pages](#web-app-über-github-pages).
- **Native App** über TestFlight, gebaut von EAS in der Cloud: 99 €/Jahr, Builds laufen nach 90 Tagen ab. Siehe [Veröffentlichen über TestFlight](#veröffentlichen-über-testflight).

```
src/App.tsx          Rahmen: Sitzung laden, Koppeln oder Dashboard, Abgleich jede Minute
src/dashboard/       Kachel-Raster ohne Scrollen (Uhr, Fotos, Sprache, Ampel, Post-its, Karte, Kalender),
                     Pop-ups zum Ansehen und Bearbeiten, Umschalter „Ich“ / Stadt des Partners
src/design/          Farben, Glas-Kacheln, Symbole, LED-Uhr, Skin-Auswahl (Standard / ICC)
src/skins/icc/       ICC-Skin: Neon-Uhr, Alu-Kacheln, geprägte Post-its
src/screens/         Koppeln
src/lib/crypto.ts    Verschlüsselungsformat (docs/encryption.md), ohne native Abhängigkeiten
src/lib/vault.ts     verbindet crypto.ts mit dem Zufallsgenerator des iPhones
src/lib/session.ts   Geräteschlüssel + gemeinsames Geheimnis im Schlüsselbund
src/lib/api.ts       API-Client: verschlüsselt vor dem Senden, entschlüsselt nach dem Laden
src/lib/photos.ts    Fotos auswählen, verkleinern, verschlüsselt hochladen
src/lib/voice.ts     Sprachnachricht: gedrückt halten zum Aufnehmen, abspielen
*.web.ts(x)          Web-Varianten, siehe unten
public/              Vorlage index.html, Web-Manifest und Symbole für die Web-App
```

## Entwickeln (Windows, PowerShell)

1. Einmalig: **Expo Go** aus dem App Store aufs iPhone laden.
2. ```powershell
   cd LDB\app
   npm install
   npm start
   ```
3. Den QR-Code im Terminal mit der iPhone-Kamera scannen. Laptop und iPhone müssen im selben WLAN sein, sonst `npm run start:tunnel`.
4. In der App den Kopplungslink aus dem Passwortmanager einfügen (siehe [docs/cloudflare-setup.md](../docs/cloudflare-setup.md), Teil 3). Änderungen am Code erscheinen sofort auf dem iPhone.

Prüfen vor jedem Commit:

```powershell
npm run typecheck
npm test                 # Verschlüsselung gegen docs/crypto-test-vectors.json
npm run test:api         # App-Schicht gegen das lokale Backend (vorher im Backend: npm run dev)
```

Jeder Testlauf koppelt Testgeräte, nach drei Läufen greift das Limit von 3 Geräten pro Person. Lokal zurücksetzen (im Ordner `backend`):

```powershell
npx wrangler d1 execute ldb --local --command "DELETE FROM devices"
```

## Web-App über GitHub Pages

Dieselbe App als Web-App (PWA) für den Home-Bildschirm: **https://leonlab28.github.io/LDB/**. Der Workflow [`.github/workflows/web.yml`](../.github/workflows/web.yml) baut sie bei jedem Push auf `main`, der `app/` ändert, prüft Typen und Verschlüsselung und veröffentlicht. Pull Requests werden nur gebaut.

Wo sich Browser und iPhone-App unterscheiden, liegt eine `.web.ts`-Datei neben der nativen. Der Web-Build nimmt automatisch diese.

| Datei | iPhone-App | Web-App |
|---|---|---|
| `lib/secrets` | Schlüsselbund | IndexedDB |
| `lib/voice` | expo-audio, Datei im Cache-Ordner | MediaRecorder, nur im Arbeitsspeicher (AAC/M4A wie nativ) |
| `lib/photos` | Image-Picker, Image-Manipulator | Dateiauswahl, Canvas direkt in Zielgröße (iOS begrenzt Canvas auf ~16 MP) |
| `dashboard/MiniMap` | Apple Maps | Kartenkacheln von CARTO (OpenStreetMap), Zoom über +/− |
| `lib/dialog` | `Alert` | `alert` / `confirm` |

### Einmalig einrichten

1. Auf GitHub: **Settings › Pages › Build and deployment › Source: „GitHub Actions“**.
2. Backend neu deployen, damit es Anfragen aus dem Browser beantwortet. `WEB_ORIGINS` steht in `backend/wrangler.jsonc` schon auf `https://leonlab28.github.io`. Zum Koppeln muss `REGISTRATION_OPEN` auf `"true"` stehen.
   ```powershell
   cd LDB\backend
   npm run deploy
   ```
3. Änderungen auf `main` bringen. Unter **Actions › Web-App** läuft der Build, danach ist die Adresse erreichbar.

### Installieren und koppeln (auf jedem iPhone)

1. Die Adresse in **Safari** öffnen, **Teilen › Zum Home-Bildschirm**, „Als Web-App öffnen“ eingeschaltet lassen.
2. LDB **vom Home-Bildschirm** öffnen und erst dort den Kopplungslink einfügen. Safari und die Home-Bildschirm-App speichern getrennt; eine Kopplung im Safari-Tab landet nicht in der App. Die App weist darauf hin, wenn sie im Tab läuft.
3. Mikrofon, Fotos und Standort fragt iOS beim ersten Benutzen ab.
4. Wenn beide gekoppelt sind: `REGISTRATION_OPEN` wieder auf `"false"`, `npm run deploy`.

Web-App-Kopplungen zählen zu den höchstens 3 Geräten pro Person und heißen auf dem Server „Web-App“. Alte Kopplungen aufräumen wie unten unter TestFlight beschrieben.

### Updates

Push auf `main`: nach ein bis zwei Minuten online. Geöffnete Apps laden die neue Version beim nächsten Start. Dazu LDB im App-Umschalter ganz schließen und neu öffnen. GitHub Pages hält die Startseite bis zu 10 Minuten im Cache. Kopplung und Inhalte bleiben erhalten.

### Lokal

```powershell
npm run web          # Web-App im Browser auf dem Laptop, http://localhost:8081
npm run build:web    # Ordner dist/, wie auf GitHub Pages, aber ohne /LDB/ davor
```

Gegen das lokale Backend: siehe [cloudflare-setup.md → Lokal entwickeln](../docs/cloudflare-setup.md#lokal-entwickeln).

### Was die Web-App nicht kann

- **Widgets** auf Home- und Sperrbildschirm. Dafür braucht es die native App.
- **Ohne Netz starten.** Es gibt keinen Service Worker, offline bleibt der Bildschirm leer.
- **Push-Mitteilungen** sind noch offen. Möglich wären sie ab iOS 16.4 für Apps auf dem Home-Bildschirm: Service Worker plus Web Push im Backend statt APNs.
- **Gleicher Schutz des Schlüssels.** Wer die ausgelieferten Dateien ändern kann, kommt bei jedem Start an den Schlüssel. Siehe [encryption.md → Web-App](../docs/encryption.md#web-app-jeder-start-ist-ein-update).

## Veröffentlichen über TestFlight

Kein Mac nötig: EAS baut und signiert in der Cloud, App Store Connect läuft im Browser. Ergebnis: Ihr beide installiert die App über die TestFlight-App, ohne App Store und ohne Prüfung durch Apple.

### Einmalig: Konten

1. **Apple Developer Program** als Einzelperson beitreten (99 €/Jahr, developer.apple.com). Die Freischaltung kann bis zu zwei Tage dauern.
2. **Expo-Konto** anlegen (expo.dev).
3. Bei **Apple-ID, Expo und GitHub** Passkey oder Authenticator-App als zweiten Faktor einschalten. Wer eines dieser Konten übernimmt, kann eine App-Version bauen, die den Schlüssel abgreift (siehe [docs/encryption.md](../docs/encryption.md)).

### Einmalig: Projekt vorbereiten (PowerShell, Ordner `LDB\app`)

1. Bundle-ID in `app.json` prüfen (`com.leonlab28.ldb`). Nach dem ersten Upload lässt sie sich nicht mehr ändern.
2. ```powershell
   git pull
   npm install
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```
   `init` trägt eine Projekt-ID in `app.json` ein. Diese Änderung committen und pushen.

### Erster Build und Upload

1. ```powershell
   npm run build:ios
   ```
   Baut in der Cloud (Profil `production`, Build-Nummer zählt automatisch hoch). Beim ersten Mal fragt EAS nach der Apple-ID und legt Zertifikat und Profil selbst an. Alle Rückfragen mit der Vorgabe bestätigen.
2. ```powershell
   npm run submit:ios
   ```
   Lädt den Build zu App Store Connect hoch. Gibt es dort noch keine App, bietet EAS an, sie anzulegen. Der App-Name muss im ganzen App Store einmalig sein, auch wenn ihr nur TestFlight nutzt; ist „LDB“ vergeben, z. B. „LDB – Long Distance“ nehmen. Unter dem Symbol auf dem iPhone steht weiterhin „LDB“.
3. Apple verarbeitet den Build einige Minuten bis etwa eine halbe Stunde. Danach erscheint er unter **App Store Connect → deine App → TestFlight**.
4. Steht dort **„Fehlende Konformitätsangaben“ / „Missing Compliance“**: anklicken und die Fragen zur Verschlüsselung beantworten. Die App nutzt Standardverfahren (ChaCha20-Poly1305, HKDF-SHA256) im eigenen Code, zusätzlich zur Verschlüsselung von iOS. Ob Unterlagen nötig sind, zeigt App Store Connect an. Die Frage kommt bei jedem Build, bis die Antwort in `app.json` hinterlegt ist (`ios.infoPlist.ITSAppUsesNonExemptEncryption`).

### Tester einladen

1. **App Store Connect → Benutzer und Zugriff → +**: die Apple-ID-E-Mail deines Freundes einladen. Rolle mit möglichst wenig Rechten wählen und den Zugriff auf diese App beschränken. Die Einladung per Mail annehmen lassen.
2. **TestFlight → Interne Tests → +**: Gruppe anlegen (z. B. „Wir“), euch beide hinzufügen, automatische Verteilung neuer Builds einschalten.
3. Nicht „Externe Tests“ verwenden: Dafür prüft Apple die App und bräuchte einen funktionierenden Kopplungslink, also Zugang zu eurem echten Schlüssel.

### Installieren und koppeln

1. Beide laden die **TestFlight**-App aus dem App Store, öffnen die Einladung und installieren LDB. Kein Entwicklermodus, keine Geräte-Registrierung nötig.
2. Vorher prüfen, dass Koppeln am Server offen ist (`REGISTRATION_OPEN` in `backend/wrangler.jsonc` auf `"true"`, dann `npm run deploy` im Ordner `backend`). Die TestFlight-App teilt den Schlüsselbund nicht mit Expo Go und muss neu gekoppelt werden.
3. Höchstens 3 Geräte pro Person: Belegen alte Expo-Go-Kopplungen die Plätze, im Ordner `backend` nachsehen und aufräumen:
   ```powershell
   npx wrangler d1 execute ldb --remote --command "SELECT id, person_id, name, last_seen_at FROM devices"
   npx wrangler d1 execute ldb --remote --command "DELETE FROM devices WHERE id = '<id>'"
   ```
4. In der App den Kopplungslink aus dem Passwortmanager einfügen.
5. Wenn beide gekoppelt sind: `REGISTRATION_OPEN` wieder auf `"false"`, `npm run deploy`.

### Updates

```powershell
npm run build:ios
npm run submit:ios
```

TestFlight meldet die neue Version und installiert sie automatisch, wenn das eingeschaltet ist. Kopplung und Inhalte bleiben erhalten. Jeder Build läuft nach **90 Tagen** ab; App Store Connect zeigt die Resttage, ein neuer Build setzt sie zurück.

### Und der Mac?

Wird nicht gebraucht, weder für Build noch für Upload oder Signierung. Nützlich wäre er nur zum Fehlersuchen im iOS-Simulator oder für Widgets (Swift), die man ohne Vorschau sonst blind schreibt.

## Stand

Fertig, Ende-zu-Ende verschlüsselt: Koppeln, Uhr und Zeitzone drüben (folgt automatisch dem iPhone), Ampel manuell mit Dauer, Emoji und Notiz, Post-its (anheften, erledigt, löschen, 👀), Foto-Dump (mehrere Fotos auf einmal, Vorschau, Vollbild, Herz, löschen), Sprachnachricht (gedrückt halten zum Aufnehmen, abspielen, angehört), Minikarte mit Standort (gerundet, pausierbar), zwei Skins (Standard, ICC).

Läuft auch als Web-App (GitHub Pages) mit denselben Funktionen, Karte über CARTO statt Apple Maps.

Automatisch geprüft: Typprüfung, Verschlüsselung gegen die Testvektoren, App-Schicht gegen einen lokalen Worker, iOS-Bündel. Bei jedem Push zusätzlich der Web-Build (GitHub Actions).

Offen:

- Wetter drüben (Platzhalter in der Uhr; auf dem Gerät abrufen, damit der Server keinen Ort braucht)
- Kalender (Kachel und Pop-up sind Platzhalter)
- Ampel-Wochenplan: Eingabe und Auswertung
- Widgets (WidgetKit, Swift über `expo-apple-targets`; braucht einen Development-Build statt Expo Go)
- Push-Mitteilungen (nativ: Inhalt neutral halten, Apple sieht ihn; Web-App: Web Push, Inhalt für Apple verschlüsselt)
- Kopplung per QR-Code
- Hinweis: Die Karte lädt Apple-Maps-Kacheln für den Standort des Partners; Apple sieht damit ungefähr, welche Gegend angezeigt wird.
