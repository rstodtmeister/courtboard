# BeachGameAPP (CourtBoard) – Zusammenarbeit und Projektwissen

## Auftrag und Übergabe

- Lies [Projekt und Abnahme](docs/PROJEKT.md) und [Stand](docs/STAND.md).
  Gleiche Auftrag, Branch, Index, lokale und neue Dateien ab. Erhalte fremde Änderungen.
  Prüfe bei Bedarf [Architektur](docs/ARCHITEKTUR.md) und [Risiken](docs/RISIKEN.md).
- Arbeite innerhalb des Auftrags autonom bis zur geprüften Lösung. Analysen und Reviews
  bleiben lesend. Bei Prüfaufträgen nur isolierte Prüfausgaben erzeugen. Pläne und
  frühere Freigaben erteilen keinen Folgeauftrag. Kläre wesentliche Zielkonflikte,
  irreversible Folgen und fehlende Rechte vor dem betroffenen Schritt.
- Verwende isolierte synthetische Daten. Schütze auch QR-Links, Tokens, lokale
  Speicher, Protokolle und Sicherungen vor Offenlegung in Bildern, Berichten,
  externen Diensten und Git. Keine Tests an Live-Spielen.
- Reproduziere Fehler möglichst zuerst als scheiternden Regressionstest. Trenne
  Beobachtung, Vermutung und belegte Ursache. Korrigiere im Auftrag und prüfe
  Fehlerfall, benachbarten Normalfall und betroffene Suite ohne Abschwächungen.
  Bei Hängern Fortschritt, Laufzeit und eigene Prozesse prüfen. Keine fremden
  Prozesse beenden oder Sperrdateien auf Verdacht löschen.
- Prüfe Übergaben gemeinsam mit dem gesamten Diff und neuen Dateien. Lass riskante
  Änderungen unabhängig prüfen oder kennzeichne die Selbstprüfung. Berichte je
  Kriterium Soll, Ergebnis, Nachweis und Lücken. Fehlende Pflichtnachweise lassen
  die Abnahme offen. Aktualisiere den Stand und ergänze abgeschlossene Meilensteine
  in der [Historie](docs/HISTORIE.md). Verlinke Detailbelege im Wiki.

## Projektwissen und Rollen

Vor relevanten Entwicklungsaufgaben [Wiki-Index](knowledge/wiki/index.md) und
[Teststrategie](knowledge/wiki/testing/strategy.md) lesen. Für Wiki-Arbeit gelten
zusätzlich die [Pflegeregeln](knowledge/wiki/AGENTS.md).

Bei funktionalen Änderungen Akzeptanzkriterien festlegen und relevante Tests ausführen.
Tests sind ein Abschlusskriterium. Fehlende Umgebungen, Fehler und ungeprüfte Fälle
explizit melden. Vorhandene Tests oder alte Berichte nicht als heutigen erfolgreichen Lauf ausgeben.

Nutze bei größeren Aufgaben unabhängige Subagenten für Entwicklung und Testprüfung,
soweit die Sitzung dies ermöglicht. Rollen und Übergaben stehen in
[Agentenrollen](knowledge/wiki/agent-roles.md). Projektagenten sind in `.codex/agents/` angelegt: frontend, database, backend, test_agent,
security_reviewer, wiki_agent, release_agent und java_agent. Der Hauptagent koordiniert.
Bei größeren funktionalen Änderungen test_agent für unabhängige Prüfung einsetzen.
Dateizuständigkeiten vor parallelen Änderungen
festlegen; höchstens drei Subagenten gleichzeitig. Kleine Aufgaben lokal erledigen.

Nach relevanten Änderungen bestätigte Erkenntnisse und Testnachweise in die Wiki
integrieren, Quellen verlinken und Index/Log aktualisieren. Ein Wiki-Agent kann diese
Pflege übernehmen; innerhalb eines parallelen Auftrags schreibt nur ein Agent gemeinsame Wiki-Seiten.

Die Wiki ist abgeleitetes Wissen. Bei Widersprüchen aktuellen Code, Migrationen und
Originalbelege prüfen. Keine Secrets oder sensiblen Live-Daten in Wiki oder Logs aufnehmen.
Befugnisse für Deployments und externe Aktionen ergeben sich aus dem Nutzerauftrag.

Strukturprüfung: `python3 scripts/check-knowledge.py`.

## Abschluss und Git

- Für lokale Versionsverwaltung das bestehende Repository nutzen. Git-Schreibaktionen
  nur im freigegebenen Umfang. Merge, Signierung und Veröffentlichung brauchen jeweils
  einen ausdrücklichen Auftrag. Vor einem Commit nur geprüfte Pfade oder Teiländerungen
  vormerken, bei fremdem Staging stoppen. Vorgemerkten Diff und `git diff --cached --check`
  prüfen, Hooks erhalten, danach Hash, Dateien und Status kontrollieren.
  Vor Push auf `main` die automatische Pages-Veröffentlichung berücksichtigen.

- Nach Abschluss eines Auftrags, der Änderungen am Arbeitsbaum erzeugt, fragt der
  Hauptagent abschließend: „Soll ich die Änderungen jetzt committen und pushen?“
- Commit und Push erst nach ausdrücklicher Zustimmung ausführen. Hat der Nutzer Commit
  und Push bereits im laufenden Auftrag beauftragt, ist keine erneute Nachfrage nötig.
- Subagenten committen oder pushen nicht selbst; sie übergeben ihren Arbeitsstand an den
  Hauptagenten.

## Schleifen vermeiden

- Wiederhole denselben fehlgeschlagenen Schritt höchstens dreimal.
  Leicht veränderte Befehle mit derselben Fehlerursache zählen mit.
- Prüfe nach jedem Fehlschlag die Ursache. Wiederhole einen Versuch
  nur mit einer begründeten Änderung oder bei einem erkennbar
  vorübergehenden Fehler.
- Nach drei erfolglosen Versuchen: Stoppe diesen Lösungsweg und
  fasse Versuche, Ergebnisse und vermutete Ursache zusammen.
- Ein anderer Lösungsweg ist erlaubt, wenn er auf neuen Erkenntnissen
  beruht. Bereits gescheiterte Wege nicht erneut durchlaufen.
- Wenn kein sinnvoller nächster Schritt möglich ist: Sichere den
  Arbeitsstand und melde die konkrete Blockade sowie die benötigte
  Information. Unabhängige Arbeiten können fortgesetzt werden.
- Wiederhole erfolgreiche Tests nur nach relevanten Änderungen
  oder bei konkreten Zweifeln am Ergebnis.
- Der Hauptagent überwacht diese Regeln auch für Subagenten.
