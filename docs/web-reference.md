# P1 · Lokale Webreferenz

Alle Befehle ab Projektwurzel für macOS oder Linux mit Python ab 3.9 und einer
vertrauenswürdigen Arbeitskopie. Der [Runner](../scripts/check-web-reference.py)
führt npm- und Projektcode mit lokalen Benutzerrechten aus. Die Kopien isolieren
Dateien und Einstellungen. Sie sind keine Sicherheits-Sandbox.

## Erster Start

Node **22.24.0** mit npm **10.9.9** verwenden. Die Versionen stehen in
[.nvmrc](../web-admin/.nvmrc) und [packageManager](../web-admin/package.json).
Auf dem eingerichteten Mac genügt im aktuellen Terminal

```sh
export PATH="$PWD/.local-tools/node/bin:$PATH"
python3 scripts/check-web-reference.py
```

Auf einem anderen Rechner etwa mit vorhandenem nvm die Version aus dem Projekt laden.

```sh
nvm install "$(cat web-admin/.nvmrc)"
nvm use "$(cat web-admin/.nvmrc)"
python3 scripts/check-web-reference.py
```

Der Runner prüft beide Versionen vor der Installation. npm braucht beim ersten
Lauf Zugriff auf die Registry oder einen vollständigen Cache. Das Projekt nutzt
das eingecheckte Lockfile. Lokale npm-Benutzerkonfiguration wird ausgeblendet.

## Browser ergänzen

Einmalig auf einem neuen Rechner Playwright getrennt vom Webprojekt installieren.
Auf dem eingerichteten Mac ist dieser Schritt bereits erledigt.

```sh
npm install --prefix .local-tools/browser --no-audit --no-fund --ignore-scripts --save-exact playwright@1.60.0
```

Für den vollständigen Referenzlauf auf diesem Mac mit dem oben gesetzten PATH

```sh
python3 scripts/check-web-reference.py --browser --chrome "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
```

Alternativ das zu Playwright gehörige Chromium mit
`node .local-tools/browser/node_modules/playwright/cli.js install chromium`
bereitstellen und nur `--browser` verwenden. Diese Variante ist ungeprüft.
Seit P3 läuft auch der [Turnier- und Zugriffstest](reports/p3-2026-12-23.md).
[P4](reports/p4-2026-12-23.md) ergänzt die Konfliktprüfung und prüft die mobile
Eingabe im Hochformat mit Touch-Emulation.
Die Browserproben nutzen einen kurzlebigen HTTP-Server auf 127.0.0.1 mit freiem Port,
eigene Browserkontexte und simulierte Supabase-Antworten. Die Version eines externen
Chrome kann sich ändern. Für Vergleiche die Version im Bericht festhalten.

## P5 mit PostgreSQL 17

Mit `--browser` läuft zusätzlich der Ergebnisvergleich mit simuliertem Speicher.
Für die Freigabeprüfung den Testclient installieren und das Verzeichnis mit
postgres, initdb und pg_ctl angeben. Ohne PG_BIN wird pg_config verwendet.
Den Lauf als unprivilegierter Benutzer mit Python 3, Bash, Node und Playwright
starten. Auf Ubuntu mit installiertem PostgreSQL 17 zum Beispiel

```sh
npm ci --prefix scripts/p5-db --ignore-scripts --no-audit --no-fund
export PG_BIN=/usr/lib/postgresql/17/bin
python3 scripts/check-web-reference.py --browser --postgres
```

Der [PostgreSQL-Runner](../scripts/p5-postgres.sh) erstellt für jeden Aufruf
einen eigenen Cluster unter /tmp ohne TCP-Listener, mit privatem Socket und
eingeschalteten SQL-Assertions. Er stoppt und entfernt den Cluster beim Verlassen
des Skripts. Für die SQL-Suiten allein reicht `bash scripts/p5-postgres.sh`.
Bei einem Abbruch durch das Betriebssystem zuerst eigene Restprozesse prüfen.
Der [P5-Bericht](reports/p5-2026-12-23.md) enthält den Mac-Aufruf und die Grenzen
des Testadapters. Die SQL-Dateien und der Datenbankrunner werden aus dem
Arbeitsbaum gelesen und sind vom Web-Manifest ausgenommen.

## Umfang und Auswertung

- Der Runner kopiert den aktuellen Arbeitsstand einmal und erzeugt daraus zwei frische
  Verzeichnisse. Enthalten sind Webquellen, öffentliche Dateien, Tests, Buildkonfiguration,
  gemeinsam genutzte Funktionen, der Score-Endpunkt und fünf Browser-Skripte.
  Neue Quellwurzeln beim Hinzufügen im Runner berücksichtigen.
- Beide Durchläufe verwenden UTC, den Modus supabase, die Mock-Adresse
  `https://example.supabase.co` und einen synthetischen Schlüssel. Vorhandene
  `.env.local`, geerbte Vite-Werte, lokale node_modules und dist bleiben außen vor.
- Je Kopie laufen `npm ci --no-audit --no-fund --prefer-offline` und `npm run check`.
  Der Runner wertet die TAP-Summen und aufgerufenen Testdateien aus und vergleicht
  relative Pfade und SHA-256 aller Ausgabedateien inklusive Offline-Worker.
  Die ausgegebenen Gesamtwerte sind SHA-256 der sortierten JSON-Dateilisten mit Einzelhashes.
- Exitcode 0 gilt nur für die gewählte Variante. Ohne `--browser` bleiben die
  Browserprüfungen offen. Bei Fehlern zuerst die fehlgeschlagene Gruppe oder die
  gemeldeten Dateipfade untersuchen. Temporäre Kopien werden auch bei normalen
  Fehlerausstiegen entfernt. Der npm-Cache und die ignorierten lokalen Werkzeuge bleiben.
- [Testnachweise](../knowledge/wiki/testing/evidence.md) und
  [Teststrategie](../knowledge/wiki/testing/strategy.md) nennen Grenzen und SQL-Voraussetzungen.
