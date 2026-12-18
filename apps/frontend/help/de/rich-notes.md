# Begleitmaterial

Im Reiter *Begleitmaterial* steht, was zu einer Aufgabe gehört, ohne Teil von ihr zu sein: Erläuterungen,
Kompetenzbeschreibungen, Quellen, Links auf Material. Es ist nach Kategorien geordnet. Neue Arbeitsbereiche blenden den
Reiter aus; eingeblendet wird er in den Einstellungen des Arbeitsbereichs (siehe [Reiter ein- und
ausblenden](workspace-settings.html#tabs)).

![Begleitmaterial](rich-notes.png "Begleitmaterial unter zwei von drei Kategorien; die dritte ist noch leer.")

## Kategorien {#categories}

Die Kategorien legt die Systemverwaltung für alle fest (siehe
[Einstellungen der Systemverwaltung](admin-settings.html#rich-note-tags)). Die Admins einer Bereichsgruppe können in
deren Einstellungen eigene festlegen, die dann für alle Arbeitsbereiche der Gruppe gelten (siehe
[Einstellungen der Bereichsgruppe](group-settings.html#rich-note-tags)). Die Kategorien bilden einen Baum:

- Die obersten Kategorien stehen immer da, auch ohne Begleitmaterial. So ist zu sehen, wozu eine Aufgabe beschrieben
  werden soll.
- Unterkategorien erscheinen nur, wenn unter ihnen etwas steht.
- Begleitmaterial, dessen Kategorie es nicht mehr gibt, geht nicht verloren: Es steht unter *Uneindeutiges
  Begleitmaterial*, mit dem Hinweis *Frühere Kategorie:* und ihrem alten Namen.

## Begleitmaterial anlegen {#add}

Das Plus an einer Kategorie öffnet den Dialog *Begleitmaterial hinzufügen*:

- **Kategorie:** vorgewählt ist die, an der das Plus stand; zur Wahl stehen die Kategorien unter derselben obersten
  Kategorie.
- **Begleitmaterial:** der Text, mit einer Werkzeugleiste für Formatierung, Farben, Aufzählungen und Bilder; für Bilder
  gelten dieselben Grenzen wie bei Kommentaren (siehe [Einen Kommentar schreiben](comments.html#write)). Eingefügte
  Zeilen wie „a)“, „b)“ werden zur Liste. Auch hier verbindet *Mit Item verbinden* das Material mit Items der Aufgabe.
  Für Listen gibt es zwei Knöpfe, *Aufzählung (unnummeriert)* und *Aufzählung (nummeriert)*. Der Pfeil neben jedem wählt
  die Art der Zeichen: Punkt, Kreis oder Quadrat, oder Ziffern, Buchstaben, römische Zahlen und griechische Buchstaben.
- **Links:** *Link hinzufügen* fügt einen Link an, mit *URL*, *Typ*, *Bezeichnung* und *Beschreibung*. Als Typ stehen
  sieben Arten zur Wahl, von *Kompetenzbeschreibung* bis *Beispielaufgabe (Training)*. *Link entfernen* nimmt ihn wieder
  heraus.

*Hinzufügen* ist grau, solange weder Text noch Item noch Link angegeben ist, und solange bei einem Link *URL* oder
*Bezeichnung* fehlt. Gespeichert ist das Begleitmaterial, sobald der Dialog mit *Hinzufügen* schließt; *Speichern* in
der Leiste braucht es nicht.

## Ändern und löschen {#edit}

Der Stift an einem Begleitmaterial öffnet *Begleitmaterial bearbeiten*, mit denselben Feldern; *Speichern* schließt ihn.
Der Papierkorb löscht nach der Frage „Soll dieses Begleitmaterial wirklich gelöscht werden?“. Auch das wirkt sofort.

## Wer Begleitmaterial ändert {#who}

Lesen kann es jede Rolle. Anlegen, ändern und löschen:

- **Entwickler:innen und Admins** nach *Bearbeiten*, wie die übrigen Reiter (siehe
  [Bearbeitungssperre](unit-lock.html)).
- **Admins der Bereichsgruppe** auch ohne eigene Rolle zum Bearbeiten, solange niemand sonst die Aufgabe bearbeitet
  (siehe [Was die Sperre schützt](unit-lock.html#protected-free)).

## Wenn das Begleitmaterial nicht lädt {#not-loaded}

„Das Begleitmaterial konnte nicht geladen werden.“ heißt: Die Antwort des Servers kam nicht an. Ebenso melden sich
Fehler beim Speichern und Löschen. Meist hilft es, die Aufgabe noch einmal zu öffnen oder die Seite neu zu laden.
