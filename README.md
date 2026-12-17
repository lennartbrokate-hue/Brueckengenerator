# Brückengenerator

Ein Programm im Browser, das ein **Tal mit einer Brücke** als druckfertiges Modell für den Bambu Lab P1S baut: Maße und Form des Tals einstellen, Brückentyp wählen, Bambu-Studio-Projekt herunterladen. Das Tal steht aufrecht auf Platte 1, die Brücke liegt flach auf Platte 2 – ohne Stützen.

<p><img src="bilder/beispiele.png" width="90%" alt="Sechs Beispiele: Steinbogen-Viadukt, Fachwerkbrücke, Stabbogenbrücke, Hängebrücke, Schrägseilbrücke und Bogenbrücke über einem V-Tal mit Fluss"></p>

**Online:** https://lennartbrokate-hue.github.io/Brueckengenerator/

Gehört zum Projekt „3D-Druckservice Rostock“ (Idee I-019 in der Ideensammlung, Wissensspeicher Dokument 17). Geometriekern (Manifold), Schrift, Prüfungen, STL und Bambu-Projektdatei stammen aus dem Topografie-Generator bzw. dem [Generator 3D-Shop](https://github.com/fbw159/Generator_3D-Shop) (Ordner `js/lib/`).

## Bedienung

1. **Tal und Brücke** – alles, was die Maße bestimmt, in einem Schritt: Brückentyp, Modellgröße (Breite × Tiefe × Höhe, bis 240 mm), Talbreite an der Kante (≈ Spannweite), Taltiefe, Talform (**V-Tal, U-Tal, Sohlental, Schlucht**), Brückenbreite und der Schalter **„Tal und Brücke um 30° drehen“**. Darunter stehen nach jedem Rechnen die Maße der Brücke (Spannweite, Länge, Bogen- bzw. Pylonhöhe).
2. **Brücke im Detail:** die Einstellungen des Typs (siehe unten), bei der Bogenbrücke auch die Oberfläche (Beton oder Naturstein).
3. **Gelände und Umgebung:** Talgrund nach links/rechts verschieben, Windung, Felsstruktur mit Zufallszahl („Neu würfeln“), Fluss im Talgrund; **Straße zur Brücke**, **Wiese oben, Fels unten** (wie weit die Wiese den Hang hinabreicht) und **Nadelbäume** (wenige, mittel, viele).
4. **Beschriftung:** **Text vorn** (z. B. Namen, Ort, Datum – 0,8 mm tief in die Vorderseite geprägt) und auf der Unterseite zwei freie Zeilen sowie Hersteller mit Chargencode (0,6 mm tief, gespiegelt).
5. **Farben** je Rolle: Tal (Fels), Wiese und Bäume, Wasser, Straße, Brücke – Vorlagen Natur, Klassisch, Wald, Nacht. Gleiche Farben teilen sich ein Filament; mehr als 4 gehen nicht (AMS), dann übernimmt die überzählige Rolle die ähnlichste Farbe (Hinweis im Schritt).

Die Druckwerte sind fest hinterlegt (seit 1.2): Ansichten 2,4 mm, Fahrbahnplatte 2,0 mm, Seile und Streben ab 1,2 mm, Spiel der Zapfen 0,2 mm und der Brücke im Tal 0,3 mm je Seite, Auflager 10 mm. Das Tal rechnet am PC mit 0,5-mm-Raster, auf dem Handy mit 0,7 mm.

Bei jeder Änderung rechnet das Modell neu (2–4 s). Oben rechts wechselt die Vorschau zwischen **Modell** und **Druckplatten**. Downloads: **Bambu-Studio-Projekt (.3mf)** mit P1S, 0,20 mm, Textured PEI und Filamenten, **STL-Dateien** und **Prüfbericht**. Einstellungen lassen sich als Datei speichern und laden.

### Umgebung und Oberflächen (seit 1.2)

<p><img src="bilder/umgebung.png" width="90%" alt="Steinbogen-Viadukt mit Fugen, Balkenbrücke aus Beton mit runden Kanten, Straße, Wiese und Nadelbäume, Name vorn"></p>

- **Steinbogen-Viadukt** (und Bogenbrücke „Naturstein“): Keilsteine strahlenförmig um jeden Bogen, Quader in versetzten Reihen (2,8 mm hoch, 3,8–8 mm lang), Gesims mit langen Abdecksteinen unter der Fahrbahn – 0,6 mm tief auf beiden Seiten eingeprägt. Die Brücke liegt beim Druck auf der Seite: oben sind die Fugen 0,6 mm breit, am Druckbett 0,8 mm, damit die erste Schicht sie nicht zudrückt.
- **Balkenbrücke** (und Bogenbrücke „Beton“): glatt, Kanten gerundet (Balken 1 mm, Bogen 0,8 mm). Die Rundung entsteht Schicht für Schicht; auf der Seite am Druckbett ist sie eine 45°-Fase – eine Rundung wäre dort ein Überhang.
- **Straße:** von beiden Brückenenden bis an den Rand, eben in die Hochfläche geschnitten (beim Bausatz auf Höhe der Fahrbahnplatte), mit eingeprägter Mittellinie. In eigener Farbe liegt die Farbe nur in den obersten 0,6 mm (wenige Wechsel). Hänge- und Schrägseilbrücken reichen mit Seitenfeldern und Ankern meist bis an den Rand – dann bleibt keine Straße.
- **Wiese oben, Fels unten:** eine waagerechte Farbgrenze unter der Hochfläche – ein einziger Farbwechsel.
- **Nadelbäume:** drei Kegel übereinander, jeder Absatz mit 40° gegen die Senkrechte – ohne Stützen druckbar, Spitze 0,6 mm. Sie stehen nur auf der Wiese, haben deren Farbe und kosten so keinen Wechsel; Brücke und Straße bleiben frei.
- **Text vorn:** mittig in die Vorderseite des Tals, wo das Gelände hoch genug ist (sonst unter einer Hochfläche), Versalhöhe 7 mm, bei Platzmangel kleiner. Vertieft und nach innen abgestuft wie bei den Schildern im Katalog – keine Brücken, keine Stützen.
- Standardmodell mit allem (Grau, Grün, Cyan, Weiß): 9 Farbwechsel, ca. 240 g, ca. 6 h 45 min.

### Gedreht (30°)

<p><img src="bilder/gedreht.png" width="80%" alt="Hängebrücke und Steinbogen-Viadukt, Tal und Brücke um 30° im Block gedreht"></p>

Mit dem Schalter liegen Tal und Brücke um 30° gedreht im Block – die Brücke läuft schräg zu den Kanten, Tal und Brücke bleiben im rechten Winkel zueinander. Die Brücke darf an keiner Ecke über den Rand ragen; deshalb erhöht der Generator beim Einschalten die Tiefe des Modells so weit wie nötig (höchstens 160 mm) und begrenzt die Talbreite, wenn es trotzdem nicht reicht. Ein Hinweis unter dem Schalter sagt, was er geändert hat. Ein tieferes Modell braucht mehr Material (Standard 200 × 100 × 70 mm: ca. 300 g statt ca. 215 g). Die Druckteile der Brücke ändern sich nicht, nur die Taschen im Tal folgen der Drehung.

### Handy

Hochkant steht die 3D-Vorschau oben und bleibt beim Blättern stehen (⤢ vergrößert sie), darunter die Schritte – auf dem Handy ist immer nur einer offen –, unten fest der Knopf „Modell erzeugen“ und „Ergebnis ↓“. Quer und auf dem Tablet stehen Schritte und Vorschau nebeneinander. Tippflächen mindestens 40 px, Eingabefelder mit 16 px Schrift (kein Hineinzoomen beim Antippen), kein seitliches Scrollen; das Modell dreht man mit einem Finger und zoomt mit zwei. Bricht eine Berechnung wegen zu wenig Arbeitsspeicher ab, nennt die Seite den Grund und rechnet ab dann mit gröberem Raster (0,7 mm).

## Brückentypen

| Typ | Druck | Einstellungen |
|---|---|---|
| Balkenbrücke | ein Teil, liegend | größte Feldweite (Pfeiler kommen automatisch dazu), Pfeilerbreite, Vouten – Beton mit runden Kanten |
| Steinbogen-Viadukt | ein Teil, liegend | größte Bogenweite, Etagen (automatisch oder 1–3) – Naturstein mit Fugen |
| Bogenbrücke | ein Teil, liegend | Pfeilverhältnis 1 : 2,5 … 1 : 9 (üblich 1 : 4,5 … 1 : 6), Abstand der Ständer, Oberfläche Beton oder Naturstein |
| Fachwerkbrücke | Bausatz | Warren, Pratt oder Howe, Trägerhöhe 1 : 5 … 1 : 16 |
| Stabbogenbrücke | Bausatz | Pfeilverhältnis, Abstand der Hänger |
| Hängebrücke | Bausatz | Durchhang 1 : 6 … 1 : 14 (üblich 1 : 8 … 1 : 12), Seitenfelder, Abstand der Hänger |
| Schrägseilbrücke | Bausatz | Harfe, Halbfächer oder Fächer, Pylonhöhe, Seilabstand, Seitenfelder |

Abhängige Maße rechnet der Generator selbst aus: Bei der Bogenbrücke sucht er die Höhe, auf der der Bogen in den Hängen ansetzt, sodass das gewählte Pfeilverhältnis entsteht; bei der Hängebrücke ergibt sich die Pylonhöhe aus dem Durchhang.

## Wie gedruckt wird

- **Platte 1 – Tal:** steht aufrecht. Das Gelände ist eine Höhenfläche ohne Überhänge. Wasser liegt eben 0,4 mm unter dem Ufer, Wasserfarbe nur in den obersten 0,6 mm; ebenso die Straße in eigener Farbe; die Wiese beginnt an einer waagerechten Grenze. So wechselt die Farbe nur in wenigen Schichten (Standard: 9 Wechsel).
- **Platte 2 – Brücke:** liegt flach, in der Brückenfarbe, ohne Farbwechsel.
  - **Massiv** (Balken, Viadukt, Bogen): ein Körper, auf der Seite liegend. Bögen und Öffnungen liegen in der Druckebene – keine Überhänge, keine Brücken über 7 mm.
  - **Bausatz** (Fachwerk, Stabbogen, Hänge, Schrägseil): zwei gleiche Ansichten, eine Fahrbahnplatte mit Zapfen und Querriegel. Seile, Hänger und Streben mindestens 1,2 mm breit, Ansichten 2,4 mm dick.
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
- **Text vorn** mit Namen macht das Stück zur personalisierten Ware – dann greift in der Regel die Ausnahme vom Widerrufsrecht (Wissensspeicher 03). Auch dort keine Namen bekannter Brücken; eigene Wörter und Sprüche vor dem Verkauf im Markenregister prüfen (Wissensspeicher 08).
- Bibliotheken und Schrift: siehe [LIZENZEN.txt](LIZENZEN.txt).

## Dateien

- `index.html`, `style.css` – Seite
- `js/app.js` – Oberfläche, Worker, Downloads
- `js/params.js` – Brückentypen, Standardwerte, Grenzen
- `js/terrain.js` – Tal als Höhenraster, Hüllkurve unter der Brücke, Geländekörper, Straße einebnen, Bäume setzen
- `js/bridges.js` – Ansichten der sieben Brückentypen (massiv und Bausatz), Steinfugen und Betonkanten
- `js/model.js` – Taschen im Tal, Wasser, Straße, Wiese, Bäume, Text vorn und Unterseite, Druckteile, Platten, Passprobe
- `js/export.js` – Prüfbericht, 3MF, STL
- `js/worker.js` – Rechenprozess im Hintergrund
- `js/preview.js` – 3D-Vorschau (three.js)
- `js/vendor.js` – Bibliotheken über jsDelivr (feste Versionen)
- `js/lib/` – aus dem Topografie-Generator bzw. Generator 3D-Shop übernommen (Geometrie, Schrift, Prüfungen, Bambu-Projektdatei, STL)
- `test/` – Modelltest, Robustheitstest (Node), Browsertest und Handy-Test (Playwright) ohne Internet
- `Liste_naechste_Version.md` – Wünsche und Ideen für die nächste Version

Kein Bauschritt nötig: Die Seite läuft so, wie sie im Repository liegt. Lokal zum Ausprobieren einen kleinen Webserver im Ordner starten (z. B. `python -m http.server 8765`) und `http://localhost:8765` öffnen – per Doppelklick startet der Rechenprozess nicht.

## Tests

```
# Bibliotheken lokal (einmalig):
npm install manifold-3d@3.5.5 fflate@0.8.2 opentype.js@1.3.4 @fontsource/fira-sans@5.3.1 three@0.170.0
# alle Typen bauen, Projektdateien nach /tmp/bg schreiben:
NODE_MODULES=./node_modules node --import ./test/register.mjs test/model_test.mjs alle v /tmp/bg
# 7 Typen × 19 Tal-, Umgebungs- und Farbeinstellungen (davon 4 gedreht):
NODE_MODULES=./node_modules node --import ./test/register.mjs test/matrix_test.mjs
# Browser (Chrome) mit Bildschirmfotos und Downloads nach /tmp/bg-browser:
NODE_MODULES=./node_modules python3 test/browser_test.py
# Handy: Layout auf 5 Bildschirmgrößen, Bedienung mit echten Touch-Ereignissen:
NODE_MODULES=./node_modules python3 test/phone_test.py
```

Stand 17.12.2026 (Version 1.2): Robustheitstest 133/133 ohne Fehler (7 Typen × 19 Einstellungen: alle Netze geschlossen, jedes Brückenteil ein Körper, Schnittvolumen unter 0,1 mm³, höchstens 9 Farbwechsel, höchstens 4 Filamente, Text vorn gesetzt oder Hinweis), Browsertest für alle sieben Typen ohne Konsolenfehler, Handy-Test 35 Prüfungen ohne Fehler (320 × 568, 360 × 740, 390 × 844, quer 844 × 390, Tablet 768 × 1024; Typ wählen, drehen, 3D-Modell mit einem Finger drehen und mit zwei zoomen, Text tippen, Projektdatei laden), Projektdateien mit `verify3mf.py` und lib3mf aus dem Generator 3D-Shop geprüft (2 Platten, 4 Filamente). **Noch ohne Test in Bambu Studio selbst, ohne Probedruck und ohne echtes Handy.**

Version 1.2 (17.12.2026): Steinbogen-Viadukt mit Fugen, Balkenbrücke aus Beton mit runden Kanten, Bogenbrücke Beton oder Naturstein, Straße zur Brücke, Wiese oben/Fels unten, Nadelbäume, Text vorn, Farben je Rolle; Schritt „Druck und Passung“ und Maßstab entfallen (Werte fest). Version 1.1 (16.12.2026): Tal und Brücke in einem Schritt mit Anzeige der Brückenmaße, Schalter „um 30° drehen“, Auflager fest 10 mm, Handy-Ansicht, Detailgrad des Tals. Version 1.0 (15.12.2026): erste Fassung.
