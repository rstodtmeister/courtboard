# CourtBoard Wissensindex

Zuerst relevante Seiten auswählen, dann deren Quellen und Gültigkeitsgrenzen prüfen.
Stand des Quellenabgleichs: 17.09.2026, HEAD `0fa17d3` und lokale Wissensdateien. Keine Aussage über den aktuellen Produktionsstand.

[Im Browser lesen](../reading.html) · Aktualisieren: `python3 scripts/build-wiki-reader.py`

| Seite | Inhalt |
| --- | --- |
| [Architektur](architecture/overview.md) | Komponenten, Datenflüsse und Betriebsarten |
| [Erfassung](features/scoring.md) | Versionierte Speicherung, Offline-Outbox und Gerätewechsel |
| [Protokolle](features/protocols.md) | Aufzeichnung, Exporte und Zugriffsgrenzen |
| [Öffentliche Ansichten](features/public-views.md) | Courts, Team-Begleiter, Favoriten, Ergebnisse und Teamfotos |
| [HVV und Schiedsrichter](features/hvv-referees.md) | Importvalidierung, Empfehlungen, Formularübertragung und QR |
| [YouTube-Replays](features/youtube-replays.md) | Timing, Streamzuordnung und Kalibrierung |
| [Implementierungsentscheidungen](decisions/implementation.md) | Aus Git/Code belegte technische Entscheidungen und Grenzen |
| [Teststrategie](testing/strategy.md) | Prüfungen, Verantwortlichkeiten und CI-Lücken |
| [Testnachweise](testing/evidence.md) | Historische Ergebnisse und Vorlage für neue Läufe |
| [Betrieb](operations/deployment.md) | Deployment, Konfiguration und Grenzen |
| [Agentenrollen](agent-roles.md) | Rollen, Übergaben und Regeln gegen Wiederholungsschleifen |
| [Wiki-Entscheidung](decisions/llm-wiki.md) | Zweck und gewählte Umsetzung |

[Pflegeregeln](AGENTS.md) · [Aktualisierungslog](log.md) · [Benutzung](../README.md)

## BeachGameAPP · Projektplanung

[Stand](../../docs/STAND.md) · [Anforderungen und Arbeitspakete](../../docs/PROJEKT.md) ·
[Technische Grundlage](../../docs/ARCHITEKTUR.md) · [Risiken](../../docs/RISIKEN.md) ·
[Historie](../../docs/HISTORIE.md)

[P1 lokal ausführen](../../docs/web-reference.md) · [P1-Testbericht](../../docs/reports/web-reference-2026-12-22.md)

[P2 lokal ausführen](../../docs/quality.md) · [P2-Testbericht](../../docs/reports/quality-2026-12-22.md)

[P3 · Turnierverwaltung und Zugriffsrechte](../../docs/reports/p3-2026-12-23.md)

[P4 · Mobile Erfassung, Offline-Synchronisation und Gerätewechsel](../../docs/reports/p4-2026-12-23.md)

[P5 · Ergebnis und Freigabeprüfung](../../docs/reports/p5-2026-12-23.md)

[P5 · GitHub Actions und Pages](../../docs/reports/p5-actions-2026-12-23.md)

Die Planung und die lokalen Prüfungen vom 22. und 23.12.2026 ergänzen den Quellenabgleich der Fachseiten.
