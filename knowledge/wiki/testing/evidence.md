---
title: Testnachweise
updated: 2026-12-23
status: historical-report
source_commit: ce4b975362ca7a1c7ca2231b9f95322c3f497242
---

# Testnachweise

## 23.12.2026 · P5 auf GitHub Actions

[Nachprüfung](../../../docs/reports/p5-actions-2026-12-23.md) für `ce4b975`.
Alle drei Jobs bestanden im ersten Versuch. Die beiden Referenzbuilds mit je
117 Tests entsprachen dem lokalen Manifest. GitHub bestätigte das Pages-Deployment.
Die Warnungen und die produktive Supabase-Integration bleiben zu prüfen.

## 23.12.2026 · P5 lokal

[Freigabeprüfung A1 bis A6](../../../docs/reports/p5-2026-12-23.md) auf Basis von
`9911c75` mit P5-Arbeitsbaum. PostgreSQL 17.12 führte 37 Migrationen und elf
SQL-Suiten aus. Eine zweite Verbindung wartete auf die konkurrierende Operation.
Der Browser bestätigte 2:0 und las die übereinstimmenden Ergebnisse aus Verwaltung
und öffentlicher Ansicht über einen Testadapter. Der negative Wiki-Test sperrte
in der lokalen Simulation Build und Deployment. Der gehostete Lauf folgte nach dem Push.

## 23.12.2026 · P4

[Prüfbericht zu A2 bis A4](../../../docs/reports/p4-2026-12-23.md) auf Basis von
`db3f71e` plus lokalen Änderungen. Chrome mit Touch-Emulation und simuliertem
Transport bestätigte Punktkorrektur, Offline-Wiederholung und Konfliktabgleich.
Die zehn SQL-Suiten bestanden getrennt in PGlite. Docker war nicht erreichbar.
Die Kombination aus Browser, Edge Function und echter Supabase-Instanz bleibt offen.

## 23.12.2026 · P3

[Prüfbericht zu A1 und A6](../../../docs/reports/p3-2026-12-23.md) auf Basis von
`46a42cf` plus lokalen Änderungen. Die Browserproben mit simuliertem
Supabase und die neun SQL-Dateien unter PGlite bestanden. Der Status einer
gehosteten Instanz wurde nicht geprüft.

## 22.12.2026 · P2

[Prüfbericht](../../../docs/reports/quality-2026-12-22.md) auf Basis von `b843346`
plus lokalen P2-Änderungen. Web- und Deno-Vergleich sowie Gegenproben erfolgreich.
Der Vergleich lässt die dokumentierten Bestandsmeldungen sichtbar. Die c8-Werte
gelten nur für sieben Score-Module. P1 einschließlich beider Browserproben bestanden.

## 22.12.2026 · P1

[Lokaler P1-Bericht](../../../docs/reports/web-reference-2026-12-22.md) mit
Werkzeugversionen, Testgruppen, Buildvergleich und Grenzen. Die Basis vor den lokalen P1-Änderungen war `afa3673`.
[Ausführung](../../../docs/web-reference.md) mit synthetischen Testwerten.

## Historische Nachweise

| Datum | Umfang | Umgebung | Ergebnis laut Quelle | Commit |
| --- | --- | --- | --- | --- |
| 11.09.2026 | Zuverlässige Erfassung | Node, PGlite, Mock-Chromium, isolierte gehostete Lastfixture | Prüfungen bestanden; Lastlauf ohne Speicherfehler | Im Bericht nicht eindeutig angegeben |
| 11.09.2026 | Spielprotokolle | Node, PGlite, Mock-Chromium, isolierte gehostete Fixture | Prüfungen bestanden; keine doppelten Abschlussereignisse | Im Bericht nicht eindeutig angegeben |

Das sind Aussagen der vorhandenen Berichte, keine in dieser Wiki-Einrichtung wiederholten Läufe.

## Weitere historische Berichte

