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
zeigt alle. *Filtern nach...* sucht in allen Spalten. *Herunterladen* speichert den Bericht als CSV-Datei
(„Kodierbericht.csv“). Ist das Kodierschema einer Aufgabe zu alt oder nicht lesbar, sagt das die Spalte *Validierung*.
Lädt der Bericht nicht, steht „Der Kodierbericht konnte nicht geladen werden.“ mit *Erneut laden*.

## Codebook {#codebook}

*Codebook* öffnet *Codebook exportieren*: links die Auswahl der Aufgaben, rechts, was ins Codebook kommt.

- **Variablen-Auswahl:** *Nur Variablen mit Codes*, *Geschlossen kodierte Variablen*, *Manuell kodierte Variablen*,
  *Abgeleitete Variablen* und *Allgemeine Hinweise für jede Variable*. Beim Zeigen sagt jede Option, was sie tut.
- **Formatierung:** *Bewertung anzeigen*, *Code-Label in Großbuchstaben* und *Item-Variable-Relation ausblenden*.
- **Exportformat:** ein Word-Dokument (DOCX) oder JSON.
- **Missings-Profil:** welche Codes für fehlende Antworten das Codebook nennt.

Vorgewählt ist die geöffnete Aufgabe. *Exportieren* lädt das Codebook herunter, mit Datum und Arbeitsbereich im Namen,
etwa „2026-12-16 Codebook Bruchrechnen.docx“. Ist in der geöffneten Aufgabe etwas ungespeichert, steht „Änderungen im
Arbeitsbereich müssen erst noch gespeichert werden!“, und *Exportieren* wirkt erst nach dem Speichern.

## Vom Bericht zur Aufgabe {#open-unit}

Im Metadaten-Bericht und im Kodierbericht ist der Kurzname ein Link. Er öffnet die Aufgabe im Arbeitsbereich, etwa um
eine fehlende Angabe nachzutragen oder ein Problem der Kodierung zu beheben.
