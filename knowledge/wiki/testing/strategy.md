---
title: Teststrategie und Abdeckung
updated: 2026-12-23
status: source-reviewed
source_commit: ce4b975362ca7a1c7ca2231b9f95322c3f497242
---

# Teststrategie und Abdeckung

Tests haben eine feste Verantwortung und bilden ein Abschlusskriterium für funktionale Änderungen.
Implementierende Agenten testen ihre Änderungen; ein unabhängiger Test-Agent prüft Integration,
Fehlerfälle und Regressionen. Kleine reine Dokumentationsänderungen benötigen passende
Dokumentationsprüfungen statt eines vollständigen Anwendungsbuilds.

## Vorhandene Prüfungen

| Ebene | Einstieg | Grenze |
| --- | --- | --- |
| Node-Tests, TypeScript, Build | `npm --prefix web-admin run check` | Kein vollständiger Browser-/Datenbanklauf |
| [P2](../../../docs/quality.md) | `npm --prefix web-admin run quality` und `python3 scripts/quality-deno.py` | Vergleich mit bewerteten Altbefunden. Abdeckung nur für Score-TS. |
| Datenbank | SQL-Dateien unter `supabase/tests/` | Entwicklungsdatenbank und Migrationen erforderlich; Runner siehe unten |
| Browser | Skripte unter `scripts/test-*-browser.mjs` | Playwright/Chromium und je Skript passende Serverkonfiguration |
| Java-Gerätewechsel | `mvn test-compile`, danach `java -ea -cp target/classes:target/test-classes org.example.ScoreSessionPersistenceTest` | Eigenständiger Assertions-Test; nicht automatisch ein JUnit-Lauf |
| Wiki | `python3 scripts/check-knowledge.py` | Struktur, keine semantische Wahrheitsprüfung |

`npm run check` umfasst inzwischen auch Auth, Anzeige, HVV-Import/Zustellung/Formulare,
Protokolle, Court-QR, Schiedsrichtervorschläge und Team-Begleiter mit Verlauf/Replay.
Vorhandene SQL-Suiten ergänzen Score-Session, YouTube und Funktionsrechte. Die bloße
Existenz dieser Tests ist kein aktueller Erfolgsnachweis; siehe [Nachweise](evidence.md).

Die Browserberichte für Erfassung und Protokolle beschreiben simulierte Supabase-Antworten.
Das belegt Browserverhalten, nicht das Zusammenspiel mit einer echten Datenbank.
Historische SQL-Berichte nutzen PGlite; gehostete Cron-/Netzwerkfunktionen wurden davon getrennt behandelt.

## Lokale Referenz und SQL-Voraussetzungen

Der [P1-Runner](../../../scripts/check-web-reference.py) baut zweimal mit festgelegten
Versionen und synthetischer Konfiguration. Die [Anleitung](../../../docs/web-reference.md)
beschreibt die optionale Browserprüfung für Erfassung und Gerätewechsel.

Für [P3](../../../docs/reports/p3-2026-12-23.md) enthält der Referenzlauf mit
`--browser` zusätzlich den [Turnier- und Zugriffstest](../../../scripts/test-p3-browser.mjs).
[P4](../../../docs/reports/p4-2026-12-23.md) ergänzt den
[Konflikttest](../../../scripts/test-score-conflict-browser.mjs). Insbesondere
bei Wiederaufnahme und nach Sperrfreigabe die Anzahl der Schreibversuche prüfen.
Der [lokale SQL-Runner](../../../scripts/p3-sql.mjs) führt mit PGlite alle SQL-Dateien
einschließlich [P3](../../../supabase/tests/p3_access.sql), [P4](../../../supabase/tests/p4_mobile_score.sql)
und [P5](../../../supabase/tests/p5_result.sql) aus. Auth, Storage und
historische Grants sind modelliert. Der Scheduler und die pgcrypto-Erweiterung fehlen.

