# BeachGameAPP · Aktueller Stand

**23.12.2026 · main · Basis 9911c758e776cbdc0550aacf1d44b1e7541ce62f**

- [P5](reports/p5-2026-12-23.md) verbindet die Ergebnisprüfung im Browser mit
  einer isolierten PostgreSQL-17-Instanz. Die Einzelansicht zeigt abgeschlossene
  Spiele. Eine neue Migration schützt unbeteiligte Spiele beim Abschluss.
- [P1](web-reference.md) mit `--browser --postgres` und [P2](quality.md) bilden
  zusammen mit Wiki-Prüfung und Negativprobe den Prüfjob vor dem Pages-Build.
  Der lokale Nachweis umfasst A1 bis A6 mit synthetischen Konten und Testdaten.
- **Produktionsfreigabe offen.** Vor dem Rollout die [Bestandsprüfung](RISIKEN.md)
  durchführen, die Migrationen P3 bis P5 und submit-score aufeinander abstimmen
  und die Integration mit Supabase Auth, Edge Functions und PostgREST prüfen.
  Der gehostete Workflow ist noch ungeprüft. Ein Push auf main kann Pages veröffentlichen.
- Die Vorlage `agentenarchitektur/` bleibt lokal. Werkzeuge unter `.local-tools/`
  sind ignoriert. Vor dem nächsten Auftrag [Arbeitsregeln](../AGENTS.md),
  [Projekt](PROJEKT.md) und tatsächlichen Git-Stand abgleichen.
