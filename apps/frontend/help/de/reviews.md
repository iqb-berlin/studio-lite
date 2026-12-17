# Aufgabenfolgen anlegen und teilen

Eine Aufgabenfolge stellt Aufgaben eines Arbeitsbereichs zusammen, damit andere sie durchsehen und kommentieren: mit
einem Studio-Konto oder über einen Link mit Kennwort, ohne Konto. Die Kommentare landen bei den Aufgaben im Reiter
*Kommentare* (siehe [Kommentare aus einer Aufgabenfolge](comments.html#review)).

Verwaltet werden Aufgabenfolgen unter *Weitere Funktionen* mit *Aufgabenfolgen*. Der Eintrag ist nur für Admins des
Arbeitsbereichs da (siehe [Rollen und Rechte](roles.html)).

## Der Dialog {#dialog}

Der Dialog *Aufgabenfolgen verwalten* hat zwei Seiten:

- **Links** stehen die Aufgabenfolgen des Arbeitsbereichs mit *Name*, *Erstellt* und *Geändert*. Ein Klick auf einen
  Spaltenkopf sortiert, das Feld *Suche nach Aufgabenfolgen* darüber filtert nach Namen. Darunter liegen sechs Knöpfe:
  hinzufügen, löschen, starten, exportieren, drucken und den Link kopieren.
- **Rechts** steht zuerst „Bitte Aufgabenfolge wählen bzw. neu anlegen“. Ist eine Aufgabenfolge gewählt, stehen dort
  ihre Aufgaben und ihre Einstellungen, darunter *Speichern* und *Verwerfen*.

![Aufgabenfolgen verwalten](reviews.png "Eine Aufgabenfolge mit zwei Aufgaben, Kennwort und Kommentaren.")

*Schließen* ist grau, solange Änderungen nicht gespeichert sind. Wird der Dialog auf anderem Weg verlassen, etwa mit
Esc, wird vorher gefragt.

## Anlegen {#add}

*Aufgabenfolge hinzufügen* (das Plus) öffnet *Neue Aufgabenfolge* mit dem Feld *Name der Aufgabenfolge*. Mit
*Speichern* wird sie angelegt und gleich gewählt; ein leerer Name legt nichts an. Hat die bisher gewählte
Aufgabenfolge ungespeicherte Änderungen, wird vorher gefragt, ob sie verworfen werden.

## Die Aufgaben {#units}

Die Aufgaben werden in der Liste neben den Aufgabenfolgen angehakt; darüber steht, wie viele ausgewählt sind. Die Liste
arbeitet wie jede Auswahl von Aufgaben im Studio, mit Suche und Häkchen im Kopf (siehe [Die Auswahl der
Aufgaben](add-delete.html#select)).

Eine eigene Reihenfolge lässt sich nicht festlegen. Neu angehakte Aufgaben kommen ans Ende der Aufgabenfolge.

## Name, Kennwort und was zu sehen ist {#settings}

Im Bereich *Review-Einstellungen* stehen:

- *Name*: ohne ihn bleibt *Speichern* grau.
- *Kennwort*: Es steht im Klartext da. Solange es ein bis drei Zeichen hat, erscheint „Zugriff von Extern nur mit
  Kennwort (mind. 4 Zeichen)“. Ein geändertes Kennwort beendet jede Anmeldung über den Link spätestens eine halbe Stunde
  nach dem Speichern (siehe [Wenn die Anmeldung endet](review.html#logged-out)).
- Vier Häkchen, bei einer neuen Aufgabenfolge alle aus. Sie gelten für alle, die die Aufgabenfolge durchsehen, auch mit
  Konto.

| Häkchen | Was im Review dazukommt |
|---|---|
| *Zeige Metadaten* | rechts neben der Aufgabe die Beschreibung, die Metadaten und die letzten Änderungen |
| *Zeige Kodierung* | rechts neben der Aufgabe die Kodierung |
| *Kommentare möglich* | der Knopf *Kommentieren* |
| *Zeige bereits vergebene Kommentare* | die Kommentare anderer, rechts neben der Aufgabe und im Dialog zum Kommentieren |

Ist keines der Häkchen *Zeige Metadaten*, *Zeige Kodierung* und *Zeige bereits vergebene Kommentare* gesetzt, gibt es
rechts neben der Aufgabe keinen Bereich für weitere Informationen.

## Darstellung {#display}

Der Bereich *Booklet-Einstellungen* ist zugeklappt. Seine sechs Auswahlfelder legen fest, wie die Aufgaben im Review
angezeigt werden: die Knöpfe zum Blättern zwischen Seiten und zwischen Aufgaben, die *Darstellung der Seiten einer
Unit*, das *Pfeil-Design*, der Kopfbereich und eine Zeile mit dem Titel der Aufgabe.

Ein leeres Feld lässt die Voreinstellung gelten. Im Review heißt das: Kopfbereich ohne Text und keine Zeile mit dem
Titel. Der Hinweis „Standard:“ unter einem Feld nennt den Wert, der im Testcenter gilt. Beim Export der Aufgabenfolge
sind die Werte in den Einstellungen des Testhefts vorbelegt und lassen sich dort noch ändern.

## Speichern {#save}

Änderungen werden erst mit *Speichern* wirksam; danach steht „Aufgabenfolge gespeichert“. *Verwerfen* stellt den
gespeicherten Stand wieder her. Wird mit ungespeicherten Änderungen eine andere Aufgabenfolge gewählt oder eine neue
angelegt, wird vorher gefragt.

## Teilen {#share}

- *Aufgabenfolge starten* öffnet den gespeicherten Stand in einem neuen Tab. Ohne gespeicherte Aufgaben ist der Knopf
  grau.
- *Kopiere Link in Zwischenablage* kopiert den Link für Personen ohne Studio-Konto. Der Knopf ist grau, bis eine
  Aufgabenfolge mit mindestens einer Aufgabe und einem Kennwort von mindestens vier Zeichen gespeichert ist. Danach
  steht „Link in die Zwischenablage kopiert“.

Der Link führt zur Anmeldung, in der nur noch das Kennwort fehlt. Das Kennwort wird getrennt vom Link weitergegeben. Wer
über den Link kommt, sieht nur diese eine Aufgabenfolge. Sind Kommentare möglich, wird unter einem selbst eingegebenen
Namen kommentiert.

Wer im Arbeitsbereich eine Rolle hat, braucht weder Link noch Kennwort: Die Aufgabenfolge steht auf der Startseite unter
*Aufgabenfolge starten*, sobald sie eine Aufgabe hat (siehe [Startseite](start-page.html#reviews)). Wie das Durchsehen
selbst aussieht, beschreibt [Eine Aufgabenfolge durchsehen](review.html).

## Exportieren und drucken {#export}

- *Aufgabenfolge exportieren* öffnet den Export mit den Aufgaben der Aufgabenfolge, alle gewählt (siehe [Export für das
  Testcenter](export.html)). Die Einstellungen des Testhefts sind mit der Darstellung der Aufgabenfolge vorbelegt. Wird
  der Dialog *Aufgabenfolgen verwalten* geschlossen, bevor der Download fertig ist, bricht er ab.
- *Aufgabenfolge drucken* öffnet die *Druckoptionen*. *Drucken* darin öffnet die Druckseite mit allen Aufgaben der
  Aufgabenfolge (siehe [Drucken](print.html)).

Beide Knöpfe sind grau, solange die Aufgabenfolge keine gespeicherte Aufgabe hat.

## Löschen {#delete}

*Aufgabenfolge löschen* fragt „Die aktuell ausgewählte Aufgabenfolge wird gelöscht“; *Löschen* bestätigt.
Ungespeicherte Änderungen an ihr fallen dabei ohne eigene Frage weg. Die Kommentare aus der Aufgabenfolge bleiben bei
den Aufgaben.
