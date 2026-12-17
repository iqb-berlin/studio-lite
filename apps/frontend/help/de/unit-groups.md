# Aufgabengruppen

Aufgabengruppen ordnen die Liste eines Arbeitsbereichs: Jede Aufgabe steht in höchstens einer Gruppe, und die Liste
zeigt die Gruppen zum Auf- und Zuklappen (siehe [Die Liste](workspace.html#list)). Gruppen gelten nur im eigenen
Arbeitsbereich. Verschoben oder kopiert, verliert eine Aufgabe ihre Gruppe (siehe [Verschieben, kopieren, abgeben,
zurückgeben](move-copy-submit.html)).

## Gruppen verwalten {#manage}

Admins verwalten die Gruppen unter *Weitere Funktionen* → *Aufgabengruppen*. Ist eine Aufgabe mit Ungespeichertem
offen, fragt das Studio zuerst (siehe [Speichern, Verwerfen, Verlassen](save.html#other-functions)).

![Aufgabengruppen verwalten](unit-groups.png "Der Dialog Aufgabengruppen verwalten mit einer gewählten Gruppe.")

Links stehen die Gruppen, rechts die Aufgaben des Arbeitsbereichs:

- Die Zahl an einer Gruppe sagt, wie viele Aufgaben sie hat. Eine Gruppe ohne Aufgaben hat keine Zahl.
- *Suche nach Gruppen* filtert die Gruppen nach ihrem Namen.
- Solange keine Gruppe gewählt ist, steht rechts „Gruppe auswählen bzw. neu anlegen“. Ein Klick auf eine Gruppe zeigt
  rechts die Aufgaben mit Häkchen an denen, die in der Gruppe stehen.

## Aufgaben zuordnen {#assign}

Rechts werden Häkchen gesetzt oder entfernt, mit Suche und Kopf-Häkchen wie in jeder Auswahl (siehe [Aufgaben
auswählen](add-delete.html#select)). Sobald sich etwas ändert, färbt sich die rechte Seite, und unten werden
*Speichern* und *Verwerfen* aktiv:

- *Speichern* setzt die gewählten Aufgaben in die Gruppe und nimmt die anderen heraus: „Gruppe gespeichert“. Eine
  Aufgabe, die vorher in einer anderen Gruppe stand, wechselt dabei.
- *Verwerfen* stellt die Häkchen wieder her, wie sie gespeichert sind.

Eine Aufgabe, die gerade jemand anderes bearbeitet, behält ihre Gruppe; der Bericht *Gruppe speichern - unvollständig*
nennt sie (siehe [Rückmeldungen](add-delete.html#feedback)).

Wird mit ungespeicherten Häkchen eine andere Gruppe gewählt, eine Gruppe angelegt oder umbenannt, oder wird der Dialog
geschlossen, fragt das Studio: „Die Änderungen an der Aufgabengruppe werden verworfen.“ *Schließen* unten ist grau,
solange etwas ungespeichert ist.

## Anlegen, umbenennen, löschen {#edit}

Unter der Liste der Gruppen stehen drei Knöpfe:

- **Plus** (*Gruppe hinzufügen*) fragt in *Neue Aufgabengruppe* nach dem *Name der Gruppe*. Die neue Gruppe ist danach
  gewählt und hat noch keine Aufgaben.
- **Stift** (*Gruppe umbenennen*) ändert den Namen der gewählten Gruppe, für alle ihre Aufgaben. Bekommt sie den Namen
  einer anderen Gruppe, werden beide zu einer.
- **Papierkorb** (*Gruppe löschen*) löscht die gewählte Gruppe nach der Frage „Die aktuell ausgewählte Gruppe "…" wird
  gelöscht. Alle Aufgaben bleiben erhalten.“ Ihre Aufgaben stehen danach ohne Gruppe.

Ein Name braucht mindestens ein Zeichen: Solange das Feld leer ist, bleibt *Speichern* grau.

## Eine Gruppe für eine Aufgabe {#unit}

Einer einzelnen Aufgabe wird die Gruppe auch in ihren Eigenschaften gegeben, im Feld *Gruppe* (siehe [Name, Status,
Gruppe, Beschreibung](unit-properties.html#settings)). Dort wählen alle, die die Aufgabe bearbeiten dürfen, unter den
vorhandenen Gruppen. Eine neue Gruppe legt dort das Plus an; es steht nur für Admins und Admins der Bereichsgruppe da.
Ebenso wählt der Dialog *Neue Aufgabe* gleich eine Gruppe (siehe [Eine neue Aufgabe](add-delete.html#new)).
