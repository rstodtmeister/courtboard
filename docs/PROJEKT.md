# BeachGameAPP · Projekt und Abnahme

Die Turnierleitung verwaltet Volleyballturniere, Teams, Spiele und Felder im Browser.
Schiedsrichter erfassen mobil Punkte und Ergebnisse. Zuschauer verfolgen freigegebene
Spielstände. Der Bestand heißt CourtBoard. Die Planung setzt auf dieser Website auf.
Eine Umbenennung der Anwendung, Änderungen am Java-Client und ein neues Hosting
liegen außerhalb dieser Einrichtung.

[Arbeitsregeln](../AGENTS.md) · [Stand](STAND.md) · [Technische Grundlage](ARCHITEKTUR.md) · [Risiken](RISIKEN.md) · [Historie](HISTORIE.md)

## Fachliche Zielbilder für die Abnahme

Vorgeschlagene Prüffälle für den Bestand und seine Weiterentwicklung. Alle Daten sind fiktiv.
Vor Umsetzung vorhandene Funktionen und Nachweise abgleichen und nur bestätigte Lücken bearbeiten.

| ID | Ausgangslage und Handlung | Erwartetes Ergebnis |
|---|---|---|
| A1 | Berechtigte Leitung legt Turnier T mit Alpha und Beta an, ordnet Spiel 1 Feld 1 zu und lädt neu | Teams, Spiel und Feld bleiben korrekt verknüpft. Eine fremde Leitung kann T ohne Berechtigung nicht ändern. |
| A2 | Spiel 1 per gültigem QR-Link auf dem Telefon öffnen, Schiedsrichter wählen, bei 0:0 Alpha einen Punkt geben und zurücknehmen | Paarung und Feld sind erkennbar. Anzeige und gespeicherter Verlauf ergeben wieder 0:0. Spiel 2 bleibt unverändert. |
| A3 | Geöffnetes Spiel offline weiterzählen, neu laden, Verbindung herstellen und Bestätigung einmal verlieren | Ausstehende Eingabe bleibt sichtbar und erhalten. Derselbe Punkt wird genau einmal wirksam. |
| A4 | Zweites Gerät übernimmt und speichert. Erstes Gerät sendet einen veralteten Stand | Konflikt oder Sperre ist verständlich. Der neuere Stand bleibt erhalten. Nachladen erzeugt keinen weiteren Schreibvorgang. |
| A5 | Spiel mit gültigen Sätzen abschließen und öffentliche Feldansicht öffnen | Bestätigtes Ergebnis stimmt mit der Verwaltung überein. Anonyme Nutzer sehen keine privaten Protokolle und können keine Punkte schreiben. |
| A6 | Abgelaufenen Link öffnen und Eingabe versuchen | Zugriff wird serverseitig abgelehnt. Kein Spiel ändert sich. Die Meldung erklärt den Weg zu einem neuen Zugang. |

## Arbeitspakete in empfohlener Reihenfolge

Jedes Paket braucht einen eigenen Auftrag. Der Hauptagent koordiniert nach den
[Agentenrollen](../knowledge/wiki/agent-roles.md) und ordnet jedem Arbeitspaket Dateien zu.

| Paket | Verantwortung und Abhängigkeit | Abschlussbeleg |
|---|---|---|
| P1 · Lokale Referenz | release_agent und test_agent prüfen Werkzeugversionen, Lockfile, isolierte Testkonfiguration und Testbestand | Zwei saubere Builds desselben Stands vergleichen, Unterschiede erklären, Testfälle und Auslassungen protokollieren |
| P2 · Qualitätsprüfungen | Nach P1 führen frontend und release_agent die geplanten Kontrollen aus der Architektur schrittweise ein | Frische Abdeckungsbasis, einzeln bewertete Altbefunde und gezielte Gegenproben für Format, Analyse und Importgrenzen |
| P3 · Turnierablauf und Rechte | Nach P1 prüfen frontend und database A1 und A6 mit getrennten Konten, security_reviewer prüft lesend | Persistenz nach Neuladen und abgewiesene Zugriffe durch Browser- und SQL-Tests belegt |
| P4 · Mobile Erfassung | Auf dem Testturnier aus P3 prüfen frontend, backend und database A2 bis A4, danach unabhängige Prüfung | Browserablauf im Hochformat, Verlauf und Datenbankrevision bei Netzverlust und Gerätewechsel stimmen überein |
| P5 · Ergebnis und Freigabeprüfung | Nach P2 bis P4 prüft test_agent A1 bis A6 durchgängig, release_agent plant die Einbindung in CI | Isolierter Gesamtlauf mit echter lokaler Datenbank, dokumentierte Restlücken und Nachweis, dass eine fehlgeschlagene Pflichtprüfung die Veröffentlichung blockieren würde |

## Lokale Prüfung ab Projektwurzel

1. Für Dokumentation mit Python 3 `python3 scripts/check-knowledge.py` ausführen.
   Zusätzlich relative Links der Kerndokumente, neue Dateien und beide Git-Diffs prüfen.
2. Für den reproduzierbaren Webvergleich der [P1-Anleitung](web-reference.md) folgen.
   `python3 scripts/check-web-reference.py` führt zwei isolierte Installationen und
   vollständige Webprüfungen durch. Für Erfassungsänderungen ergänzend die dort
   beschriebene Browseroption nutzen. Gezielt bei bereits eingerichteten Abhängigkeiten
   mit `npm --prefix web-admin run test:score` beginnen.
3. Für A1 und A6 die [P3-Prüfungen](reports/p3-2026-12-23.md) im Browser und mit PGlite ausführen.
   Für A2 bis A4 die [P4-Fälle](reports/p4-2026-12-23.md) im selben Lauf einschließen.
4. Die [P2-Prüfungen](quality.md) für Web und Edge Functions ausführen. Bei Regeländerungen
   zusätzlich die Gegenproben und die betroffenen Regressionen prüfen.
5. Für [P5](reports/p5-2026-12-23.md) den Referenzlauf mit `--browser --postgres`
   sowie die Negativprobe `python3 scripts/check-pages-gate.py` ausführen.
   Der Gesamtlauf nutzt eine private PostgreSQL-Instanz und fünf Browserprüfungen.
6. Für Rechte und Synchronisation die [SQL- und Integrationsprüfungen](../knowledge/wiki/testing/strategy.md)
   auf einer isolierten lokalen Instanz ergänzen. Simulierte Antworten allein reichen hierfür nicht.

Je Lauf Datum, Revision samt lokalen Abweichungen, Umgebung, Befehl, Exitcode,
erwartete und ausgeführte Fälle, Auslassungen und Berichtsalter prüfen und unter
[Testnachweise](../knowledge/wiki/testing/evidence.md) festhalten. Nur eigene
regenerierbare Ausgaben und isolierte Testdaten bereinigen.
