# P1 · Lokaler Webvergleich am 22.12.2026

Hauptagent mit unabhängigem lesendem Review durch test_agent. Grundlage ist
`main` bei `afa3673d123ad7bc3fc25eec54a78d698dbd0de2` plus lokale P1-Änderungen
am [Runner](../../scripts/check-web-reference.py), der Versionsauswahl und dem
[Browser-Test](../../scripts/test-score-browser.mjs). Kein Produktcode geändert.

## Umgebung und Befehl

Darwin 25.6.0 x86_64, Python 3.13.3, Node 22.24.0, npm 10.9.9,
TypeScript 5.9.3, Vite 7.3.6, React 19.2.7 und Supabase JS 2.108.2.
Playwright 1.60.0 mit lokalem Chrome 159.0.8154.113. Synthetischer
Cloudmodus mit simulierten Antworten, UTC, Loopback-Server auf freiem Port.
Die Versionsangaben der Webabhängigkeiten stammen aus dem [Lockfile](../../web-admin/package-lock.json).

```sh
export PATH="$PWD/.local-tools/node/bin:$PATH"
python3 scripts/check-web-reference.py --browser --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

Der vorhandene Pfad node@22 lieferte tatsächlich v23.10.0. Deshalb Node separat
aus dem offiziellen Archiv node-v22.24.0-darwin-x64.tar.gz eingerichtet.
SHA-256 gegen die heruntergeladene Prüfsummenliste geprüft
(`c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741`).
[Anleitung](../web-reference.md) für andere Arbeitskopien.

## Diagnose und Gegenproben

- Erster Versuch mit unvollständiger Kopie der Edge Functions. Der HVV-Test meldete
  ENOENT für submit-score/index.ts. Der Runner nimmt diese Datei jetzt explizit mit.
- Danach bestanden beide Webprüfungen. Der Browserlauf endete mit Exitcode 1 nach
  dem Offline-Neuladen. Die Abfrage nach dem gesperrten Formular lieferte null Treffer.
  Die vorherige Prüfung las nur den bereits vor dem Neuladen gespeicherten Zustand.
  Sie belegte keine abgeschlossene React-Darstellung. Der Test wartet jetzt gezielt auf
  das gesperrte Formular und prüft dann weiter Anzahl, ausstehendes Ergebnis und Bestätigung.
- Die unabhängige Prüfung identifizierte fehlende Kontrolle der Gruppengrößen zwischen
  den Läufen. Die ergänzte Vergleichsfunktion akzeptierte beide realen Manifeste und
  erkannte in isolierten Gegenproben abweichende Testzahlen, geänderte und fehlende Dateien.
  Der Vergleich des Eingabehashs bestätigte unveränderte Quellen durch die Erweiterung
  auf .well-known vor der anschließenden Anpassung des Browser-Tests.

## Grenzen

Die Referenz gilt für zwei Installationen auf demselben Rechner mit gemeinsamem
npm-Cache. Andere Betriebssysteme, CI, vollständige Offline-Installation und
Release-Konfiguration sind ungeprüft. Keine Messung der Zeilen- oder Zweigabdeckung.
Acht weitere Browser-Skripte, acht SQL-Dateien, Lasttests, Java, echte Edge-Laufzeit,
externe Integrationen und Produktion liegen außerhalb dieses Laufs.
Die SQL-Voraussetzungen sind in der [Teststrategie](../../knowledge/wiki/testing/strategy.md)
festgehalten. Kein Nachweis für RLS oder Synchronisation gegen eine echte Datenbank.

## Ergebnis des abschließenden Laufs

Beide frischen Kopien installierten je 67 Pakete. Beide Aufrufe von npm ci und
npm run check endeten mit Exitcode 0. Alle 17 Testdateien liefen je Kopie.
TypeScript und der Vite-Produktionsbuild mit Testkonfiguration bestanden jeweils.

| Node-Gruppe | Lauf 1 | Lauf 2 |
|---|---:|---:|
| Auth | 9 | 9 |
| Score | 33 | 33 |
| Anzeige | 3 | 3 |
| HVV | 21 | 21 |
| Protokolle | 6 | 6 |
| Court | 4 | 4 |
| Schiedsrichter | 15 | 15 |
| Team-Begleiter | 14 | 14 |
| **Bestanden** | **105** | **105** |
| Fehlgeschlagen, abgebrochen, ausgelassen oder TODO | 0 | 0 |

- Eingabemanifest `1711e17ed04a1ff12de9209737f9cafc60569cb759dd6dc7869fc33398c319fa`
- Jeweils 21 bytegleiche Dateien einschließlich score-worker.js.
  Ausgabemanifest `a247abff6d64f84ad93857baff74d20ce96777851f3cd962365c00f85a4cf956`
- Die Auswertung erkannte simulierte Fehlstände bei bestandenen Fällen sowie fehlende
  und doppelt aufgerufene Testdateien. Die Eingabekopie enthielt keine dotenv-Dateien.
- [Offline-Erfassung](../../scripts/test-score-browser.mjs) bestanden.
  Sieben Prüfpunkte einschließlich Tab-Sperre, Offline-Neuladen, Rücknahme,
  Revisionsfolge und Abschluss nach erneuter Verbindung.
- [Gerätewechsel](../../scripts/test-score-device-handover.mjs) bestanden.
  Zwölf Prüfpunkte einschließlich Gerätesperre, Fortsetzung, Aufschlagwechsel,
  Auszeit, Satzgrenze und Spielabschluss. Gesamtlauf mit Exitcode 0.
- Temporäre Buildkopien entfernt. Wiki-Struktur mit `python3 scripts/check-knowledge.py`
  und Änderungen mit `git diff --check` und `git diff --cached --check` geprüft.
