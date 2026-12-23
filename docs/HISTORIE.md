# BeachGameAPP · Entwicklungshistorie

## 22.12.2026 · Arbeitsweise und Webplanung

- Ausgangspunkt war CourtBoard auf main bei `89ab1a65ab64febc115885b3509b5df03a9c6149`
  mit lokaler Vorlage. Bestehende Regeln ergänzt, fünf Kerndokumente eingerichtet
  und den [Plan](PROJEKT.md) im [Wiki](../knowledge/wiki/index.md) erschlossen.
- Dokumentationsprüfung im lokalen Arbeitsbaum mit `python3 scripts/check-knowledge.py`,
  zusätzlicher Link- und Inhaltskontrolle der Kerndateien, Git-Status, Diff-Prüfung
  für Arbeitsbaum und Index sowie Prüfsummenvergleich der Vorlage. Alle Dokumentationsprüfungen bestanden.
- Umfang auf Dokumentation begrenzt. Keine Installation, Produktänderung,
  Anwendungsprüfung, Veröffentlichung oder Git-Schreibaktion. Die [Werkzeugauswahl](ARCHITEKTUR.md)
  bleibt ein Vorschlag. Der nächste Einstieg steht im [Stand](STAND.md).

## 22.12.2026 · P1 als lokale Webreferenz

- Auf Basis von `afa3673d123ad7bc3fc25eec54a78d698dbd0de2` Werkzeugversionen festgelegt,
  zwei isolierte Builds automatisiert und die Offline-Browserprüfung synchronisiert.
- [Prüfbericht](reports/web-reference-2026-12-22.md) mit ursprünglichem Kopierfehler,
  Browserbefund, Gegenproben und Grenzen. [Anleitung](web-reference.md) zur Wiederholung.

## 22.12.2026 · P2 für Web und Edge Functions

Auf Basis von `b843346` Format-, Analyse-, Architektur- und Abdeckungsprüfungen
eingerichtet. [Messwerte und Gegenproben](reports/quality-2026-12-22.md) einschließlich
P1-Regression dokumentiert. [Offene Befunde](RISIKEN.md) einzeln weiterverfolgen.

## 23.12.2026 · P3 Turnierverwaltung und Rechte

Auf Basis von `46a42cf` den Import und die Rückmeldung bei abgewiesenen Änderungen
korrigiert. Rechte, Archivzuordnung und Linkablauf abgesichert. [P3-Bericht](reports/p3-2026-12-23.md)
mit Browser- und SQL-Nachweisen und [offene Betriebsfragen](RISIKEN.md). Kein Deployment.

## 23.12.2026 · P4 Mobile Erfassung

Gerätesperre und Offline-Status sichtbar gemacht. Ungewollte Schreibvorgänge nach
Konflikten und bei der Sperrbereinigung korrigiert. Die Outbox erholt sich nach
vorübergehendem Fehler beim Speichern einer Quittung. [P4-Bericht](reports/p4-2026-12-23.md)
mit lokalen Prüfergebnissen und offenen Integrationstests.

## 23.12.2026 · P5 Ergebnis und Freigabe

Endergebnis auf dem Einzelcourt ergänzt und beim Abschluss unnötige Änderungen
an anderen Spielen beseitigt. [P5](reports/p5-2026-12-23.md) prüft den Abschluss
mit lokalem PostgreSQL, zwei konkurrierende Datenbankzugriffe und die Abhängigkeit
des Pages-Builds von den Pflichtprüfungen. Keine Produktionsfreigabe.

## 23.12.2026 · P5 auf GitHub Pages

[Prüfung des GitHub-Laufs](reports/p5-actions-2026-12-23.md) für `ce4b975`.
Alle Jobs bestanden, das Frontend wurde veröffentlicht. Der Supabase-Stand bleibt offen.
