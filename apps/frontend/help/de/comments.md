# Kommentare

Im Reiter *Kommentare* wird über eine Aufgabe gesprochen: Hinweise, Fragen, Antworten. Kommentiert wird ab der Rolle
Kommentierer:in, auch ohne *Bearbeiten* und auch, während jemand anderes die Aufgabe bearbeitet. Ein Kommentar ist
gespeichert, sobald er gesendet ist; *Speichern* in der Leiste braucht er nicht.

![Kommentare](comments.png "Ein Diskussionsfaden mit Antwort und Zustimmung.")

## Aufbau {#layout}

- **Oben** stehen der Filter (*Kommentare filtern*) und eine Zeile, die zählt: „Anzahl der Kommentare insgesamt: …“,
  dazu, wie viele davon verborgen oder weggefiltert sind.
- **Darunter** stehen die Diskussionsfäden, der älteste zuerst, jeder Kommentar mit seinen Antworten.
- **Unten** steht das Feld *Kommentar verfassen …*.

Jeder Kommentar zeigt das Kürzel und den Namen der Person und wann er geschrieben wurde; wurde er geändert, steht die
Änderungszeit in Klammern dahinter. Eigene Kommentare sind anders eingefärbt.

## Einen Kommentar schreiben {#write}

Über dem Feld steht eine Werkzeugleiste: *Fett*, *Kursiv*, *Unterstrichen*, *Hochgestellt*, *Tiefgestellt*,
*Durchgestrichen*, *Textfarbe*, *Texthintergrund*, Aufzählungen und *Bild*. *Kommentar senden* ist grau, solange das Feld
leer ist; das ✕ (*Abbrechen*) leert es.

*Bild* fügt ein Bild aus einer Datei ein. Ist seine längere Seite größer als 1000 Pixel, wird es dabei verkleinert; GIF
und SVG bleiben, wie sie sind. Ist das Bild danach noch größer als 2 MB, wird es nicht eingefügt, und eine Meldung sagt
es.

Gesendet ist der Kommentar für alle sichtbar, die die Aufgabe öffnen. In der Aufgabenliste erscheint bei ihnen der Punkt
*Neue Kommentare* (siehe [Zeichen in der Liste](workspace.html#markers)).

## Mit Items verbinden {#items}

*Mit Item verbinden* über dem Feld ordnet den Kommentar einem oder mehreren Items der Aufgabe zu (siehe
[Metadaten und Items](metadata.html#item)). Die Items stehen dann als Kürzel am Kommentar.

- Bearbeitet jemand anderes die Aufgabe, ist die Verbindung grau: *Mit Item verbinden: Aufgabe wird bearbeitet*. Der
  Kommentar selbst lässt sich trotzdem senden (siehe [Bearbeitungssperre](unit-lock.html#held)).
- Gibt es ein Item beim Senden nicht mehr, wird der Kommentar ohne es gespeichert, und das Studio sagt es.
- Beginnt eine andere Sitzung die Bearbeitung, während der Kommentar geschrieben wird, wird er ohne Items gespeichert:
  „Die Items sind nicht zugeordnet: Die Aufgabe wird gerade in einer anderen Session bearbeitet.“

## Antworten, ändern, löschen {#reply}

Neben jedem Kommentar stehen Symbole; was sie tun, sagt der Hinweis beim Zeigen mit der Maus.

- **Antworten** schreibt eine Antwort in den Faden. Sie übernimmt die Item-Verbindungen des Kommentars.
- **Bearbeiten** ändert den Text. Das geht nur bei eigenen Kommentaren.
- **Löschen** löscht nach einer Frage, bei einem Kommentar mit Antworten den ganzen Faden. Eigene Kommentare kann jede
  Person löschen, die Admins der Bereichsgruppe und die Systemverwaltung auch fremde.

## Verbergen und filtern {#filter}

- **Verbergen** (durchgestrichenes Auge) blendet einen Kommentar in diesem Reiter aus, für alle; *Anzeigen* holt ihn
  zurück. Verborgene Kommentare zählt die Zeile oben mit. Der Ausdruck und Aufgabenfolgen, die die Kommentare anderer
  zeigen, zeigen auch verborgene Kommentare.
- **Kommentare filtern** öffnet den Filter. *Sichtbarkeitseinstellungen ignorieren* zeigt auch verborgene Kommentare. Der
  *Votum-Filter* zeigt nur Kommentare *Mit Zustimmung*, *Mit Ablehnung* oder *Kontrovers*, der *Item-Filter* nur
  Kommentare zu bestimmten Items oder solche ohne Item (*Keine Item Verbindung*). Eine Zahl am Filterknopf zählt die
  aktiven Filter.

## Zustimmen und ablehnen {#votes}

Mit den Daumen unter einem Kommentar wird ihm zugestimmt oder widersprochen; ein zweiter Klick nimmt das Votum zurück. Ein
Klick auf die Zahl daneben öffnet die *Votum-Übersicht*: wer zugestimmt und wer abgelehnt hat. Abstimmen geht nur mit
einem Studio-Konto, also nicht über den Link einer Aufgabenfolge.

## Kommentare aus einer Aufgabenfolge {#review}

Wer eine Aufgabenfolge durchsieht, kommentiert dort in einem eigenen Dialog. Die Kommentare landen bei derselben Aufgabe
und erscheinen hier im Reiter wie alle anderen. Im Review gilt dabei:

- Wer über den Link ohne Studio-Konto kommt, gibt vor dem ersten Kommentar einen Namen ein. Dieser Name steht dann am
  Kommentar.
- Ob die Kommentare anderer zu sehen sind, legt die Aufgabenfolge fest. Sonst zeigt der Dialog nur das Feld für einen
  neuen Kommentar.
- Ohne Studio-Konto lässt sich nicht abstimmen und nichts verbergen.
- Nach dem Senden schließt der Dialog, außer er zeigt die Kommentare anderer.

Wie Aufgabenfolgen angelegt werden, beschreibt [Aufgabenfolgen anlegen und teilen](reviews.html).