| Datum | Bericht | Einordnung und Grenzen |
| --- | --- | --- |
| 10.09.2026 | [Öffentliche Anzeige](../../../docs/reports/display-load-test-2026-09-10.md) | Öffentliche HTTP-Leseabfragen, Frontendstand `ce20c13`; kein Rendering oder Schreibtest |
| 10.09.2026 | [Kombinierte Last](../../../docs/reports/combined-load-test-2026-09-10.md) | 18 synthetische Spiele, 50 Leser/vier Schreiber; kein Abschluss/HVV, kurze Messung |
| 10.09.2026 | [Kompakte Anzeige/Queue](../../../docs/reports/public-performance-2026-09-10.md) | Erfolgreicher zweiter Lauf mit 120 Spielen; erster Versuch mit einem ungeklärten 15-s-Timeout abgebrochen. Keine reale HVV-Zustellung |
| 11.09.2026 | [Neustartvergleich](../../../docs/reports/supabase-restart-2026-09-11.md) | Einzelnes Vorher-/Nachher-Paar bei `f90d12b37cc38730314e8e24bf91d6749bf6da48`; begründet keine regelmäßigen Neustarts |

JSON-Rohmessungen liegen jeweils neben den Markdown-Berichten. HTTP-Last von einem Rechner
ist kein Browser-, Mobilfunk- oder Livestreamtest; dekomprimiertes JSON ist keine Egressmessung.
Die datierten gehosteten Fixtures in den Quellen belegen ausschließlich damalige Umgebungen.

## Aktuelle Wiki-Prüfung (17.09.2026)

Quellenstand `0fa17d309b986079df46f12883f9996d7c3af467`, lokale Wissensdateien noch
unversioniert. Für diesen Dokumentationsabgleich wird ausschließlich
`python3 scripts/check-knowledge.py` lokal ausgeführt; Ergebnis im [Log](../log.md).
Keine Anwendungstests und keine Live-Prüfung durchgeführt. Neuere Tests etwa für
Companion, HVV-Import, Replays und Konfliktabgleich sind vorhanden, hier nicht bestanden erklärt.

## Lokaler Frontend-Lauf (19.09.2026)

Für die getrennten Livestream-Aktionen unter Courts wurde `npm --prefix web-admin run check`
auf HEAD `0fa17d309b986079df46f12883f9996d7c3af467` mit lokalen Änderungen ausgeführt.
Die Node-Tests einschließlich des neuen Court-Stream-Zustandstests sowie TypeScript-Prüfung
und Produktionsbuild waren erfolgreich. Da der zusammenhängende Lauf nach der Ausgabe der
Referee-Tests an die Werkzeug-Zeitgrenze kam, wurden die noch nicht ausgegebenen Schritte
`npm --prefix web-admin run test:companion` und `npm --prefix web-admin run build` separat
erfolgreich abgeschlossen. Dieser Check selbst umfasst keine Browser-Interaktion.

Anschließend wurde `node scripts/test-court-stream-browser.mjs` gegen einen lokalen
Vite-Devserver ausgeführt. Playwright steuerte den installierten Google Chrome headless bei
390 × 844 Pixeln. Der Lauf bestätigte Ausgangszustand, Linkeingabe, Speichern, unveränderten
Zustand, Linkänderung, Entfernen, geleertes Feld und fehlenden horizontalen Überlauf.
`playwright-core` wurde dafür nur im ignorierten `node_modules` installiert; Manifest und
Lockfile blieben unverändert. Keine Netzwerk-, Backend- oder Live-YouTube-Interaktion.

## Mobile Einrichtung des Aufzeichnungsbeginns (19.09.2026)

Auf HEAD `4351b5717318ff4231d202aacbb15de3b5daa85b` mit lokalen Änderungen steuerte
`scripts/test-youtube-settings-browser.mjs` Google Chrome headless bei 390 × 844 Pixeln.
Der Test bestätigte Speichern der aktuellen Gerätezeit mit einem Tipp, kompakten Status,
manuelle Bearbeitung, nur bei mehreren Videos sichtbare Auswahl, Feineinstellung mit
Fünf-Sekunden-Schritt und fehlenden horizontalen Überlauf. Supabase-Antworten waren
vollständig simuliert; kein Live-YouTube- oder Datenbankzugriff. Zusätzlich erfolgreich:
`npm --prefix web-admin run test:companion` und `npm --prefix web-admin run build`.

