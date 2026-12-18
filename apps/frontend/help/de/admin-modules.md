# Module, Widgets und Pakete

Was die Aufgaben zum Laufen brauchen, installiert die Systemverwaltung: unter *Module* Editoren, Player und Schemer,
unter *Widgets* Werkzeuge wie einen Rechner, unter *Pakete* Dateien wie GeoGebra, die Aufgaben nachladen. Was ein
Modul ist, beschreibt [Das Studio im Überblick](overview.html#modules).

## Module {#modules}

Unter *Module* stehen die installierten Module in drei Tabellen: *Player (Vorschau)*, *Editor* und
*Schemer (Kodierung)*. Darüber steht, wie viele es von jeder Art gibt. Mit *Alle*, *Player*, *Editor* und *Schemer*
wird nur eine der Tabellen gezeigt; dabei werden alle Markierungen aufgehoben.

![Module](admin-modules.png "Die installierten Module, nach Art getrennt.")

Die Spalten sind *Name*, *ID*, *Model*, *Version*, *API-Version* (die Version der Verona-Spezifikation), *Datum/Zeit*,
*Größe* und *Hilfe*. Ein Klick auf den Namen lädt das Modul als Datei herunter.

- **Hochladen:** Das Symbol mit der Wolke (*Modul(e) hochladen/aktualisieren*) nimmt eine oder mehrere Dateien. Jede
  Minor-Version eines Moduls ist ein eigener Eintrag; eine neuere Patch-Version ersetzt die ältere derselben
  Minor-Version. Was nicht übernommen wird, steht mit dem Grund in der Liste der Dateien (siehe [Meldungen beim
  Hochladen](#upload-messages)).
- **Löschen:** Die Häkchen vor den Zeilen markieren Module; *Markierte löschen* löscht sie nach einer Frage.
- **Hilfe:** Sind alle Dateien verarbeitet, fragt *Adresse der Hilfe* nach der Adresse der Hilfe jedes hochgeladenen
  Moduls, mit einem Feld je Modul. Im Feld steht die Adresse, die das Modul schon hat oder von der höchsten
  installierten Version desselben Moduls übernimmt, sonst eine, die das Studio kennt (bisher die von aspect-Editor,
  aspect-Player und IQB-Schemer), sonst nichts.
  *Prüfen* öffnet die Adresse für die Version des Moduls und die Sprache der Oberfläche in einem neuen
  Tab. *Speichern* übernimmt die Adressen, *Abbrechen* lässt alles, wie es ist. Danach ändert der Stift in der Spalte
  *Hilfe* die Adresse. Sie erscheint im Hilfefenster unter *Modul* (siehe [Hilfe zum Studio](index.html#module-help)).
  In der Adresse wird `{version}` durch die Version des Moduls ersetzt und `{lang}` durch die Sprache der Oberfläche.
  Es gehen nur `https:`-Adressen. Ein geleertes Feld entfernt die Adresse.

## Welche Version eine Aufgabe bekommt {#versions}

Eine Aufgabe nennt ihre Module mit Version. Ist genau diese Version nicht installiert, wohl aber eine spätere
Minor-Version desselben Moduls, etwa 2.6 statt 2.5, arbeitet das Studio mit dieser und sagt es in den Eigenschaften der
Aufgabe (siehe [Eigenschaften und Aktionen](unit-properties.html#modules)). Mit welchen Modulen eine neue Aufgabe
angelegt wird, legt jeder Arbeitsbereich in seinen Einstellungen fest (siehe
[Arbeitsbereichseinstellungen](workspace-settings.html#modules)). Einen Standard für das ganze Studio gibt es bei
Modulen nicht.

Wird ein Modul gelöscht, das Aufgaben oder Arbeitsbereiche nutzen, zeigen deren Einstellungen danach einen Hinweis. Die
Technische Validierung nennt die Aufgaben, deren Module fehlen (siehe [Technische
Validierung](unit-check.html#modules)).

## Widgets {#widgets}

Widgets sind Werkzeuge, die eine Aufgabe während der Bearbeitung öffnen kann, etwa ein Rechner, ein Periodensystem
oder ein Moleküleditor. Unter *Widgets* stehen sie in einer Tabelle je Art. Hochgeladen, heruntergeladen, gelöscht
und mit der Adresse ihrer Hilfe versehen werden sie wie Module; andere Dateien als Widgets nimmt der Reiter nicht an.

Fehlt ein Widget, das eine Aufgabe braucht, meldet die Technische Validierung „Widget, nicht installiert“, und die
Vorschau sagt es (siehe [Editor, Vorschau und Kodierung](modules.html#widgets)).

## Pakete {#packages}

Ein Paket ist eine Zip-Datei mit dem Namen `….itcr.zip`, die Aufgaben nachladen, etwa GeoGebra. Aufgaben nennen ein
Paket nur beim **Paketnamen**, nicht beim Dateinamen. Unter *Pakete* stehen die installierten Pakete mit *Datei*,
*Paketname*, *Standard* und *Hochgeladen am*.

![Pakete](admin-packages.png "Ein installiertes Paket, Standard für seinen Paketnamen.")

- **Hochladen:** Das Symbol mit der Wolke (*Resource-Package hochladen/aktualisieren*) öffnet *Paket hochladen*. Der
  Paketname ist aus dem Dateinamen vorgeschlagen und lässt sich ändern: 1 bis 100 Zeichen, ohne „/“. Das erste Paket
  eines Paketnamens wird dessen Standard. Was nicht übernommen wird, steht mit dem Grund in der Liste der Dateien (siehe
  [Meldungen beim Hochladen](#upload-messages)).
- **Ersetzen:** Hat die Datei denselben Namen wie ein installiertes Paket, heißt der Knopf *Überschreiben*; der Dialog
  nennt die Bereichsgruppen, die das Paket sofort in der neuen Fassung bekommen.
- **Paketname ändern:** Der Stift neben dem Paketnamen ändert ihn. Solange das Paket genutzt wird, als Standard oder
  von einer Bereichsgruppe gewählt, ist das gesperrt, und der Dialog sagt, was zuerst zu ändern ist.
- **Standard:** Ein gefüllter Stern markiert den Standard eines Paketnamens. Ein Klick auf den leeren Stern eines
  anderen Pakets macht es nach einer Frage zum Standard. Alle Bereichsgruppen, die dem Standard folgen, bekommen es
  sofort; Gruppen mit fester Version behalten ihre (siehe [Einstellungen der
  Bereichsgruppe](group-settings.html#packages)).
- **Herunterladen:** Ein Klick auf den Dateinamen.
- **Löschen:** Häkchen setzen, dann *Markierte löschen*. Ist ein markiertes Paket in Gebrauch, wird nichts gelöscht.

Über der Tabelle steht, wie viele Pakete markiert sind, bei gefilterter Tabelle auch, wie viele davon ausgeblendet
sind; mit *ausgeblendete abwählen* werden diese abgewählt. Der Schalter „Häkchen in der Kopfzeile wirkt nur auf
angezeigte Einträge“ legt fest, ob das Häkchen im Kopf der Tabelle nur die angezeigten oder alle Pakete an- und
abwählt.

## Meldungen beim Hochladen {#upload-messages}

Was beim Hochladen von Modulen, Widgets und Paketen nicht übernommen wird, steht mit dem Grund in der Liste der Dateien:

| Meldung | Bedeutung |
|---|---|
| „Nicht übernommen: Die neuere Version … ist bereits installiert.“ | Von derselben Minor-Version ist eine neuere Patch-Version installiert. |
| „Nicht übernommen: Die Datei ist kein Verona-Modul.“ | |
| „Nicht übernommen: Die Datei ist kein Modul der Art, die auf dieser Seite verwaltet wird.“ | Ein Widget wurde unter *Module* hochgeladen oder ein Player, Editor oder Schemer unter *Widgets*. |
| „Nicht übernommen: Der Dateiname endet nicht auf „.itcr.zip“.“ | |
| „Nicht übernommen: Dieser Dateiname ist für ein Paket nicht zulässig.“ | Der Dateiname beginnt etwa mit einem Punkt. |
| „Nicht übernommen: Die Datei wurde nicht als Zip-Datei erkannt.“, „Nicht übernommen: Die Datei ist kein lesbares Zip-Archiv.“ | |
| „Nicht übernommen: Ein Paket dieses Namens wurde inzwischen installiert.“ | Während der Dialog offen war, wurde ein Paket mit demselben Dateinamen installiert. |
| „Fehler: Server meldet Problem mit Datenbank oder Datei zu groß.“ | |
