# Portfolio

Full-Stack-Projekt in TypeScript: Angular-Frontend, NestJS-Backend und eine gemeinsame Bibliothek in einem Nx-Monorepo. Jeder Push auf `main` wird automatisch getestet, als Docker-Image gebaut und auf einem lokalen Server ausgerollt.

## Projektziel

- Angular-Kenntnisse auffrischen und auf den aktuellen Stand bringen (Standalone Components, Signals, neuer Control Flow, Signal Forms, `httpResource`)
- Frontend und Backend einheitlich in TypeScript, mit gemeinsam genutzten Typen
- Vollständige CI/CD-Pipeline: Commit → Tests → Docker-Image → automatisches Deployment auf einem lokalen Proxmox-Server
- Zweck des Projekts: Lernprojekt zum Erlernen des Technologie-Stacks (Angular, NestJS, Nx) und der CI/CD-Pipeline mit Docker

## Tech-Stack

- **Monorepo:** Nx mit pnpm
- **Frontend (`apps/web`):** Angular, Angular i18n (`@angular/localize`), SCSS, esbuild, Vitest (Unit-Tests), Playwright (E2E, noch einzurichten), ESLint
- **Backend (`apps/api`):** NestJS, Jest, liefert zusätzlich den Angular-Build aus (`@nestjs/serve-static`)
- **Gemeinsame Bibliothek (`libs/shared`):** Typen und Regeln für beide Seiten, Import über `@portfolio/shared`
- **CI/CD:** GitHub Actions, Docker (Multi-Stage-Build), GitHub Container Registry (GHCR)
- **Datenbank:** PostgreSQL 17, Zugriff über Prisma ORM (Version 7) mit pg-Adapter
- **Betrieb:** Docker in einer Proxmox-VM, Reverse Proxy mit HTTPS, automatische Updates per Watchtower

## Projektstruktur

```
apps/
  web/        Angular-Anwendung
  api/        NestJS-Backend
libs/
  shared/     gemeinsame TypeScript-Typen
prisma/       Datenbankschema und Migrationen
.github/
  workflows/  CI/CD-Pipeline
compose.dev.yaml   PostgreSQL und Mailpit für die Entwicklung
prisma7.config.ts  Prisma-Konfiguration
Dockerfile         Multi-Stage-Build für beide Apps in einem Image
```

## Lokale Entwicklung

Voraussetzungen: Node.js 24, pnpm und Docker.

Im Projektordner eine Datei `.env` anlegen (wird nicht eingecheckt):

```
DATABASE_URL=postgresql://portfolio:dev@localhost:5432/portfolio
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=mindestens-12-zeichen
APP_BASE_URL=http://localhost:4200
MAIL_FROM=noreply@example.com
SMTP_HOST=localhost
SMTP_SECURITY=none
```

Mailpit fängt in der Entwicklung alle E-Mails ab, es wird nichts verschickt. Die Mails stehen unter http://localhost:8025.

Einmalig bzw. nach Änderungen an Abhängigkeiten oder Datenbankschema:

```sh
pnpm install
docker compose -f compose.dev.yaml up -d
pnpm prisma generate
pnpm prisma migrate deploy
```

Starten, jeweils in einem eigenen Terminal:

```sh
pnpm nx serve api    # http://localhost:3000/api
pnpm nx serve web    # http://localhost:4200
```

Das Frontend ruft die API mit relativen Pfaden auf (`/api/...`). In der Entwicklung leitet der Angular-Server diese Anfragen an Port 3000 weiter (`apps/web/proxy.conf.json`). Auf dem Server liefert NestJS beides aus, dort ist kein Proxy nötig.

Lint, Tests und Build wie in der CI:

```sh
pnpm nx run-many -t lint test build
```

## Benutzer und Anmeldung

Solange es noch keinen Benutzer gibt, legt die API beim Start einen Admin aus `ADMIN_EMAIL` und `ADMIN_PASSWORD` an.

Besucher können sich selbst registrieren. Neue Konten bekommen die Rolle USER und lassen sich erst nutzen, wenn die E-Mail-Adresse bestätigt ist: Die API schickt einen Code aus 12 Zeichen (24 Stunden gültig, einmal einlösbar), den man aus der Mail kopiert und auf der Seite /verify-email einfügt. Die Anmeldung geht damit ganz ohne Klick auf einen Link in einer Mail. Zusätzlich steht in der Mail ein Link, der Adresse und Code nur in die Felder einträgt. Jeder Code erlaubt 5 Fehlversuche, danach ist er gesperrt und eine neue Registrierung schickt einen neuen. In der Datenbank liegt nur der Hash des Codes (one_time_tokens).

