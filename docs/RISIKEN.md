# BeachGameAPP · Risiken und Entscheidungen

Stand 22.12.2026. Die Risiken sind Prüfhypothesen für die [Arbeitspakete](PROJEKT.md).
Lokale Laufzeitbefunde stehen im [P1-Bericht](reports/web-reference-2026-12-22.md).

## R1 · Doppelzählung und Datenverlust

Offen für P4. Bei Antwortverlust oder Gerätewechsel kann der sichtbare Entwurf vom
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

Offen für P2 und P5. Der [Workflow](../.github/workflows/deploy-pages.yml)
kann durch Push auf main veröffentlichen. Vorher Auswirkungen und Freigabe prüfen.
Ein grüner Build lässt Rechte und Offline-Konflikte offen. Die lokalen Browserproben simulieren das Backend.
SQL-Runner und messbare TS-Abdeckung sind noch zu verifizieren. Bei Änderungen am Workflow
auch das Verhalten bei einer absichtlich fehlgeschlagenen Prüfung isoliert nachweisen.

## E1 · Bestehende Website weiterverwenden

Planungsentscheidung vom 22.12.2026 für R1 und R3. React, TypeScript, Vite und
Supabase decken die wesentlichen Komponenten bereits ab. Ihr Ausbau erhält vorhandene
Tests und Schnittstellen. Der Java-Betrieb bleibt eine eigene Kompatibilitätsgrenze.
Bei neuen Anforderungen an einen vollständig netzunabhängigen Turnierbetrieb die
[Architektur](ARCHITEKTUR.md) erneut bewerten.

## E2 · Qualität schrittweise absichern

Vorschlag vom 22.12.2026 für R2 und R3. Erst reproduzierbare Referenzläufe und
Rollenprüfungen schaffen, dann Grenzwerte anhand verlässlicher Messungen vereinbaren.
Damit bleiben ungemessene Bereiche sichtbar. Neu bewerten, sobald P1 und P2 vorliegen.
