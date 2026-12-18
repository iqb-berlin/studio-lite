# Der Arbeitsbereich

Im Arbeitsbereich wird an den Aufgaben gearbeitet. Links steht die Liste der Aufgaben, rechts die geöffnete Aufgabe mit
ihren Reitern. Die Kopfzeile nennt die Bereichsgruppe und den Arbeitsbereich.

![Arbeitsbereich](workspace.png "Ein Arbeitsbereich mit zwei Aufgabengruppen und einer geöffneten Aufgabe.")

## Aufbau {#layout}

- **Links oben** steht die Leiste. Sie sagt, ob eine Aufgabe offen ist und ob sie bearbeitet werden kann, und trägt
  die Knöpfe zum Bearbeiten und Speichern (siehe [Die Leiste](#bar)).
- **Darunter** steht die Liste der Aufgaben, mit Suche und Gruppen (siehe [Die Liste](#list)).
- **Unten links** stehen drei Knöpfe: Aufgaben hinzufügen, Aufgaben löschen und *Weitere Funktionen* (siehe
  [Die Knöpfe unter der Liste](#buttons)).
- **Rechts** stehen die Reiter der geöffneten Aufgabe. Solange keine Aufgabe offen ist, sind sie grau.

Die Linie zwischen Liste und Reitern lässt sich ziehen, um die Liste breiter oder schmaler zu machen. Die Breite gilt bis
zum Neuladen der Seite. In einer sehr schmalen Liste verlieren die Knöpfe der Leiste ihre Beschriftung.

## Eine Aufgabe öffnen {#open-unit}

Ein Klick auf eine Zeile der Liste öffnet die Aufgabe, und zwar im zuletzt gewählten Reiter; ist dieser ausgeblendet,
öffnen die Eigenschaften. Die Zeile wird hervorgehoben.

Eine Aufgabe öffnet zum Lesen. Geändert wird erst nach *Bearbeiten* (siehe [Bearbeitungssperre](unit-lock.html)). Sind
an der bisher offenen Aufgabe Änderungen ungespeichert, fragt das Studio vorher (siehe
[Speichern, Verwerfen, Verlassen](save.html#leave)).

## Die Liste {#list}

- **Suche:** Das Feld *Suche nach Aufgaben* sucht in Kurzname und Name, nicht im Namen der Gruppe. Das ✕ leert es
  wieder.
- **Sortierung:** Ein Klick auf den Spaltenkopf *Kurzname* oder *Name* sortiert danach, ein zweiter kehrt die Richtung
  um. Anfangs ist nach Kurzname sortiert. Die Sortierung gilt in jeder Gruppe; die Gruppen selbst stehen alphabetisch.
- **Gruppen:** Aufgabengruppen lassen sich mit dem Pfeil an ihrem Namen auf- und zuklappen, alle zusammen mit dem Pfeil
  über der Liste. Eine zugeklappte Gruppe zeigt die Zahl ihrer Aufgaben. Aufgaben ohne Gruppe stehen in einer Gruppe
  ohne Namen. Sobald es Gruppen gibt, steht über der Liste, wie viele Gruppen und Aufgaben es gibt.
- **Neu laden:** Was andere anlegen oder ändern, erscheint erst nach einem Klick auf die beiden Pfeile über der Liste
  (*Aufgabenliste aktualisieren*). Von selbst aktualisieren sich nur die Schlösser, jede Minute (siehe
  [Zeichen in der Liste](#markers)).

## Zeichen in der Liste {#markers}

Vor dem Kurznamen stehen bis zu vier Zeichen. Was sie bedeuten, sagt auch der Hinweis beim Zeigen mit der Maus.

- **Punkt ganz links** (*Neue Kommentare*): Jemand anderes hat kommentiert, seit man die Kommentare der Aufgabe
  zuletzt gesehen hat. Er verschwindet, sobald man sie ansieht. Bei einer Aufgabe, die man noch nie geöffnet hat,
  erscheint er nicht.
- **Dreieck:** Mit der Spitze nach oben (*Abgegebene Aufgabe*) steht es im Abgabebereich: Die Aufgabe wurde aus einem
  anderen Arbeitsbereich hierher abgegeben. Mit der Spitze nach unten (*Zurückgegebene Aufgabe*) steht es im
  Arbeitsbereich, in den die Aufgabe aus dem Abgabebereich zurückgegeben wurde (siehe [Abgeben](move-copy-submit.html#submit)).
- **Farbiges Kästchen:** der Status der Aufgabe. Welche Status es gibt und welche Farbe sie haben, legen die Admins
  der Bereichsgruppe fest.
- **Schloss:** Jemand anderes bearbeitet die Aufgabe gerade, etwa „Mara Klein bearbeitet diese Aufgabe seit …“.
  Das Zeichen kann bis zu einer Minute nachgehen. Was in diesem Browser bearbeitet wird, ist nicht markiert.

## Die Reiter {#tabs}

Eine geöffnete Aufgabe hat bis zu sieben Reiter:

- *Eigenschaften* (siehe [Eigenschaften und Aktionen](unit-properties.html)), mit der
  [Technischen Validierung](unit-check.html);
- *Metadaten* (siehe [Metadaten und Items](metadata.html));
- *Editor*, *Vorschau* und *Kodierung*, wo der Schemer arbeitet (siehe [Editor, Vorschau und Kodierung](modules.html));
- *Kommentare* (siehe [Kommentare](comments.html));
- *Begleitmaterial* (siehe [Begleitmaterial](rich-notes.html)).

Der gewählte Reiter bleibt beim Wechsel zu einer anderen Aufgabe gewählt. Der Hilfe-Knopf in der Kopfzeile öffnet das
Kapitel zum gewählten Reiter.

Fehlt ein Reiter, ist er in den [Einstellungen des Arbeitsbereichs](workspace-settings.html#tabs) unter *Arbeitsfläche*
ausgeblendet. Die Eigenschaften
lassen sich nicht ausblenden. Neue Arbeitsbereiche blenden *Begleitmaterial* aus. Einstellen dürfen das die Admins der
Bereichsgruppe.

## Einen Reiter anheften {#pinned}

Die Stecknadel an einem Reiter heftet ihn rechts als dritte Spalte an; so stehen zwei Reiter nebeneinander, etwa
*Editor* und *Vorschau*. Die Eigenschaften haben keine Nadel. Das ✕ in der dritten Spalte löst den Reiter wieder.

![Angehefteter Reiter](pinned.png "Kommentare als angehefteter Reiter neben den Eigenschaften.")

Der angeheftete Reiter bleibt beim Wechsel zu einer anderen Aufgabe stehen. Neben dem Editor zeigt eine angeheftete
Vorschau Änderungen gleich, auch ungespeicherte. Die Linie vor der dritten Spalte lässt sich ziehen. Wird der
angeheftete Reiter in den Einstellungen ausgeblendet, löst er sich beim nächsten Wechsel der Aufgabe oder Neuladen der
Seite.

## Die Leiste {#bar}

Die Leiste über der Liste zeigt, was mit der geöffneten Aufgabe möglich ist:

- *Keine Aufgabe geöffnet*.
- *Nur lesen* mit dem Knopf *Bearbeiten*: Die Aufgabe ist zum Lesen offen.
- *Schreibgeschützt*: Die eigene Rolle erlaubt keine Änderungen (siehe [Lesen und kommentieren](#commenting)).
- *In anderem Tab*: Die Aufgabe wird in einem anderen Tab dieses Browsers bearbeitet.
- *Verwerfen*, *Speichern* und das Schloss *Bearbeitung beenden*: Die Aufgabe wird gerade bearbeitet (siehe
  [Speichern, Verwerfen, Verlassen](save.html)).
- „… in Bearbeitung“ ohne offene Aufgabe: Eine Aufgabe ist noch in eigener Bearbeitung, etwa nach dem Schließen eines
  Tabs. Ein Klick öffnet sie.

## Die Knöpfe unter der Liste {#buttons}

- Das **Plus** fügt Aufgaben hinzu. Für Entwickler:innen legt es gleich eine neue Aufgabe an; für Admins öffnet es ein
  Menü, das auch *Neu von vorhandener Aufgabe* und *Import von Aufgabe(n)* anbietet (siehe [Aufgaben anlegen,
  importieren, löschen](add-delete.html)).
- Der **Papierkorb** löscht Aufgaben. Er ist nur für Admins aktiv (siehe [Löschen](add-delete.html#delete)).
- **Weitere Funktionen** öffnet ein Menü mit allem, was mehrere Aufgaben oder den ganzen Arbeitsbereich betrifft.

![Weitere Funktionen](more-functions.png "Das Menü Weitere Funktionen, wie es die Rolle Admin sieht.")

Das Menü enthält, je nach Rolle:

- *Einstellungen*: die Einstellungen des Arbeitsbereichs, für Admins der Bereichsgruppe mit der Rolle Admin (siehe
  [Arbeitsbereichseinstellungen](workspace-settings.html));
- *Aufgabengruppen* (siehe [Aufgabengruppen](unit-groups.html)) und *Aufgabenfolgen* (siehe [Aufgabenfolgen anlegen und
  teilen](reviews.html)), für Admins;
- *Nutzer:innen*: wer im Arbeitsbereich Zugang hat;
- *Export*: Aufgaben als Datei herunterladen, etwa für das Testcenter (siehe [Export für das Testcenter](export.html));
- *Berichte* mit *Metadaten*, *Kodierung* und *Codebook* (siehe [Berichte](reports.html));
- *Druckvorschau* (siehe [Drucken](print.html));
- *Verschieben* (für Admins) und *Kopieren* in andere Arbeitsbereiche, *Abgeben* und *Zurückgeben* für den
  Abgabebereich (siehe [Verschieben, kopieren, abgeben, zurückgeben](move-copy-submit.html)).

Einträge, die die Rolle nicht nutzen darf, fehlen. *Abgeben* ist grau, wenn für den Arbeitsbereich kein Abgabebereich
festgelegt ist, *Zurückgeben*, wenn keine abgegebene Aufgabe da ist.

## Eine Aufgabe per Link {#link}

Die Adresse im Browser führt genau zur geöffneten Aufgabe und zum gewählten Reiter. Sie lässt sich kopieren und
weitergeben; einen eigenen Knopf dafür gibt es nicht. Wer den Link öffnet, braucht eine Rolle im Arbeitsbereich (siehe
[Rollen und Rechte](roles.html#no-access)). Ist der Reiter dort ausgeblendet, öffnen die Eigenschaften. Gibt es die
Aufgabe nicht mehr, erscheint oben „Daten/Objekt nicht gefunden.“

## Ein leerer Arbeitsbereich {#empty}

Ein neuer Arbeitsbereich hat noch keine Aufgaben: Die Liste ist leer, und die Leiste zeigt *Keine Aufgabe geöffnet*.

![Leerer Arbeitsbereich](empty-workspace.png "Ein Arbeitsbereich ohne Aufgaben.")

Die erste Aufgabe entsteht mit dem Plus unter der Liste. Eine neue Aufgabe ist gleich in Bearbeitung (siehe
[Bearbeitungssperre](unit-lock.html#new-unit)). Aufgaben aus einem anderen Studio werden mit *Import von Aufgabe(n)*
übernommen, das Admins im Menü des Plus finden (siehe [Importieren](add-delete.html#import)).

Solange der Arbeitsbereich leer ist, meldet *Export* „Dieser Arbeitsbereich enthält keine Aufgaben!“; *Druckvorschau*
und die drei Berichte tun nichts.

## Lesen und kommentieren {#commenting}

Wer im Arbeitsbereich die Rolle Kommentierer:in hat, ändert keine Aufgabe; die Leiste zeigt *Schreibgeschützt*. Alles
andere steht offen:

- Jede Aufgabe lässt sich öffnen, und jeder Reiter lässt sich ansehen: Inhalt im Editor, Vorschau, Kodierung,
  Eigenschaften und Metadaten.
- Kommentare werden im Reiter *Kommentare* geschrieben (siehe [Kommentare](comments.html)). Der Punkt *Neue Kommentare* in der Liste zeigt, wo andere
  seither kommentiert haben.
- Unter *Weitere Funktionen* stehen *Nutzer:innen*, *Export*, *Berichte*, *Druckvorschau*, *Kopieren* sowie *Abgeben* und
  *Zurückgeben*.

Was Kommentierer:innen sonst dürfen, beschreibt [Rollen und Rechte](roles.html#roles).