## Teamfotos im Stream-Overlay (19.09.2026)

Auf HEAD `1c3170d01e9197e0fdf965d057639073c5096c10` mit lokalen Änderungen waren
`npm --prefix web-admin run test:display`, `npm --prefix web-admin run typecheck`,
`npm --prefix web-admin run build` und `git diff --check` erfolgreich. Der ergänzte
Anzeige-Test prüft die gespiegelten Rasterbereiche sowie die vorgesehenen großen Bildmaße.

Zusätzlich wurde eine lokale HTML-Vorschau mit synthetischen Teamfotos durch den installierten
Google Chrome headless bei 1920 × 1080 und 800 × 450 Pixeln gerendert und visuell auf
Reihenfolge, Symmetrie und Überlappungen geprüft. Das belegt die CSS-Darstellung der gewählten
Beispiele, aber keinen Lauf mit echten Supabase-Daten, realen Teamfotos oder Streamsoftware.

## Direkter Satzstart und Ein-Tipp-Punkteingabe (19.09.2026)

Auf HEAD `9a4d93b795bb451a9763a298f17fd3f961ee8249` mit lokalen Änderungen waren
`npm --prefix web-admin run test:score`, `npm --prefix web-admin run typecheck`,
`npm --prefix web-admin run build` und `git diff --check` erfolgreich. Der neue Unit-Test
bestätigt, dass der erste Tipp angenommen, ein Doppeltipp innerhalb von 350 Millisekunden
verworfen und ein späterer Tipp wieder angenommen wird.

`scripts/test-score-device-handover.mjs` lief mit vollständig simulierten Supabase-Antworten
in Google Chrome headless erfolgreich. Der Browserlauf bestätigte den direkten Übergang von
der letzten Satzparameter-Auswahl zur Punkteingabe sowie Aufschlagrotation, Seitenwechsel,
Auszeit, Rückgängig, Geräteübergabe, Folgesatz und Abschluss.

Der separate Lauf `scripts/test-score-browser.mjs` wurde nach drei erfolglosen Versuchen
gemäß Schleifenregel nicht erneut gestartet. Versuch eins verwendete versehentlich einen
lokalen statt synthetischen Cloud-Build. Versuche zwei und drei bestätigten zunächst im
Browser, dass der unmittelbare zweite Tipp keinen weiteren Punkt erzeugt, stoppten danach
aber an veralteten Erwartungen zur inzwischen ausgeblendeten Offline-Statusanzeige. Diese
Testannahmen wurden korrigiert, jedoch in diesem Auftrag nicht durch einen vollständigen
erfolgreichen Lauf bestätigt. Kein echtes Backend und keine Live-Spieldaten wurden verwendet.

## Neuer Nachweis: Vorlage

Für zukünftige Läufe einen Beleg in `knowledge/raw/` oder `docs/reports/` ablegen und hier verlinken:

- Datum und ausführender Agent.
- Commit und gegebenenfalls uncommittete Änderungen.
- Exakter Befehl und Testumfang.
- Umgebung: Mock, PGlite, lokales oder gehostetes Supabase; relevante Versionen.
- Ergebnis: bestanden, fehlgeschlagen, übersprungen oder blockiert.
- Grenzen, Fehler und Cleanup-Ergebnis bei temporären Daten.

Siehe [Teststrategie](strategy.md).

## Quellen

- [Erfassungsbericht](../../../docs/reports/reliable-scoring-2026-09-11.md)
- [Protokollbericht](../../../docs/reports/game-protocols-2026-09-11.md)

## Offene Punkte

Historische Commit-Zuordnung fehlt. Die Anwendungsprüfungen wurden für die Wiki-Einrichtung nicht ausgeführt.