Die Registrierung antwortet immer gleich (202), egal ob die Adresse neu ist. Gehört sie schon zu einem bestätigten Konto, bekommt der Besitzer eine Info-Mail. Eine nie bestätigte Registrierung wird bei erneutem Registrieren überschrieben und bekommt einen neuen Link; das ist auch der Weg, einen verlorenen Link zu ersetzen. Die Mails gibt es auf Deutsch und Englisch, nach der Sprache der Seite bei der Registrierung.

Angemeldet wird mit E-Mail und Passwort. Die Sitzung liegt in einem `HttpOnly`-Cookie und gilt 14 Tage. Passwörter werden mit Argon2id gehasht, von Sitzungs-Tokens wird nur der Hash gespeichert. Ein neues Passwort braucht 12 bis 128 Zeichen, beim Ändern werden alle anderen Sitzungen beendet.

Wer das Passwort vergessen hat, fordert über POST /api/auth/forgot-password einen Code an (10 Zeichen, 60 Minuten gültig, einmal einlösbar, 5 Fehlversuche) und legt damit über POST /api/auth/reset-password ein neues Passwort fest. Die Anfrage antwortet immer gleich (202). Gibt es zur Adresse kein Konto, bekommt sie eine Info-Mail mit dem Link zur Registrierung, bei einem deaktivierten Konto passiert nichts. Mit dem neuen Passwort werden alle Sitzungen des Kontos beendet. Der Reset geht auch für Konten, die nie bestätigt wurden: Das Passwort wird geändert, das Konto bleibt unbestätigt und bekommt einen neuen Bestätigungs-Code.

## E-Mail-Versand

Die API schickt E-Mails über SMTP. Ohne diese Einstellungen startet sie nicht und nennt die fehlenden Variablen.

| Variable	| Bedeutung |
|---|---|
| `SMTP_HOST` |	Server der Mailbox beim Hoster (Pflicht) |
| `SMTP_PORT`	| Standard je nach SMTP_SECURITY: 465, 587 oder 1025 |
| `SMTP_SECURITY`	| starttls (Standard, verlangt Verschlüsselung), tls (Port 465) oder none (nur Entwicklung) |
| `SMTP_USER`, `SMTP_PASSWORD`	| Zugangsdaten, nur zusammen |
| `MAIL_FROM`	| Absender, zum Beispiel noreply@example.com (Pflicht) |
| `APP_BASE_URL`	| Adresse der Anwendung für die Links in den Mails (Pflicht) |
| `POST` | `/api/auth/forgot-password` | Code für ein neues Passwort anfordern, schickt eine Mail (`202`) |
| `POST` | `/api/auth/reset-password` | Neues Passwort mit dem Code aus der Mail festlegen (`200`, `emailVerified`) |

## Begrenzung von Anfragen

Anmelden und Registrieren sind pro Client-Adresse begrenzt, jede Route zählt für sich: 10 Anmeldungen je 15 Minuten, 5 Registrierungen je Stunde. Danach antwortet die API mit `429` und dem Code `auth.too_many_requests`. Die Zähler liegen im Arbeitsspeicher und beginnen nach einem Neustart des Containers von vorn.

Damit die echte Adresse des Besuchers gezählt wird, muss `TRUST_PROXY` die Zahl der Reverse Proxys vor der API angeben (Standard `0`). Auf meinem Server sind es zwei (Nginx Proxy Manager und Caddy), also `TRUST_PROXY=2` in der Compose-Datei. Caddy muss dafür dem Nginx Proxy Manager vertrauen (`trusted_proxies`), sonst überschreibt es die Adresse. Ob es stimmt, zeigt die Warnung `Too many requests from <Adresse>` im Container-Log: Es muss die Adresse des Rechners sein, nicht die eines Proxys.

## API

| Methode | Pfad | Zweck |
|---|---|---|
| `GET` | `/api/health` | prüft die Datenbankverbindung |
| `POST` | `/api/auth/register` | selbst registrieren, schickt die Bestätigungs-Mail (202) |
| `POST` | `/api/auth/verify-email` | E-Mail-Adresse mit dem Code aus der Mail bestätigen (`204`) |
| `POST` | `/api/auth/login` | anmelden |
| `GET` | `/api/auth/me` | angemeldeten Benutzer abfragen |
| `POST` | `/api/auth/password` | Passwort ändern |
| `POST` | `/api/auth/logout` | abmelden |

