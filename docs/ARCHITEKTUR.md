# BeachGameAPP · Architektur und technische Grundlage

## Bestehende Grenzen

Der Pfeil bezeichnet die Nutzungsrichtung. Die [Wiki-Übersicht](../knowledge/wiki/architecture/overview.md)
erschließt die Komponenten. Für den Webplan gelten folgende Schnittstellen.

- React 19 und TypeScript im Browser → Fachlogik und [Datenzugriff](../web-admin/src/dataApi.ts).
  [Vite](../web-admin/vite.config.ts) erzeugt statische Dateien und den Service Worker
  für die Erfassung. Der [Pages-Workflow](../.github/workflows/deploy-pages.yml)
  verknüpft bei Push auf main und manuellem Start die Jobs verify, build und deploy.
  Erst nach erfolgreichem Prüfjob erhält der Build die öffentlichen Supabase-Variablen.
- Browser → [Supabase-Client](../web-admin/src/supabase.ts), Auth, Datenbank und Edge Functions.
  PostgreSQL, Rollen, Row Level Security (RLS) und Funktionsrechte begrenzen Zugriffe.
  Privilegierte Integrationen wie HVV bleiben serverseitig.
- [Mobile Eingabe](../web-admin/src/ScoreEntryApp.tsx) → [Outbox](../web-admin/src/scoreOutbox.ts)
  → Speicherung mit Operationskennung und Revision im Cloudbetrieb. Lokale Entwürfe,
  bestätigter Spielstand und externe Zustellung sind getrennt zu bewerten.
  Siehe [Erfassung](../knowledge/wiki/features/scoring.md) und [R1](RISIKEN.md).
- Im lokalen Betrieb gibt es zusätzlich die [Java-Anwendung](../pom.xml) mit eigener API.
  Bei Änderungen am gemeinsamen Vertrag beide Betriebsarten getrennt prüfen.
  Die Cloud-Garantien gelten nicht automatisch lokal.

## Lokale Referenz und geplante Kontrollen

Die Auswahl ergänzt die [vorhandenen Skripte](../web-admin/package.json).
P1 und [P2](quality.md) sind lokal eingerichtet. Die CI-Einbindung ist in [P5](reports/p5-2026-12-23.md) beschrieben.

| Ziel | Werkzeug und überprüfbare Regel |
|---|---|
| Wiederholbarer Build | [P1](web-reference.md) verwendet Node 22.24.0, npm 10.9.9 und npm ci mit [Lockfile](../web-admin/package-lock.json). Zwei saubere Builds vergleichen Testzahlen, relative Dateilisten und SHA-256-Werte einschließlich Worker. |
| Format und Analyse | Prettier, ESLint mit typescript-eslint und React Hooks sowie Strict TypeScript im Web. Deno check und lint für Edge Functions mit separatem Prüflock. Abweichungen vom [bewerteten Bestand](RISIKEN.md) blockieren die Prüfung. |
| Abdeckung | node:test, c8 und ein [TS-Loader](../web-admin/quality/coverage-loader.mjs) messen sieben Score-Module. Zuordnungsprobe und Untergrenzen je Modul siehe [P2-Bericht](reports/quality-2026-12-22.md). A3, A4 und A6 zusätzlich über die Fallmatrix belegen. |
| Architektur | [Importregeln](../web-admin/.dependency-cruiser.cjs) verbieten Zyklen, nicht aufgelöste Importe, React und Datenadapter in reinen Punkteregeln sowie Backend-Importe außer dem gemeinsamen Score-Schema über scoreSession. Dynamisch gebildete Pfade und RLS separat prüfen. |
| Integration | Playwright und PostgreSQL 17 prüfen den Spielabschluss über einen Testadapter. Der private Unix-Socket ist nur lokal erreichbar. Auth und Storage sind modelliert. Eine vollständige Supabase-Installation bleibt separat zu prüfen. |

Formatierung nur für beauftragte Dateien. Altbefunde einzeln mit Fundstelle, Auswirkung
und Wiedervorlage in [Risiken](RISIKEN.md) bewerten. Prüfungen bei Werkzeugwechsel
mit Gegenproben wiederholen.
