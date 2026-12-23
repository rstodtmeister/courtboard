# BeachGameAPP · Risiken und Entscheidungen

Stand 23.12.2026. Die Risiken sind Prüfhypothesen für die [Arbeitspakete](PROJEKT.md).
Lokale Laufzeitbefunde stehen im [P1-Bericht](reports/web-reference-2026-12-22.md).

## R1 · Doppelzählung und Datenverlust

[P4](reports/p4-2026-12-23.md) belegt die einmalige Wirkung im simulierten
Browserablauf und separat in SQL. [P5](reports/p5-2026-12-23.md) prüft die parallele
Wiederholung über zwei Datenbankverbindungen. Gleichzeitige Eingaben über
zwei Telefone mit echtem Supabase bleiben offen. Bei Konflikten ersetzt der Serverstand unbestätigte
lokale Änderungen. Vor dem Gerätewechsel Bestätigung abwarten. Bei einem
Speicherfehler die Seite offen lassen und die Turnierleitung hinzuziehen.

Bei Antwortverlust oder Gerätewechsel kann der sichtbare Entwurf vom
Serverstand abweichen. Bei unklarem Ausgang zuerst Revision und Operation abgleichen.
Ausstehende Eingaben erhalten, Konflikte sichtbar machen und eine Wiederholung derselben
Operation auf einmalige Wirkung prüfen. Bei bestätigter Speicherung und Anzeigefehler
nur die Anzeige nachladen. Nach jeder Änderung an Outbox oder Sperren A3 und A4 prüfen.

## R2 · Datenzugriff auf privaten und gemeinsam genutzten Geräten

Offen für P3 bis P5. Teamnamen, Fotos, Spielprotokolle, Sitzungen und QR-Zugänge
können Personen identifizieren oder Zugriff vermitteln. Nur erforderliche Felder öffentlich
ausgeben. Rollen und Tokenbindung serverseitig testen, auch nach Ablauf und Abmeldung.
Nur öffentliche Konfiguration ins Web-Bundle aufnehmen. Privilegierte Schlüssel,
echte Links und personenbezogene Inhalte aus Git, Logs, Traces und Screenshots fernhalten.
Testprofile trennen und nach der Prüfung entfernen.

Vor einer Ausweitung der Datennutzung Zwecke, Verantwortliche, öffentliche Felder,
Aufbewahrung und Löschung je Datenart einschließlich lokaler Kopien klären.
Auf geteilten Geräten prüfen, dass ein Kontowechsel keine fremden Daten zeigt und
offene Eingaben kontrolliert gesichert werden. Vor Datenmigrationen Rücknahme und
Wiederherstellung mit synthetischen Beständen erproben.

## R3 · Unvollständige Prüfnachweise und automatische Veröffentlichung

Der [Workflow](../.github/workflows/deploy-pages.yml) kann nach erfolgreichen
Pflichtprüfungen durch Push auf main veröffentlichen. Die [Negativprobe](../scripts/check-pages-gate.py)
wertet die Jobabhängigkeiten lokal aus. Der [gehostete P5-Lauf](reports/p5-actions-2026-12-23.md)
war erfolgreich. Die Warnungen zu den Actions-Laufzeiten und die Überprüfung
der produktiven Supabase-Integration bleiben offen. Bei Änderungen die Probe wiederholen.
Der Pages-Job führt keine Migrationen aus. Die gemessene Abdeckung bleibt auf sieben
Score-Module begrenzt.

## E1 · Bestehende Website weiterverwenden

Planungsentscheidung vom 22.12.2026 für R1 und R3. React, TypeScript, Vite und
Supabase decken die wesentlichen Komponenten bereits ab. Ihr Ausbau erhält vorhandene
Tests und Schnittstellen. Der Java-Betrieb bleibt eine eigene Kompatibilitätsgrenze.
Bei neuen Anforderungen an einen vollständig netzunabhängigen Turnierbetrieb die
[Architektur](ARCHITEKTUR.md) erneut bewerten.

## E2 · Qualität schrittweise absichern

Am 22.12.2026 für R2 und R3 lokal umgesetzt. Die erste verifizierte Score-Messung liefert
Untergrenzen je Modul. Vollständige Rollenprüfungen stehen noch aus. P4 behält die
Untergrenzen bei. Die Neuformatierung der Outbox verändert die Zahl der gezählten
Zeilen. Vor einer Anhebung stabile Messungen vergleichen.

## R4 · Bewerteter P2-Bestand am 22.12.2026

Historischer Stand vom 22.12.2026. P3 hat zwei ungenutzte Game-Importe entfernt und
drei Dateien formatiert. Die verbleibenden 54 Formatabweichungen und 38 Lintbefunde
sind im [P3-Bericht](reports/p3-2026-12-23.md) eingeordnet. Maßgebliche Einzelfundstellen sind die [Webliste](../web-admin/quality/reviewed.json)
und die [Deno-Liste](../scripts/quality-deno.py). Die Einträge sind Vergleichswerte,
keine bestätigten Laufzeitfehler. Bei jeder betroffenen Änderung und bei
Werkzeugwechsel gelten die [Regeln zur Neubewertung](quality.md).

