# Drucken

Das Studio druckt Aufgaben über eine eigene Druckseite. Sie öffnet in einem neuen Tab und zeigt jede gewählte Aufgabe
mit Eigenschaften, Metadaten, Kommentaren, Kodierung und Vorschau, je nach Druckoptionen. Gedruckt wird die Seite mit
der Druckfunktion des Browsers, etwa mit Strg+P; jede Aufgabe beginnt auf einer neuen Seite. Drucken dürfen alle Rollen.

## Mehrere Aufgaben {#units}

*Druckvorschau* unter *Weitere Funktionen* öffnet den Dialog *Druckvorschau von Aufgaben erstellen*: links die
Auswahl der Aufgaben (siehe [Aufgaben auswählen](add-delete.html#select)), die geöffnete vorgewählt, rechts die
*Druckoptionen*. *Erstellen* öffnet die Druckseite. Gedruckt wird der gespeicherte Stand (siehe [Speichern, Verwerfen,
Verlassen](save.html#other-functions)).

![Druckvorschau von Aufgaben erstellen](print-units.png "Der Dialog Druckvorschau von Aufgaben erstellen.")

## Eine Aufgabe aus der Vorschau {#preview}

In der Leiste unter der Vorschau einer Aufgabe öffnet *Drucken* die *Druckoptionen* allein; *Drucken* darin öffnet die
Druckseite mit dieser Aufgabe (siehe [Editor, Vorschau und Kodierung](modules.html#preview)). Ist in der Aufgabe etwas
ungespeichert, steht stattdessen „Aufgaben Änderungen erst speichern“.

Auch eine Aufgabenfolge lässt sich so drucken, aus ihrer Verwaltung heraus (siehe [Exportieren und
drucken](reviews.html#export)).

## Die Druckoptionen {#options}

| Option | Druckt | Voreingestellt |
|---|---|---|
| *Im Querformat drucken* | die Seiten quer | nein |
| *Eigenschaften drucken* | Status, Gruppe, *Beschreibung/Notizen*, *Transkript*, die Module und die letzten Änderungen | ja |
| *Metadaten drucken* | die Metadaten der Aufgabe und ihrer Items | ja |
| *Kommentare drucken* | die Kommentare, mit den verbundenen Items | ja |
| *Kodierung drucken* | je Variable die Codes, Regeln und Instruktionen für manuelles Kodieren | ja |
| *Vorschau(Player) drucken* | die Aufgabe, wie der Player sie zeigt | ja |
| *Element-Ids in Vorschau(Player) einbetten* | die IDs der Elemente in der Vorschau | ja |
| *Vorschau(Player)-Höhe automatisch ermitteln* | jede Vorschau so hoch, wie ihr Inhalt ist | ja |
| *Höhe der Vorschau* | eine feste Höhe in Pixeln für alle Vorschauen | 1000 |

Die drei letzten Optionen hängen an *Vorschau(Player) drucken* und sind ohne sie grau. *Höhe der Vorschau* gilt nur,
wenn die Höhe nicht automatisch ermittelt wird. Name und Kurzname stehen immer über der Aufgabe.

## Die Druckseite {#page}

Die Druckseite zeigt die Aufgaben untereinander. Die Kopfzeile des Studios erscheint nicht im Druck.

![Druckseite](print-page.png "Der Anfang einer Aufgabe auf der Druckseite, mit Eigenschaften, Metadaten und Kodierung.")

- Unter jeder Vorschau ändert *Höhe der Vorschau ändern* die Höhe für diese Aufgabe, etwa wenn die automatische Höhe
  zu knapp ist. Das Feld erscheint nicht im Druck.
- Fehlt einer Aufgabe ein Player, wird keine Vorschau gedruckt.
- Antworten stehen eingerückt und mit einem Pfeil unter dem Kommentar, auf den sie antworten. Auch verborgene Kommentare
  werden gedruckt: *Verbergen* wirkt nur im Reiter *Kommentare*.
- Ohne Kommentare, Metadaten oder Kodierung steht „Keine Kommentare“, „Keine Metadaten“ oder „Keine Kodierung“.
