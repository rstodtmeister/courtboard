---
title: Betrieb und Veröffentlichung
updated: 2026-12-23
status: source-reviewed
source_commit: ce4b975362ca7a1c7ca2231b9f95322c3f497242
---

# Betrieb und Veröffentlichung

Der vorhandene GitHub-Actions-Workflow baut `web-admin` und veröffentlicht auf GitHub Pages.
Ein Push auf `main` löst ihn aus; manueller Start ist ebenfalls konfiguriert.
Der Build verwendet Supabase-URL und öffentlichen Browser-Schlüssel aus GitHub-Variablen.
Privilegierte Schlüssel und Integrationsgeheimnisse gehören nicht in das Frontend oder die Wiki.

Die bestehende Betriebsdokumentation nennt für gekoppelte Änderungen die Reihenfolge:
Migrationen, benötigte Secrets, Edge Functions, Frontend. Ein Frontenddeploy allein
beweist nicht, dass Datenbank und Edge Functions zum selben Stand passen.
`verify_jwt = false` ist für ausgewählte Funktionen konfiguriert und bedeutet nicht,
dass sie ohne eigene Authentifizierung sicher aufgerufen werden können; die jeweilige
Token-/Secret-Prüfung in der Funktion muss separat geprüft werden.

Siehe [Architektur](../architecture/overview.md) und [Testlücken](../testing/strategy.md).

## Prüfungen vor Pages

Seit [P5](../../../docs/reports/p5-2026-12-23.md) setzt der Build einen erfolgreichen
Job verify voraus. Er prüft Wiki, Workflow, Webqualität, Deno, zwei saubere Builds,
Browser und PostgreSQL. Die Produktionsvariablen stehen nur im Build-Schritt.
Erst der Job deploy erhält Schreibrechte für Pages und OIDC. Ein grüner Prüfjob
sagt nichts über den Stand der Produktionsdatenbank aus.

Nach der P3-Bestandsprüfung die [P4-Migration](../../../supabase/migrations/20261223100000_limit_court_lock_cleanup.sql)
und [P5-Migration](../../../supabase/migrations/20261223110000_limit_completion_lock_cleanup.sql)
in zeitlicher Reihenfolge einplanen. Sie begrenzen die Sperrbereinigung beim
Öffnen und Abschließen eines Spiels.

## P3 vor Veröffentlichung

[Bestandsprüfung und Indexaufbau](../../../docs/RISIKEN.md) vor Anwendung der
[P3-Migration](../../../supabase/migrations/20261223090000_scope_tournament_access.sql)
planen. Den Fremdschlüssel protocol_event_owner nach Prüfung der Altbestände separat
validieren. Die geänderte Funktion [submit-score](../../../supabase/functions/submit-score/index.ts)
und die Datenbank werden vom Pages-Workflow nicht veröffentlicht. Die [lokalen Tests](../../../docs/reports/p3-2026-12-23.md)
sind kein Nachweis einer Veröffentlichung.

## Ergänzungen aus der aktuellen Historie

Admin-Logout und Umgehung des Offline-Caches für Adminnavigation wurden mit `92086d4`
eingeführt. Die Datenbankhärtung `0476b20` entzieht neue öffentliche Funktionsrechte
standardmäßig und erlaubt bestimmte Adminfunktionen ausdrücklich für Authentifizierte
und Service-Rolle. Das ist ein Schema-/Codebefund, keine Bestätigung produktiv angewendeter
Migrationen. Die Rechte-Regression liegt als SQL-Test vor.

## Quellen

- [Adminauth](../../../web-admin/src/dataApiAuth.ts) und [Cache-Konfiguration](../../../web-admin/vite.config.ts)
- [Funktionsrechte](../../../supabase/migrations/20260916150000_harden_database_function_privileges.sql) und [SQL-Test](../../../supabase/tests/function_privileges.sql)
- [Pages-Workflow](../../../.github/workflows/deploy-pages.yml)
- [Betriebsdokumentation](../../../docs/web-admin-setup.md)
- [Supabase-Konfiguration](../../../supabase/config.toml)
- [YouTube-Secrets und Konfiguration](../../../docs/youtube-replays.md)

## Offene Punkte

Keine produktive Veröffentlichung oder Live-Konfigurationsprüfung bei Wiki-Einrichtung.
Der [P5-Workflow](../../../docs/reports/p5-actions-2026-12-23.md) veröffentlichte
das Frontend von `ce4b975` erfolgreich. Actions-Laufzeiten und den
Rückrollplan je Migration prüfen,
keine pauschale Rücksetzbarkeit annehmen.
