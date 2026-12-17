# Aufgaben anlegen, importieren, löschen

Neue Aufgaben entstehen mit dem **Plus** unter der Liste (*Aufgabe(n) hinzufügen*), gelöscht werden sie mit dem
**Papierkorb** daneben (*Aufgabe(n) löschen*). Beide wirken auf den Arbeitsbereich, nicht auf eine geöffnete Aufgabe;
die geöffnete Aufgabe löscht die Karte *Aktionen* (siehe [Aktionen](unit-properties.html#actions)).

## Eine neue Aufgabe {#new}

Für Entwickler:innen öffnet das Plus gleich den Dialog *Neue Aufgabe*. Für Admins öffnet es ein Menü mit *Neue
Aufgabe*, *Neu von vorhandener Aufgabe* und *Import von Aufgabe(n)*; Kommentierer:innen ist es grau.

![Neue Aufgabe](new-unit.png "Der Dialog Neue Aufgabe.")

- **Kurzname** ist Pflicht: 3 bis 20 Zeichen, ein Buchstabe vorn, danach Buchstaben ohne Umlaute, Ziffern, `_` und `-`.
  Er darf im Arbeitsbereich noch nicht vergeben sein, auch nicht in anderer Groß- und Kleinschreibung. Sonst steht rot
  „Ungültige Länge, ungültige Zeichen oder schon vorhanden“, und *Speichern* bleibt grau.
- **Name** ist frei, bis 100 Zeichen.
- **Gruppe** ordnet die Aufgabe einer der Aufgabengruppen zu. Für Admins und Admins der Bereichsgruppe steht daneben ein
  Plus (*Neue Gruppe anlegen*), das daraus das Feld *Neue Gruppe* macht; das Kreuz *Abbrechen - zurück zur Auswahl*
  führt zur Liste zurück. Gibt es noch keine Gruppe, steht für sie gleich das Feld da, für alle anderen fehlt dann die
  Zeile *Gruppe*. Ein Name, den es schon gibt, auch in anderer Groß- und Kleinschreibung, ordnet die Aufgabe der
  vorhandenen Gruppe zu. Eine neue Gruppe wird auch in die Einstellungen des Arbeitsbereichs geschrieben (siehe
  [Aufgabengruppen](unit-groups.html)).

Mit *Speichern* entsteht die Aufgabe: „Aufgabe hinzugefügt“. Sie bekommt die voreingestellten Module des
Arbeitsbereichs und öffnet gleich in Bearbeitung (siehe [Bearbeitungssperre](unit-lock.html#new-unit)). Ist vorher eine
Aufgabe mit Ungespeichertem offen, fragt das Studio zuerst (siehe [Speichern, Verwerfen,
Verlassen](save.html#other-functions)).

## Neu von vorhandener Aufgabe {#from-existing}

Für Admins: Eine neue Aufgabe entsteht als Kopie einer vorhandenen, auch aus einem anderen Arbeitsbereich.

1. Der erste Dialog zeigt oben den *Arbeitsbereich*, als „Bereichsgruppe: Arbeitsbereich“. Zur Wahl stehen alle
   Arbeitsbereiche, in denen man eine Rolle hat. Darunter wird eine Aufgabe gewählt, dann *Fortsetzen*.
2. Der zweite Dialog *Neue aus vorhandener Aufgabe* nennt die Vorlage („Kopie von …“) und ist wie *Neue Aufgabe*
   aufgebaut. Der Kurzname der Vorlage ist eingetragen; im selben Arbeitsbereich ist er vergeben und muss geändert werden.

Übernommen werden Inhalt, Kodierschema, Metadaten und Items, die Module, *Beschreibung/Notizen* und, wo noch vorhanden,
die veralteten Felder *Transkript* und *Copyright/Quellen*. Die Metadaten folgen den Profilen des Ziels. Nicht
übernommen werden Kommentare, Begleitmaterial und Status; die voreingestellten Module des Arbeitsbereichs gelten hier
nicht.

## Importieren {#import}

Für Admins: *Import von Aufgabe(n)* öffnet die Dateiauswahl des Browsers. Mehrere Dateien lassen sich auf einmal wählen:

- eine ZIP-Datei, wie sie der [Export](export.html) erzeugt, mit einer oder vielen Aufgaben;
- oder die Dateien einer Aufgabe einzeln: die Unit-XML (oder JSON) zusammen mit den Dateien, auf die sie verweist,
  etwa Inhalt (`.voud`) und Kodierschema (`.vocs`).

Während des Hochladens zeigt das Studio den Fortschritt in Prozent. Danach wird die Liste neu geladen. Eine Meldung
erscheint nur, wenn es etwas zu berichten gibt.

## Der Bericht nach dem Import {#import-report}

Der Bericht *Import Aufgaben - Ergebnis* nennt je Datei oder Aufgabe, was nicht wie erwartet ging:

| Meldung | Bedeutung |
|---|---|
| „Aufgabe bereits im Arbeitsbereich vorhanden“ | Der Kurzname ist vergeben; die Aufgabe wurde nicht angelegt. |
| „Kurzname länger als 20 Zeichen, Aufgabe wurde nicht angelegt“ | |
| „Name länger als 100 Zeichen, auf 100 Zeichen gekürzt“ | |
| „Nicht als Unit-Xml erkannt“, „Nicht als Unit-Json-Index erkannt“ | Die Datei beschreibt keine Aufgabe; aus ihr wurde nichts angelegt. |
| „Referenzierte Datei nicht im Upload gefunden“ | Eine Datei, auf die die Unit-XML verweist, fehlte in der Auswahl. |
| „Datei konnte nicht gelesen werden“ | Eine Datei, auf die die Aufgabe verweist, ließ sich nicht lesen; die Aufgabe ist ohne sie angelegt. |
| „Kein gültiges Kodierschema, Unit wurde ohne Schema angelegt“ | |
| „Datei wurde ignoriert“ | Keine Aufgabe verweist auf die Datei. |
| „Datei wurde ignoriert; Verona-Module installiert nur die Administration“ | Ein Player oder Editor im Paket wird nicht installiert. Fehlt er im Studio, zeigt die [Technische Validierung](unit-check.html#modules) das an der Aufgabe. |
| „Paket ist im Studio nicht installiert; installieren kann es nur die Administration“ | |
| „Zip-Datei konnte nicht extrahiert werden“ | Die ZIP-Datei ließ sich nicht öffnen. |
| „Eintrag konnte nicht entpackt werden“ | Ein Eintrag der ZIP-Datei ist beschädigt; die übrigen Einträge sind importiert. |
| „Ein Wert (etwa eine Item-ID) ist länger als erlaubt, Aufgabe unvollständig angelegt“ | |
| „Fehler beim Speichern, Aufgabe unvollständig angelegt“ | Ein Teil der Aufgabe ließ sich nicht speichern. |
| „Nicht ausgeführt: Fehler beim Speichern“ | Die Aufgabe ließ sich nicht anlegen; ein zweiter Import kann es noch einmal versuchen. |

„Aufgabe unvollständig angelegt“ heißt: Die Aufgabe ist da, aber etwas davon fehlt. Schlägt das Hochladen selbst fehl,
erscheint kein Bericht, sondern oben auf der Seite ein Kasten mit rotem Rand (siehe [Meldungen oben auf der
Seite](account.html#errors)).

## Löschen {#delete}

Der Papierkorb ist nur für Admins aktiv. Er öffnet den Auswahldialog *Aufgabe(n) löschen*; die geöffnete Aufgabe ist
vorgewählt. Aufgaben, die gerade jemand anderes bearbeitet, lassen sich nicht wählen. Nach *Löschen* fragt das Studio
noch einmal: „Soll die Aufgabe gelöscht werden?“ oder „Sollen … Aufgaben gelöscht werden?“.

Gelöscht ist gelöscht: Einen Papierkorb gibt es nicht, und mit der Aufgabe sind auch ihre Kommentare und ihr
Begleitmaterial weg. Aus allen Aufgabenfolgen verschwindet sie ebenfalls. Wer eine Aufgabe nur aus dem Weg haben will,
verschiebt sie in einen anderen Arbeitsbereich (siehe [Verschieben, kopieren, abgeben](move-copy-submit.html)).

## Aufgaben auswählen {#select}

Löschen, Verschieben, Kopieren, Abgeben, Zurückgeben, Export, Druckvorschau, der Bericht *Metadaten*, Aufgabengruppen und
Aufgabenfolgen wählen die Aufgaben in derselben Liste.

![Aufgaben auswählen](select-units.png "Die Auswahl im Dialog Aufgabe(n) löschen, mit Suche.")

- Die Spalten *Kurzname*, *Name* und *Gruppe* sortieren per Klick auf die Überschrift.
- *Suche nach Aufgaben* filtert nach Kurzname, Name und Gruppe.
- Über der Liste steht, wie viele gewählt sind: „Bitte Aufgaben auswählen!“, „Eine Aufgabe ausgewählt“ oder „…
  Aufgaben ausgewählt“.
- Das Häkchen in der Kopfzeile wählt alle Einträge aus oder ab, auch die, die die Suche gerade ausblendet. Mit dem
  Schalter *Häkchen in der Kopfzeile wirkt nur auf angezeigte Einträge* wirkt es nur auf die angezeigten.
- Gewählte Aufgaben, die die Suche ausblendet, bleiben gewählt und werden mitbehandelt, etwa mitgelöscht. Der Zähler
  sagt dann „…, davon … ausgeblendet“; *ausgeblendete abwählen* nimmt sie heraus.
- Beim Löschen, Verschieben, Abgeben und Zurückgeben steht ein Schloss vor einer Aufgabe, die jemand anderes bearbeitet;
  der Hinweis beim Zeigen nennt, wer. Sie ist dort nicht wählbar.

## Rückmeldungen {#feedback}

Nach einer Funktion auf mehrere Aufgaben meldet das Studio unten am Rand:

- **Erfolg**, etwa „Aufgabe(n) gelöscht“.
- **Fehler**, etwa „Konnte Aufgabe(n) nicht löschen“, wenn die Anfrage als Ganzes scheiterte.
- **Teilweise:** Ein Bericht mit „unvollständig“ im Titel, etwa *Aufgaben löschen - unvollständig*, nennt die Aufgaben,
  die nicht behandelt wurden, je mit Kurzname und Grund, etwa „Wird gerade in einer anderen Session bearbeitet, nicht
  ausgeführt“. Alle anderen Aufgaben wurden behandelt. Nach dem Schließen wird die Liste neu geladen.
