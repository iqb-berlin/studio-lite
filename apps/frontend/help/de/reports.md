# Berichte

Unter *Weitere Funktionen* → *Berichte* stehen drei Berichte über mehrere Aufgaben: *Metadaten*, *Kodierung* und
*Codebook*. Alle Rollen dürfen sie erstellen. Sie lesen den gespeicherten Stand (siehe [Speichern, Verwerfen,
Verlassen](save.html#other-functions)).

## Metadaten {#metadata}

*Metadaten* öffnet zuerst *Metadaten von Aufgaben anzeigen*, eine Auswahl der Aufgaben (siehe [Aufgaben
auswählen](add-delete.html#select)). *Anzeigen* öffnet dann eine Tabelle mit zwei Reitern:

- **Metadaten Aufgaben:** eine Zeile je Aufgabe, eine Spalte je Feld des Aufgabenprofils;
- **Items:** eine Zeile je Item, eine Spalte je Feld des Itemprofils.

![Metadaten-Bericht](report-metadata.png "Der Metadaten-Bericht mit einem Filter.")

Jede Spalte sortiert per Klick auf ihre Überschrift. Kann ein Metadatenprofil gerade nicht geladen werden, steht oben
„Metadatenprofil "…" kann aktuell nicht geladen werden“; seine Spalten fehlen dann. Wie die Profile zu den Metadaten
kommen, beschreibt [Metadaten und Items](metadata.html#profiles).

## Filtern und herunterladen {#filter}

- **Filtern nach...** sucht in allen Spalten nach dem eingegebenen Text.
- **Filter hinzufügen** filtert eine *Metadatenspalte* nach einer *Bedingung*, etwa „enthält“, „ist einer von“, „größer
  als“ oder „ist leer“; *Filter anwenden* setzt ihn. Jeder Filter steht danach als Feld über der Tabelle, und ein Klick
  darauf ändert ihn. Mehrere Filter gelten zusammen (UND); mehrere Werte einer Spalte gelten als ODER. Bei Zeitangaben
  wird „Minuten:Sekunden“ eingegeben, etwa 1:30.
- *Alle Filter zurücksetzen* nimmt alle Filter weg.

Über der Tabelle steht, wie viele Zeilen gezeigt sind, etwa „3 von 12 Aufgaben“. Heruntergeladen wird als Excel-Datei:
*Alle ausgewählten herunterladen* lädt alle Zeilen des Reiters, die andere Schaltfläche nur die gefilterten, etwa „3
gefilterte Ergebnisse herunterladen“. Die Datei folgt der Sortierung der Tabelle und heißt etwa „2026-12-16 Bericht
Aufgaben Metadaten.xlsx“.

## Verteilung der Metadaten {#diagram}

Die Verteilung zählt, wie viele Aufgaben oder Items des Arbeitsbereichs welche Werte ihrer Metadaten haben, etwa wie
viele Items es je Leitidee und Anforderungsbereich gibt. Sie steht nicht im Menü *Weitere Funktionen*, sondern in den
Reitern des Arbeitsbereichs: *Übersicht* über der Aufgabenliste öffnet sie, und unter *Berichte* → *Metadaten*
wechselt *Verteilung* von der Tabelle zur Verteilung.

![Verteilung der Metadaten](report-diagram.png "Items nach Anforderungsbereich und Bildungsstandard als Blasen.")

Zunächst sind alle Aufgaben gewählt; *Aufgaben auswählen* grenzt sie ein. Was die Verteilung zeigt, wird darüber
eingestellt:

- **Aufgaben** oder **Items:** was gezählt wird.
- **X-Achse** und **Y-Achse:** je ein Feld des Metadatenprofils, bei Items auch die Felder ihrer Aufgabe. *Kein Feld*
  auf der Y-Achse zeigt ein Feld allein. *Achsen tauschen* vertauscht die beiden.
- **Einzelne Begriffe:** Ein Vokabular mit mehreren Ebenen erscheint zunächst nach seinen Bereichen, etwa den
  Leitideen; mit dem Häkchen stehen die Begriffe darunter einzeln.
- **Die Darstellung**, als Symbole:

| Darstellung | Was sie zeigt |
|---|---|
| *Blasen* | wie viele Aufgaben oder Items dieselben zwei Werte haben; je mehr es sind, desto größer ist die Blase |
| *Punkte* | jede Aufgabe oder jedes Item als eigenen Punkt, bei Zahlen und Zeiten genau an ihrer Stelle |
| *Balken* | wie viele es je Wert sind; ein zweites Feld unterteilt die Balken in Farben |
| *Kreis (nur ein Feld)* | den Anteil jedes Wertes in Prozent |

Ein Klick auf eine Blase, einen Balken oder einen Teil des Kreises listet die Aufgaben dahinter auf, jede als Link. Ein
Klick auf einen Punkt öffnet seine Aufgabe.

- „ohne Angabe“ steht für Aufgaben oder Items, bei denen das Feld leer ist. Unter den Punkten fehlen sie, wenn das Feld
  eine Zahl oder Zeit ist; über der Verteilung steht dann, wie viele es sind.
- Hat ein Feld mehrere Werte, zählt die Aufgabe oder das Item bei jedem davon. Auch das steht über der Verteilung.
- Balken und Kreis fassen seltene Werte unter „Übrige“ zusammen, wenn es für alle zu wenige Farben gibt.

Die Einstellungen stehen in der Adresse: Als Link weitergegeben, zeigt sie dieselbe Verteilung. Auch beim Wechsel zu
einer Aufgabe und zurück bleiben sie erhalten. Die Auswahl der Aufgaben gehört nicht dazu: Sie beginnt jedes Mal mit
allen.

*Aufgabenliste aktualisieren* neben *Übersicht* lädt die Metadaten neu, etwa wenn andere sie inzwischen geändert haben
oder wenn „Die Metadaten konnten nicht geladen werden.“ steht.

## Kodierung {#coding}

*Kodierung* öffnet den *Kodierbericht* über alle Aufgaben des Arbeitsbereichs, ohne Auswahl vorher. Er hat eine Zeile je
Variable:

| Spalte | Inhalt |
|---|---|
| *Aufgabe* | Kurzname und Name, als Link zur Aufgabe |
| *Variable* und *Variablentyp* | die Variable und ob sie eine Basisvariable oder abgeleitet ist |
| *Item* | das Item, zu dem die Variable gehört |
| *Validierung* | „Keine Probleme“ oder die Zahl der Probleme mit *Fehler* oder *Warnung*; ein Klick klappt sie auf |
| *Kodiertyp* und *Schulungsaufwand* | wie kodiert wird und wie viel Schulung das Kodieren braucht |

Angezeigt werden zunächst nur Variablen, die mit Regeln kodiert sind; der Schalter *Nur mit Regeln kodierte Variablen*
zeigt alle. *Filtern nach...* sucht in allen Spalten. Ein Klick auf einen Spaltenkopf sortiert nach dieser Spalte;
*Validierung* sortiert Fehler vor Warnungen vor Zeilen ohne Probleme. Steht keine Zeile da, heißt es „Keine Einträge im
Kodierbericht vorhanden.“ oder, wenn Filter oder Schalter alle ausblenden, „Keine Einträge entsprechen den aktuellen
Anzeigeeinstellungen.“

Aufgeklappt nennt die Spalte *Validierung* jedes Problem mit seiner Art, etwa „Quelle fehlt“, „Ungültiger regulärer
Ausdruck“ oder „Ohne Codes und nicht abgeleitet“, wo nötig mit „Code: …“; das ⓘ daneben zeigt den technischen Typ.
Woran die Probleme liegen, beschreibt die [Technische Validierung](unit-check.html#coding).

Eine Aufgabe ohne Kodierschema steht nur dann im Bericht, wenn sie etwas zu kodieren hat und der Reiter *Kodierung*
nicht ausgeblendet ist. In ihrer Zeile steht dann unter *Validierung* „Kodierschema mit Schemer Version ab 1.5
erzeugen!“; dasselbe steht bei einem zu alten Schema. Ist das Schema nicht lesbar, steht dort „Kodierschema kann nicht
ausgewertet werden“.

*Herunterladen* speichert die angezeigten Zeilen, also nach Filter und Schalter, als CSV-Datei („Kodierbericht.csv“),
mit der zusätzlichen Spalte *Validierungsdetails*. Wird keine Zeile angezeigt, ist der Knopf grau. Lädt der Bericht
nicht, steht „Der Kodierbericht konnte nicht geladen werden.“ mit *Erneut laden*.

## Codebook {#codebook}

*Codebook* öffnet *Codebook exportieren*: links die Auswahl der Aufgaben, rechts, was ins Codebook kommt.

- **Variablen-Auswahl:** *Nur Variablen mit Codes*, *Geschlossen kodierte Variablen*, *Manuell kodierte Variablen*,
  *Abgeleitete Variablen* und *Allgemeine Hinweise für jede Variable*. Beim Zeigen sagt jede Option, was sie tut.
- **Erhöhter Schulungsbedarf:** *Alle Variablen*, *Nur mit erhöhtem Schulungsbedarf* oder *Nur ohne erhöhten
  Schulungsbedarf*.
- **Formatierung:** *Bewertung anzeigen*, *Code-Label in Großbuchstaben* und *Item-Variable-Relation ausblenden*.
- **Exportformat:** ein Word-Dokument (DOCX) oder JSON.
- **Missings-Profil:** welche Codes für fehlende Antworten das Codebook nennt.

Vorgewählt ist die geöffnete Aufgabe. *Exportieren* lädt das Codebook herunter, mit Datum und Arbeitsbereich im Namen,
etwa „2026-12-16 Codebook Bruchrechnen.docx“. Ist in der geöffneten Aufgabe etwas ungespeichert, steht „Änderungen im
Arbeitsbereich müssen erst noch gespeichert werden!“, und *Exportieren* wirkt erst nach dem Speichern.

## Vom Bericht zur Aufgabe {#open-unit}

Im Metadaten-Bericht und im Kodierbericht ist der Kurzname ein Link. Er öffnet die Aufgabe im Arbeitsbereich, etwa um
eine fehlende Angabe nachzutragen oder ein Problem der Kodierung zu beheben.
