# Roblox Incident Desk – Server-Grundgerüst

Dieses Backend ist die Grundlage für echte Roblox-OAuth-Anmeldung und gemeinsam gespeicherte Vorfallsberichte. Es erstellt keine Roblox-Konten, steuert keine Accounts, liest keine fremden Spiel-Chats und sendet keine Roblox-Meldungen.

## Vor dem Livebetrieb erforderlich

- Ein autorisiertes Roblox-OAuth-App-Projekt mit Callback-URL exakt passend zu `ROBLOX_REDIRECT_URI`.
- Roblox Client ID und Client Secret, gespeichert ausschließlich als Hosting-Secrets.
- Eine PostgreSQL-Datenbank.
- Eine sichere `SESSION_SECRET` mit mindestens 32 Zeichen.
- HTTPS und eine passende `APP_BASE_URL`.

Roblox verlangt für das Registrieren und Veröffentlichen von OAuth-Apps eine Identitätsprüfung des App-Entwicklers. Diese Voraussetzung darf nicht umgangen werden. Bitte keine Ausweisdokumente oder Geheimnisse hier im Chat teilen; falls eine solche Registrierung erforderlich ist, muss sie von einer berechtigten erwachsenen Person bzw. dem zuständigen Kontoinhaber verantwortet werden.

## Lokal starten

1. Node.js 20 oder neuer installieren.
2. In diesem Ordner `npm install` ausführen.
3. Variablen aus `.env.example` in eine lokale, nicht versionierte `.env` übernehmen.
4. `npm start` ausführen.

Ohne vollständige OAuth-Konfiguration antwortet `/auth/roblox` bewusst mit HTTP 503. Die API enthält `/api/health`, `/api/me`, `/api/reports`, `/auth/roblox` und `/auth/logout`.

## Datenschutz und Moderation

- Nur die minimalen OAuth-Bereiche `openid profile` verwenden.
- Zugriffstoken werden nach Abruf des Profils nicht gespeichert.
- Berichte enthalten Beobachtungen, keine automatischen Schuldurteile.
- Jeder Bericht ist eine einzelne Aussage und kein Beweis. Keine Mehrheits-Sperren, automatisierten Meldungen, Bot-Konten oder Kontaktaufnahme mit gemeldeten Personen.
- Vor einer öffentlichen Nutzung müssen Datenschutzinformation, Löschprozess, Zugriffskontrolle, Missbrauchsschutz, CSRF-/Session-Härtung und unabhängige Sicherheitsprüfung ergänzt werden.
- Die aktuelle Session-Konfiguration ist ein Startgerüst und benötigt vor einem größeren Livebetrieb einen persistenten Session-Store.
