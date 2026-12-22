# BeachGameAPP · Architektur und technische Grundlage

## Bestehende Grenzen

Der Pfeil bezeichnet die Nutzungsrichtung. Die [Wiki-Übersicht](../knowledge/wiki/architecture/overview.md)
erschließt die Komponenten. Für den Webplan gelten folgende Schnittstellen.

- React 19 und TypeScript im Browser → Fachlogik und [Datenzugriff](../web-admin/src/dataApi.ts).
  [Vite](../web-admin/vite.config.ts) erzeugt statische Dateien und den Service Worker
  für die Erfassung. Der [Pages-Workflow](../.github/workflows/deploy-pages.yml)
  führt bei Push auf main Installation und Build aus. Der vollständige Testlauf fehlt dort.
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
P1 ist lokal eingerichtet. Die weiteren Kontrollen und Schwellen sind Vorschläge.

| Ziel | Werkzeug und überprüfbare Regel |
|---|---|
| Wiederholbarer Build | [P1](web-reference.md) verwendet Node 22.24.0, npm 10.9.9 und npm ci mit [Lockfile](../web-admin/package-lock.json). Zwei saubere Builds auf demselben System vergleichen Testzahlen, relative Dateilisten und SHA-256-Werte einschließlich Worker. |
| Format und Analyse | Prettier im Prüfmodus für Webquellen, ESLint mit typescript-eslint und React-Hooks-Regeln ergänzen. [Strict TypeScript](../web-admin/tsconfig.app.json) beibehalten. Deno-Funktionen separat mit deno check und deno lint prüfen. Generierte Dateien ausnehmen. Keine neuen ungeklärten Befunde. |
| Abdeckung | node:test beibehalten. Zuerst V8-Abdeckung mit c8 an der Score-Logik erproben. [Tests mit dynamischen Imports](../web-admin/tests/score-outbox.test.mjs) laden transpilierten Code über Daten-URLs. Zuordnung zu TS-Zeilen und Zweigen mit absichtlich ungetestetem Zweig verifizieren. Bei Lücken direkte Modulimporte mit TS-Loader erproben. |
| Auswertung | Erst bei korrekten Quellzuordnungen auch ungeladene Fachmodule mitzählen und je Modul eine Basis für Zeilen und Zweige festhalten. Rückgänge einzeln prüfen. Für A3, A4 und A6 Fehlerpfade unabhängig von Prozentwerten belegen. Browser und SQL über die Fallmatrix separat ausweisen. |
| Architektur | dependency-cruiser für die TS-Importe vorsehen. Reine Punkteregeln dürfen weder React noch Datenadapter importieren. Keine neuen Zyklen und keine Importe aus Edge Functions in den Browser. Neue Module zuordnen und in isolierter Kopie einen verbotenen Import provozieren. Dynamische Zugriffe und RLS separat testen. |
| Integration | Bestehende Playwright-Skripte für schnelle Bedienproben nutzen. Ergänzend lokale Supabase-CLI mit Containerlaufzeit für Migrationen, konkurrierende RPCs und Rollenwechsel planen. CI-Prüfjob vom Deployment trennen und Veröffentlichung an erfolgreiche Pflichtläufe binden. |

Formatierung nur für beauftragte Dateien. Altbefunde einzeln mit Fundstelle, Auswirkung
und Wiedervorlage in [Risiken](RISIKEN.md) bewerten. Prüfungen bei Werkzeugwechsel
mit Gegenproben wiederholen.