| Fundstellen im Webprojekt unter src | Auswirkung und Wiedervorlage |
|---|---|
| 57 einzeln gehashte Formatabweichungen | Uneinheitlicher Stil. Bei Bearbeitung der jeweiligen Datei separat formatieren und Diff prüfen. Große Sammeländerungen würden die fachliche Prüfung erschweren. |
| CourtDisplayApp.tsx, 13 ungenutzte Definitionen einschließlich Parameter games | Offenbar ungenutzte Anzeigehelfer. Vor Entfernung Aufrufer und Darstellung prüfen. |
| ScoreEntryApp.tsx:13, GamesEditor.tsx:1,4,766, scoreEntrySteps.tsx:2,6 | Unbenutzte Imports beziehungsweise Parameter. Beim nächsten Umbau Typen und Signaturen prüfen. |
| AdminDashboard.tsx:74,90,218 | Zwei Statuswerte und createScoreLink ungenutzt. Prüfen, ob Ladeanzeige oder Verknüpfung fehlt. |
| dataApiGames.ts:1,2 und dataApiTournaments.ts:2 | Importreste im Adapter. Bei Bereinigung Seiteneffekte beachten. |
| scoreSession.ts:10,30 | Drei absichtlich ausgesparte Felder bei Destrukturierung. Beim Umbau der Serialisierung nicht wieder in das gespeicherte Objekt aufnehmen. |
| ScoreEntryApp.tsx:76,143,245 | Effekte lesen weitere Zustände, loadEntry oder persistLiveDraft. Vor Änderungen veraltete Abschlüsse, doppelte Lade- und Schreibvorgänge mit A3/A4 prüfen. |
| GameProtocolsPage.tsx:20,64 | Zwei fehlende Funktionsabhängigkeiten und Zugriff auf request.current beim Aufräumen. Bei Turnierwechsel verspätete Antworten und Abbruch prüfen. |
| TeamPhotosPanel.tsx:10 und YoutubeRecordingSettings.tsx:64 | load beziehungsweise call können veraltete Werte verwenden. Wechsel zwischen Turnieren und Konten prüfen. |
| dataApiGames.ts:106 | Die übersetzte Fehlermeldung verliert die Ursache. Bei nächster API-Diagnose Ursache intern datensparsam erhalten. |
| scoreOutbox.ts:55 | Ternärer Ausdruck ruft resolve oder reject auf. Bei Umstellung beide Zweige und Löschen der Wartenden prüfen. |

Edge Functions mit dem Prüf-SDK 2.121.0. In manage-admins:165 passt der schmalere
Nutzer aus dem Einladungsfallback nicht zum SDK-Typ. Zeilen 184, 196, 209 und 215
melden mögliche Nullzugriffe bei Suche, Speicherung, Zuweisung und Antwort.
Vor Änderungen an Adminrechten den bestehenden Nutzer und fehlgeschlagene Suche testen.
Im HVV-Adapter fehlt an _shared/hvv.ts:169 Typschutz für die Abfrage. In
list-hvv-tournaments:43 ist die privilegierte Client-Initialisierung ungenutzt.
In process-hvv-deliveries:6 erscheint async entbehrlich. Bei der nächsten HVV-Änderung
Typen, Client-Bedarf und Fortsetzung über waitUntil getrennt prüfen.

## R5 · Restbefunde in der Abdeckungsmessung

Der [P2-Audit](reports/quality-2026-12-22.md) meldet moderate Befunde bei glob und
minimatch und deren Abhängigkeitskette test-exclude und c8. glob 13.0.7 ist abgekündigt.
Nur feste lokale Dateimuster verwenden. Bei neuem kompatiblen c8 die Auflösung
erneut prüfen und die Zuordnungsprobe wiederholen. Keine ungeprüfte Erzwingung
anderer Hauptversionen. Die bislang ungeladenen Module für Eingabehilfen und
Speicherung priorisiert mit eigenen Fehlerfällen abdecken.

## R6 · P3 vor Veröffentlichung

Stand 23.12.2026. Nur lokal geprüft. Eine Veröffentlichung des Webprojekts allein
aktiviert weder die [Migration](../supabase/migrations/20261223090000_scope_tournament_access.sql)
noch die geänderte Edge Function. Vor einem separat beauftragten Rollout

1. Tatsächliche Grants, Rollen und Sitzungsrichtlinien in einer isolierten
   Supabase-Kopie prüfen. Anzahl und Turnierzuordnung historischer Links,
   Feldsperren, Spiele und Protokollereignisse mit dem jeweiligen Besitzer
   abgleichen. Nur Summen protokollieren und inkonsistente Datensätze fachlich
   klären. Die Migration ändert keine Altzeilen.
2. Sperrdauer des neuen eindeutigen Index auf game_protocols bewerten und ein
   passendes Wartungsfenster wählen. Der Fremdschlüssel protocol_event_owner
   prüft neue Schreibvorgänge sofort. Nach Bereinigung der Altbestände separat
   mit `ALTER TABLE public.game_protocol_events VALIDATE CONSTRAINT protocol_event_owner`
   die historischen Zeilen validieren.
3. Migration, submit-score und Webversion aufeinander abstimmen. A1 und A6 mit
   echten lokalen Auth-Sitzungen und PostgREST nachprüfen. Bei widerrufenem Link
   bleiben unbestätigte Entwürfe auf dem ursprünglichen Gerät. Vor einem
   Linkwechsel mit der Turnierleitung klären, wie die Eingaben übernommen werden.
   Automatische Übertragung zwischen Links ist nicht vorgesehen.