Fehlerantworten enthalten einen `code` (siehe `libs/shared`), den das Frontend übersetzt.

## Sprache, Theme und Barrierefreiheit

Für Sprache und Theme gilt diese Rangfolge:

1. Manuelle Wahl in diesem Browser (Cookie)
2. Einstellung im Benutzerkonto (noch nicht umgesetzt)
3. Vorgabe von Browser bzw. Betriebssystem

Die Sprachen sind Englisch und Deutsch. Englisch steht direkt im Code, die deutschen Texte in `apps/web/public/i18n/de.json`. Die App lädt sie beim Start, ein Sprachwechsel lädt die Seite neu.

Die Sprachdatei enthält auch die Texte der E-Mails (Ids mit `mail…`). Die API kopiert die Dateien beim Build in ihr Ergebnis und liest sie beim Start; der englische Text der Mails steht in `apps/api/src/app/mail/mail.texts.ts`. Eine neue Sprache braucht deshalb nur eine Datei: `de.json` kopieren, alle Werte übersetzen (die Platzhalter `{$LINK}`, `{$HOURS}` bleiben unverändert) und die Sprache in `libs/shared/src/lib/language.ts` eintragen. Fehlt in einer Sprachdatei ein Mailtext, nimmt die API den englischen. Fehlt ein Platzhalter, startet die API nicht.

Zur Barrierefreiheit gehören: Bedienung per Tastatur mit sichtbarem Fokus, ein Sprunglink zum Inhalt, beschriftete Formularfelder und Fehlermeldungen, die von Screenreadern angesagt werden.

## Bisherige Schritte

- [x] Nx-Workspace mit pnpm angelegt
- [x] Angular-App mit Vitest, Playwright, esbuild und ESLint erzeugt
- [x] NestJS-Backend mit Jest ergänzt
- [x] Gemeinsame Bibliothek `libs/shared` eingerichtet
- [x] Repository auf GitHub eingecheckt
- [x] Angular-Build wird über NestJS ausgeliefert (`ServeStaticModule`)
- [x] Dockerfile als Multi-Stage-Build erstellt
- [x] GitHub-Actions-Workflow: Lint, Test, Build, danach Docker-Image nach GHCR
- [x] Proxmox-VM mit Docker, Reverse Proxy und Watchtower vorbereitet
- [x] Anwendung läuft per HTTPS im lokalen Netz
- [x] Automatischen Deploy-Kreislauf (Push → Image → Watchtower) mit einer sichtbaren Änderung bestätigt
- [x] PostgreSQL als Container neben der Anwendung auf dem Server eingerichtet
- [x] Prisma ORM 7 mit PostgreSQL-Adapter im Backend eingebunden
- [x] Generierter Prisma-Client im Backend, Erzeugung per `prisma generate` in CI und Docker-Build
- [x] Health-Endpunkt `GET /api/health` prüft die Datenbankverbindung
- [x] Docker-Compose-Datei für eine lokale Entwicklungsdatenbank
- [x] Datenbankschema für die Benutzerverwaltung (`users`, `sessions`)
- [x] Datenbankmigrationen laufen beim Containerstart (`prisma migrate deploy`)
- [x] Shutdown-Hooks, damit der Container sauber beendet wird
- [x] Erster Admin-Benutzer wird beim Start angelegt
- [x] API-Endpunkte für Anmelden, Abmelden und angemeldeten Benutzer mit Session-Cookie
- [x] Angular i18n eingerichtet (ein Build, Übersetzungen werden beim Start geladen)
- [x] Logik für Sprach- und Theme-Einstellung
- [x] Header mit Auswahl für Sprache und Theme, helles und dunkles Farbschema
- [x] Login-Seite und geschützte Startseite
- [x] Profilseite mit Passwortänderung
- [x] Selbstregistrierung für Besucher
- [x] Begrenzung der Anfragen für Registrierung und Anmeldung
- [x] E-Mail-Versand per SMTP und Bestätigung der E-Mail-Adresse (Mailpit in der Entwicklung)
- [x] Passwort vergessen: Code per E-Mail, neues Passwort auf `/reset-password`

## Nächste Schritte

- [ ] User-Administration für Admins (Benutzer löschen, Rolle ändern)
- [ ] Sprache und Theme im Benutzerkonto speichern
- [ ] Profilseite mit Hinweis, wenn die Browser-Wahl die Konto-Einstellung überbrückt
- [ ] E2E-Tests mit Playwright