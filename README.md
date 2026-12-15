# Portfolio

Full-Stack-Projekt in TypeScript: Angular-Frontend, NestJS-Backend und eine gemeinsame Bibliothek in einem Nx-Monorepo. Jeder Push auf `main` wird automatisch getestet, als Docker-Image gebaut und auf einem lokalen Server ausgerollt.

## Projektziel

- Angular-Kenntnisse auffrischen und auf den aktuellen Stand bringen (Standalone Components, Signals, neuer Control Flow, `httpResource`)
- Frontend und Backend einheitlich in TypeScript, mit gemeinsam genutzten Typen
- Vollständige CI/CD-Pipeline: Commit → Tests → Docker-Image → automatisches Deployment auf einem lokalen Proxmox-Server
- Zweck des Projekts: Lernprojekt zum Erlernen des Technologie-Stacks (Angular, NestJS, Nx) und der CI/CD-Pipeline mit Docker

## Tech-Stack

- **Monorepo:** Nx mit pnpm
- **Frontend (`apps/web`):** Angular, Angular i18n (`@angular/localize`), SCSS, esbuild, Vitest (Unit-Tests), Playwright (E2E, noch einzurichten), ESLint
- **Backend (`apps/api`):** NestJS, Jest, liefert zusätzlich den Angular-Build aus (`@nestjs/serve-static`)
- **Gemeinsame Bibliothek (`libs/shared`):** Typen und Modelle, Import über `@portfolio/shared`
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
prisma/       Datenbankschema (Prisma)
.github/
  workflows/  CI/CD-Pipeline
compose.dev.yaml  PostgreSQL für die Entwicklung
Dockerfile    Multi-Stage-Build für beide Apps in einem Image
```

## Sprache und Theme

Für beide Einstellungen gilt diese Rangfolge:

1. Manuelle Wahl in diesem Browser (Cookie)
2. Einstellung im Benutzerkonto (noch nicht umgesetzt)
3. Vorgabe von Browser bzw. Betriebssystem

Die Sprachen sind Englisch und Deutsch. Englisch steht direkt im Code, die deutschen Texte in `apps/web/public/i18n/de.json`. Die App lädt sie beim Start, ein Sprachwechsel lädt die Seite neu.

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
- [x] Prisma ORM 7 mit PostgreSQL-Adapter im Backend eingebunden (Schema vorerst ohne Tabellen)
- [x] Generierter Prisma-Client im Backend, Erzeugung per `prisma generate` in CI und Docker-Build
- [x] Health-Endpunkt `GET /api/health` prüft die Datenbankverbindung
- [x] Docker-Compose-Datei für eine lokale Entwicklungsdatenbank
- [x] Datenbankschema für die Benutzerverwaltung (`users`, `sessions`)
- [x] Datenbankmigrationen laufen beim Containerstart (`prisma migrate deploy`)
- [x] Shutdown-Hooks, damit der Container sauber beendet wird
- [x] Erster Admin-Benutzer wird beim Start angelegt, solange noch kein Benutzer existiert
- [x] API-Endpunkte für Anmelden, Abmelden und angemeldeten Benutzer (`/api/auth/*`) mit Session-Cookie
- [x] Angular i18n eingerichtet (ein Build, Übersetzungen werden beim Start geladen)
- [x] Logik für Sprach- und Theme-Einstellung
- [x] Header mit Auswahl für Sprache und Theme, helles und dunkles Farbschema

## Nächste Schritte

- [ ] Header mit Auswahl für Sprache und Theme, helles und dunkles Farbschema
- [ ] Login-Seite in Angular
- [ ] Sprache und Theme im Benutzerkonto speichern
- [ ] Profilseite mit Hinweis, wenn die Browser-Wahl die Konto-Einstellung überbrückt
- [ ] E2E-Tests mit Playwright ausprobieren