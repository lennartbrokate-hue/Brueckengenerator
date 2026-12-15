# Brückengenerator

Ein Programm im Browser, das ein **Tal mit einer Brücke** als druckfertiges Modell für den Bambu Lab P1S baut: Maße und Form des Tals einstellen, Brückentyp wählen, Bambu-Studio-Projekt herunterladen. Das Tal steht aufrecht auf Platte 1, die Brücke liegt flach auf Platte 2 – ohne Stützen.

<p><img src="bilder/beispiele.png" width="90%" alt="Sechs Beispiele: Steinbogen-Viadukt, Fachwerkbrücke, Stabbogenbrücke, Hängebrücke, Schrägseilbrücke und Bogenbrücke über einem V-Tal mit Fluss"></p>

**Online:** https://lennartbrokate-hue.github.io/Brueckengenerator/ (sobald GitHub Pages eingeschaltet ist: Settings → Pages → „Deploy from a branch“, Branch `main`, Ordner `/ (root)`).

Gehört zum Projekt „3D-Druckservice Rostock“ (Idee I-019 in der Ideensammlung, Wissensspeicher Dokument 17). Geometriekern (Manifold), Schrift, Prüfungen, STL und Bambu-Projektdatei stammen aus dem Topografie-Generator bzw. dem [Generator 3D-Shop](https://github.com/fbw159/Generator_3D-Shop) (Ordner `js/lib/`).

## Bedienung

1. **Tal:** Modellgröße (Breite in Brückenrichtung × Tiefe × Höhe, bis 240 mm), Talbreite an der Kante, Taltiefe, Talform (**V-Tal, U-Tal, Sohlental, Schlucht**), Talgrund nach links/rechts verschieben, Windung, Felsstruktur mit Zufallszahl („Neu würfeln“), Fluss im Talgrund.
2. **Brücke:** Typ (siehe unten), Brückenbreite, Auflagerlänge auf den Hochflächen und die Einstellungen des Typs. Der Maßstab dient nur der Angabe, wie groß die Brücke in echt wäre.
3. **Druck und Passung:** Dicke der Ansichten und der Fahrbahnplatte (Bausatz), Mindeststärke von Seilen und Streben, Spiel der Zapfen und Spiel der Brücke im Tal.
4. **Unterseite:** zwei freie Zeilen (z. B. Namen und Datum) und Hersteller mit Chargencode – 0,6 mm tief und gespiegelt in den Boden geprägt.
5. **Farben:** Tal, Wasser, Brücke (Vorlagen Natur, Klassisch, Wald, Nacht). Gleiche Farbe für Tal und Wasser ergibt ein einfarbiges Tal.

Bei jeder Änderung rechnet das Modell neu (2–4 s). Oben rechts wechselt die Vorschau zwischen **Modell** und **Druckplatten**. Downloads: **Bambu-Studio-Projekt (.3mf)** mit P1S, 0,20 mm, Textured PEI und Filamenten, **STL-Dateien** und **Prüfbericht**. Einstellungen lassen sich als Datei speichern und laden.

## Brückentypen

| Typ | Druck | Einstellungen |
|---|---|---|
| Balkenbrücke | ein Teil, liegend | größte Feldweite (Pfeiler kommen automatisch dazu), Pfeilerbreite, Vouten |
| Steinbogen-Viadukt | ein Teil, liegend | größte Bogenweite, Etagen (automatisch oder 1–3) |
| Bogenbrücke | ein Teil, liegend | Pfeilverhältnis 1 : 2,5 … 1 : 9 (üblich 1 : 4,5 … 1 : 6), Abstand der Ständer |
| Fachwerkbrücke | Bausatz | Warren, Pratt oder Howe, Trägerhöhe 1 : 5 … 1 : 16 |
| Stabbogenbrücke | Bausatz | Pfeilverhältnis, Abstand der Hänger |
| Hängebrücke | Bausatz | Durchhang 1 : 6 … 1 : 14 (üblich 1 : 8 … 1 : 12), Seitenfelder, Abstand der Hänger |
| Schrägseilbrücke | Bausatz | Harfe, Halbfächer oder Fächer, Pylonhöhe, Seilabstand, Seitenfelder |

Abhängige Maße rechnet der Generator selbst aus: Bei der Bogenbrücke sucht er die Höhe, auf der der Bogen in den Hängen ansetzt, sodass das gewählte Pfeilverhältnis entsteht; bei der Hängebrücke ergibt sich die Pylonhöhe aus dem Durchhang.

## Wie gedruckt wird

- **Platte 1 – Tal:** steht aufrecht. Das Gelände ist eine Höhenfläche ohne Überhänge. Wasser liegt eben 0,4 mm unter dem Ufer, Wasserfarbe nur in den obersten 0,6 mm – also nur 3 Schichten mit Farbwechsel.
- **Platte 2 – Brücke:** liegt flach, in der Brückenfarbe, ohne Farbwechsel.
  - **Massiv** (Balken, Viadukt, Bogen): ein Körper, auf der Seite liegend. Bögen und Öffnungen liegen in der Druckebene – keine Überhänge, keine Brücken über 7 mm.
  - **Bausatz** (Fachwerk, Stabbogen, Hänge, Schrägseil): zwei gleiche Ansichten, eine Fahrbahnplatte mit Zapfen und Querriegel. Seile, Hänger und Streben mindestens 1,2 mm breit (einstellbar), Ansichten 2,4 mm dick.
- **Taschen im Tal:** Unter dem tiefsten Punkt der Brücke wird das Gelände im Brückenstreifen entfernt (mit Spiel zur Seite). Die Brücke lässt sich von oben einsetzen und liegt auf waagerechten Auflagern; Pfeiler und Bogenfüße stehen in passenden Mulden in den Hängen.
- **Passprobe im Rechner:** Der Prüfbericht nennt das Schnittvolumen zwischen Brücke und Tal sowie zwischen Fahrbahnplatte/Querriegeln und Ansichten – es soll 0 sein.
- **Startwerte, noch nicht im Druck erprobt:** Spiel der Brücke im Tal 0,3 mm je Seite, Spiel der Zapfen 0,2 mm je Seite. Material und Druckzeit sind Richtwerte (Hülle + 15 % Füllung, etwa 9 mm³/s) und noch nicht an echten Drucken geeicht.

## Zusammenbau

- Massiv: Brücke von oben in die Taschen setzen, bei Bedarf mit wenig Sekundenkleber an den Auflagern sichern.
- Bausatz: eine Ansicht flach hinlegen, Fahrbahnplatte und Querriegel mit ihren Zapfen in deren Schlitze stecken, die zweite Ansicht auf alle Zapfen zugleich aufsetzen, alles mit wenig Sekundenkleber sichern, dann ins Tal setzen.

## Recht (Orientierung, keine Rechtsberatung)

- Die Modelle sind **eigene Designs** aus dem Generator – auch für Etsy geeignet. Es werden keine fremden Daten oder Modelle verwendet.
- **Keine echten Brücken nachbauen** und **keine Namen bekannter Brücken** in Angebot, Titel oder Unterseite: Brücken können als Bauwerke urheberrechtlich geschützt sein, die Panoramafreiheit deckt keine 3D-Nachbildung, Namen sind teils Marken (Wissensspeicher 04, 06, 09).
- **Nicht als Spielzeug** gestalten oder bewerben: Bausätze fertig verklebt als Deko- und Modellbauobjekt für Erwachsene ausliefern (Wissensspeicher 03).
- Hersteller und Chargencode stehen auf der Unterseite (Produktsicherheitsverordnung, Wissensspeicher 03); die vollständige Anschrift gehört auf den Beileger.
- Bibliotheken und Schrift: siehe [LIZENZEN.txt](LIZENZEN.txt).

## Dateien

- `index.html`, `style.css` – Seite
- `js/app.js` – Oberfläche, Worker, Downloads
- `js/params.js` – Brückentypen, Standardwerte, Grenzen
- `js/terrain.js` – Tal als Höhenraster, Hüllkurve unter der Brücke, Geländekörper
- `js/bridges.js` – Ansichten der sieben Brückentypen (massiv und Bausatz)
- `js/model.js` – Taschen im Tal, Wasser, Unterseite, Druckteile, Platten, Passprobe
- `js/export.js` – Prüfbericht, 3MF, STL
- `js/worker.js` – Rechenprozess im Hintergrund
- `js/preview.js` – 3D-Vorschau (three.js)
- `js/vendor.js` – Bibliotheken über jsDelivr (feste Versionen)
- `js/lib/` – aus dem Topografie-Generator bzw. Generator 3D-Shop übernommen (Geometrie, Schrift, Prüfungen, Bambu-Projektdatei, STL)
- `test/` – Modelltest, Robustheitstest (Node) und Browsertest (Playwright) ohne Internet
- `Liste_naechste_Version.md` – Wünsche und Ideen für die nächste Version

Kein Bauschritt nötig: Die Seite läuft so, wie sie im Repository liegt. Lokal zum Ausprobieren einen kleinen Webserver im Ordner starten (z. B. `python -m http.server 8765`) und `http://localhost:8765` öffnen – per Doppelklick startet der Rechenprozess nicht.

## Tests

```
# Bibliotheken lokal (einmalig):
npm install manifold-3d@3.5.5 fflate@0.8.2 opentype.js@1.3.4 @fontsource/fira-sans@5.3.1 three@0.170.0
# alle Typen bauen, Projektdateien nach /tmp/bg schreiben:
NODE_MODULES=./node_modules node --import ./test/register.mjs test/model_test.mjs alle v /tmp/bg
# 7 Typen × 11 Tal- und Druckeinstellungen:
NODE_MODULES=./node_modules node --import ./test/register.mjs test/matrix_test.mjs
# Browser (Chrome) mit Bildschirmfotos und Downloads nach /tmp/bg-browser:
NODE_MODULES=./node_modules python3 test/browser_test.py
```

Stand 15.12.2026 (Version 1.0): Robustheitstest 77/77 ohne Fehler (alle Netze geschlossen, jedes Brückenteil ein Körper, Schnittvolumen unter 0,05 mm³), Browsertest für alle sieben Typen ohne Konsolenfehler, Projektdateien mit `verify3mf.py` und lib3mf aus dem Generator 3D-Shop geprüft. **Noch ohne Test in Bambu Studio selbst und ohne Probedruck.**
