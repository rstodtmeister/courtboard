# P2 · Lokale Qualitätsprüfungen

Ziel ist ein belegter Vergleich mit dem geprüften Bestand. Neue oder verschwundene
Befunde, unvollständige Läufe, verbotene Importe und Abdeckungsrückgänge erfordern
eine Prüfung. Bestehende Abweichungen bleiben im [Bericht](reports/quality-2026-12-22.md)
und unter [Risiken](RISIKEN.md) sichtbar.

## Ausführung

Ab Projektwurzel mit Python 3 und der [P1-Werkzeugkette](web-reference.md)
(Node 22.24.0, npm 10.9.9). Auf diesem Mac sind die Werkzeuge eingerichtet.
Für ein neues Terminal zuerst den lokalen Pfad setzen.

```sh
export PATH="$PWD/.local-tools/node/bin:$PATH"
```

In einer frischen Arbeitskopie einmalig die Abhängigkeiten installieren. npm ci
ersetzt vorhandene node_modules im Webprojekt. Deno bleibt außerhalb des Produktbuilds.
Erste Installation und das erstmalige Füllen des Deno-Caches benötigen Registry-Zugriff.

```sh
npm --prefix web-admin ci
npm install --prefix .local-tools/deno --save-exact --no-fund --no-audit deno@2.5.6
```

Regulärer Vergleich für Web und Edge Functions

```sh
npm --prefix web-admin run quality && python3 scripts/quality-deno.py
```

Gegenproben bei Änderungen an Werkzeugen oder Regeln

```sh
npm --prefix web-admin run quality:probe && python3 scripts/quality-deno.py --probe
```

Die [P1-Referenz](web-reference.md) mit vollständiger Testsuite, Buildvergleich und
optionalen Browserproben bleibt separat. Der [Pages-Workflow](../.github/workflows/deploy-pages.yml)
verlangt seit [P5](reports/p5-2026-12-23.md) beide Prüfgruppen einschließlich
Browser- und PostgreSQL-Lauf.

## Was wird geprüft?

| npm-Skript im Webprojekt | Geltungsbereich und Abbruchbedingung |
|---|---|
| `typecheck` | TypeScript im Strict-Modus gemäß tsconfig.app.json. Jeder Compilerfehler stoppt den Lauf. |
| `format:check` | Prettier mit Standardoptionen für TS, TSX und CSS unter src. Nur exakt bekannte unformatierte Dateien sind zulässig. Keine automatischen Schreibzugriffe. |
| `lint` | ESLint und typescript-eslint mit empfohlenen Regeln sowie React-Hook-Reihenfolge und Effektabhängigkeiten für TS und TSX unter src. Inline-Abschaltungen sind deaktiviert. |
| `architecture` | [dependency-cruiser](../web-admin/.dependency-cruiser.cjs) verfolgt statische Importe einschließlich Typen und meldet Zyklen und unaufgelöste Ziele. scoreLogic, scorePatch und scoreEntryHelpers dürfen auch indirekt weder React noch Supabase oder Datenadapter nutzen. Einzige Ausnahme an der Backend-Grenze ist scoreSession → _shared/score-session.ts. |
| `coverage` | [c8 und V8](../web-admin/quality/coverage.mjs) prüfen die sieben direkten src/score*.ts-Module einschließlich ungeladener Dateien. Vor jeder Messung muss eine isolierte Probe ausgeführte und fehlende TS-Zeilen, einen fehlenden Zweig und ein ungeladenes Modul korrekt zuordnen. Danach laufen die Score-Tests. Neue oder entfernte Module und Unterschreitungen je Modul stoppen den Lauf. |

Der [Deno-Vergleich](../scripts/quality-deno.py) prüft Typen und Lint separat in
supabase/functions mit [festem Prüflock](../scripts/quality-deno.lock). Die Rohprüfungen
liefern derzeit Fehler. Nur der genaue Vergleich mit den bewerteten Einträgen darf
erfolgreich sein. Für den lokalen Diagnoseaufruf die Dateiliste und die Optionen
`--no-config`, `--frozen` und `--lock` aus dem Skript übernehmen. Der Lock gilt nur für P2.

## Umgang mit Abweichungen

1. Gezieltes Skript einzeln starten. Rohbefunde bei Bedarf aus web-admin mit
   `node_modules/.bin/eslint src` oder `node_modules/.bin/prettier --check src` prüfen.
2. Fehler auf die kleinste Ursache eingrenzen und innerhalb des Auftrags beheben.
   Bei Formatänderungen nur freigegebene Dateien formatieren. Ist eine Datei danach
   konform, ihren bisherigen Eintrag aus [reviewed.json](../web-admin/quality/reviewed.json)
   entfernen. Ein unverändert abweichendes Format wird nur beim gleichen SHA-256 akzeptiert.
3. ESLint vergleicht Datei, Position, Regel, Meldung, Schwere und Hash der Quellzeile.
   Deno vergleicht Datei, Position, Regel und getrimmte Quellzeile. Auch verschobene
   oder entfallene Meldungen einzeln prüfen. Eine verbleibende Ausnahme mit Anlass,
   Risiko und Wiedervorlage dokumentieren. Keine automatische Übernahme neuer Listen.
4. Abdeckungsrückgänge am Quelltext und an fehlenden Tests prüfen. Bei anderen
   Werkzeugversionen zuerst die Zuordnung verifizieren. Grenzen nur nach begründeter
   Neubewertung ändern. Lauf und relevante Regressionen dokumentieren.
