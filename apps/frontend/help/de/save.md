# Speichern, Verwerfen, Verlassen

Änderungen an einer Aufgabe werden erst mit *Speichern* gespeichert. Das Studio speichert nie von selbst. Dieses Kapitel
erklärt, wie gespeichert und verworfen wird und was mit Ungespeichertem geschieht, wenn die Aufgabe verlassen wird.

## Speichern {#save}

Während eine Aufgabe bearbeitet wird, stehen in der Leiste über der Liste *Verwerfen*, *Speichern* und das Schloss
*Bearbeitung beenden* (siehe [Bearbeitungssperre](unit-lock.html#editing)).

![Leiste beim Bearbeiten](editing-bar.png "Die Leiste über der Aufgabenliste, nachdem etwas geändert wurde.")

*Speichern* speichert alles zusammen: Eigenschaften, Metadaten, den Inhalt aus dem Editor und das Kodierschema. Danach
erscheint kurz „Änderungen an Aufgabedaten gespeichert“, und die Aufgabe bleibt in Bearbeitung. *Speichern* ist grau,
solange nichts geändert ist, während gespeichert wird und wenn der Kurzname abgelehnt wurde, etwa weil eine andere
Aufgabe ihn schon trägt.

Es gibt kein Tastenkürzel zum Speichern.

## Verwerfen {#discard}

*Verwerfen* nimmt alle ungespeicherten Änderungen zurück, nach einer Rückfrage:

![Verwerfen der Änderungen](discard-question.png "Die Rückfrage nach Verwerfen.")

Esc oder ein Klick neben den Dialog behält die Änderungen.

## Eine Aufgabe mit Ungespeichertem verlassen {#leave}

Ist etwas ungespeichert, fragt das Studio, bevor die Aufgabe verlassen wird: beim Öffnen einer anderen Aufgabe, beim
Verlassen des Arbeitsbereichs, bei Zurück im Browser und bei *Bearbeitung beenden*.

![Frage beim Verlassen](leave-question.png "Die Frage beim Wechsel zu einer anderen Aufgabe.")

- *Speichern* speichert und geht weiter.
- *Änderungen verwerfen* geht weiter, ohne zu speichern.
- *Abbrechen*, Esc oder ein Klick neben den Dialog bleibt bei der Aufgabe.

Ist ein Feld ungültig ausgefüllt, steht statt der Frage rot „Formularfelder sind ungültig ausgefüllt“. Wurde der
Kurzname abgelehnt, ist *Speichern* grau.

Beim Neuladen der Seite und beim Schließen des Tabs fragt das Studio nicht; Ungespeichertes ist dann verloren. Vor
einem Wechsel der Sprache fragt es (siehe [Anmelden, Sitzung und Konto](account.html#language)), ebenso nach 30 Minuten
ohne Eingabe (siehe [Bearbeitungssperre](unit-lock.html#inactive)).

## Ungespeichertes und andere Funktionen {#other-functions}

Einige Funktionen unter der Liste schließen zuerst die offene Aufgabe und fragen dabei wie oben: Aufgaben hinzufügen
oder löschen, *Aufgabengruppen*, *Verschieben*, *Abgeben* und *Zurückgeben*, ebenso *Einstellungen*, wenn dort ein
Metadatenprofil geändert wird. Mit *Abbrechen* unterbleibt die Funktion.

Andere lassen die Aufgabe offen und arbeiten mit dem gespeicherten Stand: *Kopieren*, *Export*, *Druckvorschau* und
die Berichte *Metadaten* und *Kodierung*. Was nur in der offenen Aufgabe geändert ist, fehlt darin. Zwei Stellen sagen
es selbst:

- Das *Codebook* lässt sich erst exportieren, wenn alles gespeichert ist.
- Beim Kopieren der offenen Aufgabe steht „Kopiert wird der gespeicherte Stand. Ungespeicherte Änderungen gehen nicht
  mit.“

Vor einer solchen Funktion lohnt es sich also, zu speichern.
