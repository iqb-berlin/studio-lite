# Aufgaben und Items der Gruppe

Die Reiter *Aufgaben* und *Items* der Bereichsgruppenverwaltung listen alles, was in den Arbeitsbereichen der Gruppe
liegt, in einer Tabelle. Hier sehen die Admins der Gruppe, wer welche Aufgabe gerade bearbeitet, und können eine
Bearbeitung entziehen, eine Aufgabe löschen oder ein Item.

## Die Aufgaben der Gruppe {#units}

Über der Tabelle steht, wie viele Aufgaben die Gruppe enthält, darunter das Feld *Suchbegriff*. Je Aufgabe stehen in
einer Zeile:

- *ID*: die Nummer der Aufgabe; ein Klick darauf öffnet sie in ihrem Arbeitsbereich;
- *Kurzname* und *Name*;
- *In Bearbeitung*: ein Schloss, solange jemand die Aufgabe bearbeitet ([unten](#locks));
- *ID (Arbeitsbereich)*, ein Link auf den Arbeitsbereich, und *Arbeitsbereichsname*;
- je für Definition, Eigenschaften und Kodierschema das Änderungsdatum und wer zuletzt geändert hat;
- *Größe (Definition)*, oder „-“, wenn die Aufgabe noch keine Definition hat;
- ganz rechts ein Papierkorb ([unten](#delete)).

Die Tabelle wird in Seiten zu 10, 50 oder 100 Zeilen geblättert. Ein Klick auf einen Spaltenkopf sortiert nach der
Spalte.

Um eine Aufgabe zu öffnen, braucht man im Arbeitsbereich eine Rolle (siehe
[Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html#own-role)).

## Wer gerade bearbeitet {#locks}

Ein Schloss unter *In Bearbeitung* zeigt, dass die Aufgabe gerade bearbeitet wird. Der Hinweis am Schloss nennt, wer
seit wann bearbeitet, oder „Sie bearbeiten diese Aufgabe seit …“, in diesem oder in einem anderen Browser. Sortiert nach
dieser Spalte stehen die ältesten Bearbeitungen oben. Solange der Reiter zu sehen ist, wird die Spalte jede Minute neu
geladen.

![Bereichsgruppenverwaltung mit Schloss](group-admin-locks.png "Unter Aufgaben: das Schloss an einer Aufgabe, die gerade bearbeitet wird.")

## Eine Bearbeitung entziehen {#revoke}

Ein Klick auf das Schloss fragt in *Bearbeitung entziehen* nach. Die Frage sagt, wer bearbeitet und dass ungespeicherte
Änderungen dann nicht mehr gespeichert werden können. *Entziehen* beendet die Bearbeitung. Wer bearbeitet hat, sieht
innerhalb einer Minute ein Band darüber (siehe
[Bearbeitungssperre](unit-lock.html#revoke)).

Hat sich die Bearbeitung inzwischen geändert, etwa weil die Person selbst aufgehört hat, sagt das Studio es und zeigt
den aktuellen Stand.

## Eine Aufgabe löschen {#delete}

Der Papierkorb löscht die Aufgabe nach einer Frage („Soll Aufgabe … gelöscht werden?“). Solange die Aufgabe bearbeitet
wird, ist er grau, und sein Hinweis sagt, dass erst die Bearbeitung über das Schloss entzogen werden muss. Gelöschte
Aufgaben lassen sich nicht zurückholen.

## Items {#items}

Unter *Items* stehen alle Items der Aufgaben der Gruppe (siehe [Metadaten und Items](metadata.html)), mit der Zahl
darüber. Die Spalten sind *ID*, *UUID*, *ID (Variable)*, *ID (Variable schreibgeschützt)*, *Notiz/Beschreibung*, Nummer,
Kurzname und Name der Aufgabe, Nummer und Name des Arbeitsbereichs, *Geändert am* und *Erstellt am*. Nummer der Aufgabe
und des Arbeitsbereichs sind Links.

Der Papierkorb am Ende einer Zeile löscht das Item nach einer Frage mit seiner UUID. Solange seine Aufgabe bearbeitet
wird, lässt sich das Item nicht löschen; anders als bei den Aufgaben zeigt die Tabelle das nicht vorher an.