Für [P5](../../../docs/reports/p5-2026-12-23.md) zusätzlich den Referenzlauf
mit `--browser --postgres` ausführen. Der [Runner](../../../scripts/p5-postgres.sh)
startet ein isoliertes PostgreSQL 17 mit pgcrypto und ohne Scheduler. Im
[gemeinsamen Turnier](../../../scripts/p5-db/flow.mjs) prüfen zwei Verbindungen
die konkurrierende Wiederholung. Der [Ergebnistest](../../../scripts/test-p5-browser.mjs)
schreibt über den Adapter und liest aus games und public_games unter den
jeweiligen Rollen. Ohne `--postgres` simuliert der Browser auch die Speicherung.

Für den vollständigen Lauf der elf SQL-Dateien eine eigene, vollständig migrierte lokale Supabase-Instanz
mit [PostgreSQL 17](../../../supabase/config.toml) und synthetischen Daten bereitstellen.
Die [Worker-Migration](../../../supabase/migrations/20260910153000_schedule_hvv_delivery.sql)
setzt pg_cron, pg_net und für den Worker Vault voraus. Keine echten Worker-Zugangsdaten setzen.
Nur nach Prüfung der isolierten Zielinstanz und Rolle (Fixtures in auth.users und SET ROLE)
je Datei mit psql ausführen. Beispiel für den konfigurierten lokalen Port, bisher ungeprüft

```sh
PGOPTIONS='-c plpgsql.check_asserts=on' psql -X -h 127.0.0.1 -p 54322 -U postgres -d postgres -v ON_ERROR_STOP=1 -f supabase/tests/reliable_score_operations.sql
```

[SQL-Runner-Hinweis](../../../supabase/tests/superadmin_sessions.sql). Exitcode,
wirksame Assertions und Rücknahme der Daten je Datei prüfen. Browserproben mit
echten lokalen Endpunkten bleiben eine eigene Integrationsprüfung.

## Prioritäten für funktionale Änderungen

- Erfassung: Reihenfolge, doppelte Requests, Revisionskonflikte und Court-/Gerätesperren.
- Offline: Verbindungsabbruch, Antwortverlust, Neuladen, Wiederaufnahme und Gerätewechsel.
- Rechte: Superadmin/Admin, anonyme Zuschauer, Spiel-/Court-Tokens und private Protokolle.
- Integrationen: HVV-Fehler, Wiederholung, Leases und getrennte Speicher-/Lieferbestätigung.
- Migrationen: bestehende Daten, Trigger, SQL-Funktionen und Rollenberechtigungen.
- Browser: Login, Turnierverwaltung, QR-Link und kompletter Spielabschluss.

Für einen Auftrag Akzeptanzkriterien zuerst festlegen. Relevante Prüfungen erfolgreich
abschließen; verbleibende Blockaden und Lücken ausdrücklich melden. Keine Tests gegen
Live-Spiele starten. Gehostete Prüfungen benötigen einen autorisierten Umfang und isolierte Testdaten.
Siehe [Nachweise](evidence.md) und [Agenten](../agent-roles.md).

## Quellen

- [Nutzerprioritäten](../../raw/2026-09-17-requirements.md)
- [Testbefehle](../../../web-admin/package.json)
- [SQL-Suite für Erfassung](../../../supabase/tests/reliable_score_operations.sql)
- [SQL-Suite für Rechte](../../../supabase/tests/function_privileges.sql)
- [Browser-Erfassung](../../../scripts/test-score-browser.mjs)
- [Browser-Gerätewechsel](../../../scripts/test-score-device-handover.mjs)
- [Java-Test](../../../src/test/java/org/example/ScoreSessionPersistenceTest.java)
- [Historische Testumgebungen](../../../docs/reports/reliable-scoring-2026-09-11.md)

## Offene Punkte

Der [Pages-Workflow](../../../.github/workflows/deploy-pages.yml) verlangt einen
erfolgreichen Prüfjob. Die [Negativprobe](../../../scripts/check-pages-gate.py)
wertet die Abhängigkeiten lokal aus. Der [gehostete P5-Lauf](../../../docs/reports/p5-actions-2026-12-23.md)
bestand. Das Blockieren einer Veröffentlichung wurde in der Gegenprobe simuliert.
Ein vollständiger aktueller E2E-Nachweis mit echter Supabase-Instanz ist hier nicht belegt.
