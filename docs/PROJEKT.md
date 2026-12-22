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

Die folgenden Anwendungsbefehle sind aus dem Bestand abgeleitet und bei der Einrichtung
ungeprüft. Nur in einem dafür beauftragten Lauf verwenden. Details und weitere Bereiche
stehen in der [Teststrategie](../knowledge/wiki/testing/strategy.md).

1. Für Dokumentation mit Python 3 `python3 scripts/check-knowledge.py` ausführen.
   Zusätzlich alle relativen Links der fünf Kerndokumente, neue Dateien und beide
   Git-Diffs einschließlich Leerzeichen prüfen. Erfolg bedeutet erreichbare Ziele,
   konsistente Aussagen und ausschließlich beauftragte Änderungen.
2. Für P1 in einer frischen isolierten Kopie ohne lokale Zugangsdaten Node 22 wie im
   Pages-Workflow und npm verwenden. Nach Installationsfreigabe mit
   `npm --prefix web-admin ci` aus dem Lockfile installieren. Das ersetzt dort
   vorhandene Abhängigkeiten. Versionen und öffentliche Testkonfiguration festhalten.
3. Für Erfassung zuerst `npm --prefix web-admin run test:score`, dann bei Webänderungen
   `npm --prefix web-admin run check`. Erwartet werden die vorgesehenen Node-Tests,
   erfolgreicher TypeScript-Check und ein frisches Vite-Bundle in `web-admin/dist`.
4. Für den simulierten Browserlauf vor dem Build `VITE_SUPABASE_URL=https://example.supabase.co`
   und `VITE_SUPABASE_ANON_KEY=synthetic-test` setzen. Mit verfügbarem Playwright und Chromium
   `npm --prefix web-admin run preview` starten, Port 4173 auf Loopback prüfen und separat
   `node scripts/test-score-browser.mjs` ausführen. Nur den eigenen Server danach stoppen.
   Erwartet werden erfüllte Assertions ohne echte Supabase-Anfragen.
5. Für Rechte und Synchronisation die Migrationen in einer leeren lokalen Supabase-Instanz
   anwenden. SQL-Runner und Voraussetzungen in P1 klären. Die Suiten
   [Speicherung](../supabase/tests/reliable_score_operations.sql) und
   [Rechte](../supabase/tests/function_privileges.sql) sowie die betroffenen Endpunkte
   gegen synthetische Rollen prüfen. Simulierte Antworten allein reichen hierfür nicht.

Je Lauf Datum, Revision samt lokalen Abweichungen, Umgebung, Befehl, Exitcode,
erwartete und ausgeführte Fälle, Auslassungen und Berichtsalter prüfen und unter
[Testnachweise](../knowledge/wiki/testing/evidence.md) festhalten. Nur eigene
regenerierbare Ausgaben und isolierte Testdaten bereinigen.
