# Technische Validierung

Die Karte *Technische Validierung* steht im Reiter *Eigenschaften* rechts. Sie prüft die ganze Aufgabe: ob ihre Module
da sind, ob sie Inhalt und ein Kodierschema hat, ob das Studio alles hat, was sie braucht, und ob das Testcenter sie so
annimmt. Geprüft wird der aktuelle Stand, auch Änderungen, die noch nicht gespeichert sind. *Mehr dazu* im Kopf der Karte
öffnet dieses Kapitel.

![Technische Validierung](unit-check.png "Die Technische Validierung einer neuen Aufgabe, der noch Module und Inhalt fehlen.")

## Fehler, Warnung, Hinweis {#levels}

Jeder Befund hat eines von drei Zeichen. Die Zeile unter dem Hinweistext der Karte sagt kurz, was sie verlangen; beim
Zeigen mit der Maus erklärt jedes Zeichen sich selbst.

- **Fehler** (*beheben*, rotes Ausrufezeichen): So funktioniert die Aufgabe nicht; Speichern, Vorschau, Export,
  Testcenter oder Kodierung scheitern.
- **Warnung** (*prüfen*, Dreieck): Die Aufgabe läuft, ist aber wohl unfertig oder nicht so gemeint, oder sie lässt sich
  nicht bearbeiten.
- **Hinweis** (*zur Kenntnis*, i im Kreis): An der Aufgabe muss nichts geändert werden. Auch was sich nicht prüfen ließ,
  ist ein Hinweis: Nicht geprüft heißt nicht fehlerhaft.

Das Zeichen vor einem Abschnitt zeigt seinen schwersten Befund. Ein grüner Haken mit *in Ordnung* heißt: nichts zu
melden.

## Die Abschnitte {#sections}

Die Karte hat einen Abschnitt je Reiter, in der Reihenfolge der Reiter: *Eigenschaften*, *Metadaten*, *Editor*,
*Kodierung*, *Kommentare*, *Begleitmaterial*. Die Vorschau hat keinen eigenen Abschnitt; was sie braucht, steht unter
*Eigenschaften* und *Editor*.

Blendet der Arbeitsbereich einen Reiter aus, fehlt sein Abschnitt (siehe [Die Reiter](workspace.html#tabs)). Was Vorschau
und Export trotzdem brauchen, prüft die Karte dann unter *Eigenschaften*: ohne Editor Inhalt und Abhängigkeiten, ohne
Kodierung doppelte IDs.

Unter *Eigenschaften*, *Editor* und *Kodierung* steht, wann dieser Teil zuletzt gespeichert wurde und von wem, etwa
„Definition zuletzt geändert: … – Mara Klein“. Ist ein Reiter ausgeblendet, steht seine Zeile unter *Eigenschaften*.

## Module {#modules}

Unter *Eigenschaften* steht, ob die drei Module zugewiesen und installiert sind (siehe
[Verona-Module](unit-properties.html#modules)).

- Fehlt der Player oder ist er nicht installiert, ist das ein Fehler: Ohne ihn lässt sich die Aufgabe nicht abspielen.
- Fehlt der Editor oder der Schemer, ist das eine Warnung: Die Aufgabe läuft, lässt sich aber nicht bearbeiten oder
  kodieren. Hat die Aufgabe nichts zu kodieren, braucht sie keinen Schemer.
- „Diese Aufgabe verwendet … Ein Update auf … wird empfohlen.“ ist ein Hinweis: Eine neuere Version des Moduls ist
  installiert. Die Aufgabe läuft mit ihrer Version weiter.
- Kann der Player das Format des Inhalts nach eigener Angabe nicht lesen, steht das unter *Editor* als Fehler.

## Kurzname {#key}

- **Fehler:** Der Kurzname fehlt, ist länger als 20 Zeichen, im Arbeitsbereich schon vergeben, oder er ist im
  XML-Export keine gültige ID; dann nimmt das Testcenter die Aufgabe nicht an.
- **Hinweis:** Der Kurzname ist kürzer als 3 Zeichen oder weicht vom vorgesehenen Format ab. Das Testcenter nimmt ihn
  an.

Was vorgesehen ist, beschreibt [Kurzname](unit-properties.html#key).

## Inhalt, Größe, Abhängigkeiten {#content}

Unter *Editor* steht, was zum Inhalt der Aufgabe gehört:

- *Die Aufgabe hat noch keinen Inhalt.* ist eine Warnung.
- **Größe der Aufgabe**, etwa „Größe der Aufgabe: … (groß)“, auch mit ungespeicherten Änderungen. Ab welcher Größe eine
  Aufgabe als groß gilt, legt die Systemverwaltung fest (siehe [Einstellungen der
  Systemverwaltung](admin-settings.html#unit-validation)). Die Größe ist kein Befund: Eine große Aufgabe läuft trotzdem.
- **Abhängigkeiten zum Abspielen und zum Bearbeiten:** Pakete, Widgets, Dateien und Dienste, die der Inhalt nach eigener
  Angabe braucht, je mit dem, was das Studio davon hat. Fehlt etwas zum Abspielen, ist das ein Fehler, fehlt etwas
  zum Bearbeiten, eine Warnung. Pakete und Widgets installiert die Systemverwaltung (siehe
  [Module, Widgets und Pakete](admin-modules.html)).

## Kodierschema {#coding}

Unter *Kodierung* steht, was am Kodierschema auffällt:

- *Die Aufgabe hat noch kein Kodierschema.* ist eine Warnung.
- *Nichts zu kodieren* heißt: Die Aufgabe enthält nur Elemente ohne Antwort, etwa Texte und Bilder. Dann ist kein
  Kodierschema nötig.
- *Das Kodierschema lässt sich nicht prüfen* heißt: Es hat nicht das Format, das der Schemer erwartet. Ob es sich öffnen
  lässt, zeigt der Reiter *Kodierung*.
- Weitere Befunde nennen eine Variable und was an ihr zu tun ist, etwa „Für „summe“ fehlt eine Quelle …“. Was die
  Kodierung scheitern lässt, ist ein Fehler, sonst eine Warnung. Liegt die Ursache bei einem Element, etwa zwei Elemente
  mit derselben ID, steht der Befund unter *Editor*.

Ist die Kodierung ausgeblendet, prüft die Karte das Kodierschema nicht; dort wird es ja auch nicht bearbeitet.

## Doppelte Variablen-IDs {#variable-ids}

„Im Export haben zwei Variablen dieselbe ID.“ ist ein Fehler: Das Testcenter nimmt eine solche Aufgabe ab Version 19
nicht an. Darunter steht, wofür die ID steht, etwa für ein Element im Editor und eine abgeleitete Variable in der
Kodierung.

Der Abschnitt *Manuell beheben* unter *Kodierung* beschreibt die Wege, je nach Art der Doppelung; meist bleibt der Name
der abgeleiteten Variable, und das Element bekommt eine neue interne ID. Das Studio benennt nichts von selbst um.
Beheben lässt sich die Doppelung nur in den Reitern *Editor* und *Kodierung*; sind beide ausgeblendet, sagt die Karte das.

## Metadaten, Kommentare, Begleitmaterial {#info}

- Unter *Metadaten* steht, welche Metadatenprofile für die Aufgabe und ihre Items gelten (siehe
  [Metadaten und Items](metadata.html#profiles)).
- Unter *Kommentare* und *Begleitmaterial* steht nur, ob es welche gibt. Das ist immer ein Hinweis.
