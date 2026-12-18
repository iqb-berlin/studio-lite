# Export für das Testcenter

*Export* unter *Weitere Funktionen* lädt Aufgaben als eine ZIP-Datei herunter. Die Datei lässt sich ins Testcenter
hochladen, in ein anderes Studio importieren (siehe [Importieren](add-delete.html#import)) oder aufbewahren. Exportieren
dürfen alle Rollen. Exportiert wird der gespeicherte Stand (siehe [Speichern, Verwerfen,
Verlassen](save.html#other-functions)).

## Aufbau {#layout}

Der Dialog *Aufgabe(n) als Datei herunterladen* hat zwei Hälften: links die Auswahl der Aufgaben (siehe [Aufgaben
auswählen](add-delete.html#select)), die geöffnete vorgewählt; rechts, was in die Datei kommt.

![Export](export.png "Der Dialog Aufgabe(n) als Datei herunterladen.")

Rechts stehen untereinander:

- *Exportformat* und *Zusätzliche Dateien*;
- *Testtaker-Einstellungen*: Logins für das Testcenter;
- *Booklet-Einstellungen*: das Testheft, erst aktiv, wenn Logins erzeugt werden.

*Herunterladen* startet den Export. Das Studio zeigt den Fortschritt und speichert die Datei unter einem Namen wie
„2026-12-16 studio unit download.zip“, mit dem Datum des Tages. Der Export läuft weiter, auch wenn inzwischen eine
Aufgabe geöffnet wird.

## Format und zusätzliche Dateien {#files}

- **Exportformat:** *XML* ist das Format, das das Testcenter liest. *JSON (Experimentell)* ist ein neueres Format, das
  das Studio selbst wieder importiert. Testheft und Testtaker-Datei (siehe [Logins](#logins)) bleiben auch dann XML.
- **Zusätzliche Dateien:** je eine Datei für Metadaten und Items (im XML zusammen, im JSON getrennt), das Kodierschema,
  die Kommentare und das Begleitmaterial. Ein Kästchen wird aktiv und angehakt, sobald eine gewählte Aufgabe dafür
  etwas hat; der Haken lässt sich entfernen. Hat keine etwas, ist es grau, und darunter steht etwa „Keine der gewählten
  Aufgaben hat Kommentare“. Bei den Kommentaren steht „Hinweis: Voten (Daumen hoch/runter) werden beim Export nicht
  übernommen.“
- **Player hinzufügen** legt die Player der Aufgaben dazu. Fehlt einer Aufgabe ein gültiger Player, ist sie dann nicht
  wählbar: „Es sind nur Aufgaben wählbar, die einen gültigen Player gesetzt haben“. Hat keine Aufgabe des
  Arbeitsbereichs einen, ist das Kästchen grau.
- **Widgets hinzufügen** legt die Widgets dazu, die die gewählten Aufgaben brauchen; sonst ist es grau („Keine der
  gewählten Aufgaben braucht ein Widget“).

## Logins {#logins}

Unter *Testtaker-Einstellungen* → *Logins generieren* wird eingetragen, wie viele Logins das Testcenter je Modus
bekommt:

- *Anzahl für Review* (`run-review`): zum Durchsehen;
- *Anzahl für Monitor* (`monitor-group`): zum Beobachten der Gruppe;
- *Anzahl für Test* (`run-hot-return`): für den Test selbst.

Sobald eine Zahl größer als null ist, kommen eine Testtaker-Datei und ein Testheft in die ZIP-Datei. Die Login-Namen
und Kennwörter erzeugt das Studio. *Ohne Kennwort (nur Login-Name)* lässt die Kennwörter weg; die Login-Namen werden
dafür länger.

Darunter stehen die *Bezeichnung der Testgruppe in der Testtaker-Datei (optional)*, vorbelegt mit „Gruppe 1“, und die
*Sichtbarkeit des Testhefts für Beobachter*, die nur mit Logins für den Monitor wählbar ist. Zur Wahl stehen *visible*,
*collapsed* und *hidden*, wie das Testcenter sie nennt; ohne Eintrag gilt, was das Testcenter vorsieht. Ohne *Player
hinzufügen* steht „Der Export enthält keine Player. Sie müssen im Testcenter bereits vorhanden sein.“

## Testheft und Ablauf {#booklet}

Die *Booklet-Einstellungen* gelten für das Testheft, das mit den Logins entsteht:

- Die **ID** ist Pflicht und darf nur A–Z, a–z, Ziffern, `_` und `-` enthalten; sie ist zugleich der Name der
  Testheft- und der Testtaker-Datei. Voreingestellt ist `booklet1`. Ist sie leer oder ungültig, bleibt *Herunterladen*
  grau.
- Der **Anzeigename** ist frei.
- Darunter folgen die Ablaufparameter des Testcenters, etwa *Darstellung der Seiten einer Unit* oder
  *Navigationsbuttons für die Navigation zwischen den Aufgaben*. Jeder zeigt seinen Standard („Standard: …“); was leer
  bleibt, entscheidet das Testcenter.

## Probleme vor dem Export {#problems}

Bevor die Datei entsteht, prüft das Studio die gewählten Aufgaben. Findet es etwas, erscheint *Probleme vor dem Export*
mit den betroffenen Aufgaben, je nach Fall:

- Zwei Variablen haben dieselbe ID. Im XML nimmt das Testcenter solche Aufgaben ab Version 19 nicht an; im JSON können
  Programme, die Variablen über ihre ID zuordnen, die beiden verwechseln.
- Das Kodierschema weist der Schemer zurück, oder es ist nicht lesbar; geprüft nur, wenn das Kodierschema mitgeht.
- Im XML-Format: Der Kurzname ist im XML keine gültige ID.

Die übrigen Aufgaben sind davon nicht betroffen. *Trotzdem exportieren* lädt alles herunter, *Abbrechen* führt zum
Export-Dialog zurück. Dieselben Befunde zeigt die [Technische Validierung](unit-check.html) an jeder Aufgabe, mit dem
Weg zur Behebung. Konnte die Prüfung nicht laufen, steht das unten im Export-Dialog.

Was beim Export selbst nicht ging, steht in der ZIP-Datei in `_export-report.json`.
