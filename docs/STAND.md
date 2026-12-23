# BeachGameAPP · Aktueller Stand

**23.12.2026 · main · Basis db3f71eaadadb8d5cd302a450ef0c587c869969e**

- [P4](reports/p4-2026-12-23.md) ist lokal umgesetzt. Geprüft wurden mobile
  Eingabe, Offline-Wiederholung und Gerätewechsel mit getrennten Browser- und
  SQL-Tests. Der durchgängige Test gegen eine lokale Supabase-Instanz steht aus.
- P3 ist lokal umgesetzt. [Prüfbericht](reports/p3-2026-12-23.md) zu Turnierimport,
  Entzug von Rechten und Ablauf von Ergebnislinks. Der Browser verwendet simulierte
  Antworten. P4 erweitert die neun SQL-Suiten auf zehn.
- [P1](web-reference.md) mit Browseroption enthält Turnier- und Konfliktprüfung.
  [P2](quality.md) vergleicht den überprüften Bestand.
- Keine Veröffentlichung. Vor dem Rollout stehen die [Bestandsprüfung](RISIKEN.md),
  eine vollständige Supabase-Integration und die Prüfung historischer Archivdaten aus.
- Die Vorlage `agentenarchitektur/` bleibt lokal. Werkzeuge unter `.local-tools/`
  sind ignoriert. Nächster Vorschlag ist [P5](PROJEKT.md) zur Freigabeprüfung.
  Zuerst [Arbeitsregeln](../AGENTS.md), Auftrag und tatsächlichen Git-Stand abgleichen.
