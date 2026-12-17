# Verschieben, kopieren, abgeben, zurückgeben

Aufgaben wechseln auf vier Wegen in einen anderen Arbeitsbereich. Alle vier stehen unter *Weitere Funktionen* und
wählen die Aufgaben in der Liste, die [Aufgaben auswählen](add-delete.html#select) beschreibt.

| Funktion | Wohin | Wer | Die Aufgabe |
|---|---|---|---|
| *Verschieben* | ein Arbeitsbereich, in dem man Admin ist | Admins | wandert, mit allem, was dazugehört |
| *Kopieren* | ein Arbeitsbereich, in dem man Admin ist | alle Rollen | bleibt, eine Kopie entsteht im Ziel |
| *Abgeben* | der Abgabebereich des Arbeitsbereichs | alle Rollen | wandert in den Abgabebereich |
| *Zurückgeben* | der Arbeitsbereich, aus dem sie abgegeben wurde | alle Rollen, im Abgabebereich | wandert zurück |

## Verschieben {#move}

Der Dialog *Aufgabe(n) verschieben* zeigt oben den *Ziel-Arbeitsbereich*, als „Bereichsgruppe: Arbeitsbereich“. Zur
Wahl stehen die anderen Arbeitsbereiche, in denen man die Rolle Admin hat. Darunter werden die Aufgaben gewählt; die
geöffnete ist vorgewählt. *Verschieben* bleibt grau, bis ein Ziel und mindestens eine Aufgabe gewählt sind.

Vor dem Verschieben wird die geöffnete Aufgabe geschlossen; ist darin etwas ungespeichert, fragt das Studio (siehe
[Speichern, Verwerfen, Verlassen](save.html#other-functions)). Aufgaben, die gerade jemand anderes bearbeitet, lassen
sich nicht wählen.

Die Aufgabe geht mit Inhalt, Kodierschema, Metadaten, Kommentaren und Begleitmaterial. Dabei ändert sich:

- Die **Aufgabengruppe** fällt weg; Gruppen gelten je Arbeitsbereich.
- Die **Metadaten** folgen den Profilen des Ziels.
- Was zum **Zurückgeben** nötig war, wird gelöscht. Darauf weist der Dialog hin: „Beim Verschieben von abgegebenen
  Aufgaben wird die Information zum Zurückgeben gelöscht.“

## Was in eine andere Bereichsgruppe nicht mitgeht {#other-group}

Den Status legt jede Bereichsgruppe selbst fest. Die Kategorien des Begleitmaterials gibt die Systemverwaltung vor,
eine Bereichsgruppe kann eigene festlegen (siehe [Kategorien](rich-notes.html#categories)). Liegt das Ziel in einer
anderen Bereichsgruppe, gilt deshalb zusätzlich:

- Der **Status** der Aufgabe fällt weg.
- Das **Begleitmaterial** bleibt, mit dem Namen seiner Kategorie. Kennt die neue Bereichsgruppe die Kategorie nicht,
  steht der Name trotzdem da.

## Kopieren {#copy}

Der Dialog *Aufgabe(n) kopieren* ist aufgebaut wie beim Verschieben. Dazu kommt *Kommentare der Aufgaben kopieren*,
vorgewählt; angehakt, steht darunter „Hinweis: Voten (Daumen hoch/runter) werden beim Kopieren nicht übernommen.“

Die Kopie bekommt dasselbe wie eine neue Aufgabe von einer vorhandenen (siehe [Neu von vorhandener
Aufgabe](add-delete.html#from-existing)), dazu auf Wunsch die Kommentare. Nicht mit gehen Status, Aufgabengruppe und
Begleitmaterial. Das Original bleibt, wo es ist; auch die geöffnete Aufgabe bleibt offen.

Kopiert wird der gespeicherte Stand: Was in der geöffneten Aufgabe ungespeichert ist, fehlt in der Kopie.

## Der Kurzname im Ziel {#key}

Im Ziel darf es den Kurznamen noch nicht geben, auch nicht in anderer Groß- und Kleinschreibung. Sonst bleibt die
Aufgabe, wo sie ist, und der Bericht nennt sie mit „Aufgabe bereits im Arbeitsbereich vorhanden“.

Was trotzdem ging und was nicht, meldet das Studio wie unter [Rückmeldungen](add-delete.html#feedback) beschrieben,
etwa im Bericht *Aufgaben verschieben - unvollständig*.

## Abgeben {#submit}

Ein Abgabebereich ist ein Arbeitsbereich derselben Bereichsgruppe, in dem Aufgaben gesammelt werden, etwa zur
Durchsicht. Die Admins der Bereichsgruppe legen ihn je Arbeitsbereich fest (*Abgabebereich auswählen*, siehe
[Arbeitsbereiche der Gruppe](group-workspaces.html#drop-box)). Ohne
Abgabebereich ist *Abgeben* grau.

Der Dialog *Aufgabe(n) abgeben* wählt die Aufgaben; *Abgeben* schiebt sie in den Abgabebereich: „Aufgabe(n)
abgegeben“. Sie verschwinden aus der Liste und gehen mit allem, was dazugehört. Im Abgabebereich selbst braucht man
keine Rolle: Abgeben darf jede Rolle des eigenen Arbeitsbereichs.

## Zurückgeben {#return}

Im Abgabebereich stehen die abgegebenen Aufgaben neben den anderen. *Zurückgeben* ist dort aktiv, sobald eine
abgegebene Aufgabe da ist. Der Dialog *Abgegebene Aufgabe(n) zurückgeben* zeigt nur die Aufgaben, die in diesen
Abgabebereich abgegeben wurden. *Zurückgeben* schickt jede in den Arbeitsbereich, aus dem sie kam: „Aufgabe(n)
zurückgegeben“.

Nicht zurückgegeben wird eine Aufgabe, deren Abgabe nicht mehr bekannt ist, etwa weil sie im Abgabebereich angelegt
oder dorthin verschoben wurde: „Keine Abgabe in diesen Abgabebereich bekannt, Aufgabe kann nicht zurückgegeben werden“.
Liegt der abgebende Arbeitsbereich inzwischen in einer anderen Bereichsgruppe, steht „Der abgebende Arbeitsbereich liegt
in einer anderen Bereichsgruppe, Aufgabe kann nicht zurückgegeben werden“; dann bleibt nur das Verschieben.

Ein Dreieck in der Liste zeigt, was abgegeben und was zurückgegeben ist (siehe [Zeichen in der
Liste](workspace.html#markers)).
