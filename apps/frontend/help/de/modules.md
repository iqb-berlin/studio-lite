# Editor, Vorschau und Kodierung

In drei Reitern arbeiten die Verona-Module der Aufgabe: im *Editor* entsteht ihr Inhalt, die *Vorschau* spielt sie mit
dem Player ab, und in der *Kodierung* entsteht mit dem Schemer ihr Kodierschema. Wie man in einem Modul arbeitet,
beschreibt dessen eigene Hilfe. Dieses Kapitel beschreibt, was das Studio um die Module herum tut.

## Die Hilfe der Module {#module-help}

Das Hilfefenster zeigt auch die Hilfe der Module: Mit *Modul* unter seiner Titelleiste wird umgeschaltet. Vorgewählt
ist das Modul, das die Einstellungen des Arbeitsbereichs für den gewählten Reiter vorsehen: auf *Vorschau* der Player, auf
*Kodierung* der Schemer, sonst der Editor (siehe [Hilfe zu den Modulen](index.html#module-help)).

## Editor {#editor}

Der Reiter *Editor* zeigt den Editor, der in den Eigenschaften gewählt ist (siehe
[Verona-Module](unit-properties.html#modules)).

- **Bearbeiten:** Geändert wird der Inhalt erst nach *Bearbeiten*; bis dahin zeigt der Editor ihn nur. Beginnt oder endet
  die Bearbeitung, lädt der Editor neu (siehe [Bearbeitungssperre](unit-lock.html)).
- **Speichern:** Was im Editor geändert wird, sichert *Speichern* in der Leiste, zusammen mit den anderen Reitern. Bis
  dahin ist es ungespeichert, aber schon in der Vorschau und der Technischen Validierung zu sehen.
- **Aktivität:** Eingaben im Editor zählen als Aktivität. Nach 30 Minuten ohne Eingabe endet die Bearbeitung (siehe
  [Bearbeitungssperre](unit-lock.html#inactive)).

Erscheint kein Editor, sagt der Reiter warum:

- „Kein gültiger Editor zugewiesen. Bitte gehen Sie zu "Eigenschaften".“: In den Eigenschaften ist kein Editor gewählt,
  oder er ist nicht installiert.
- „Der Editor "…" konnte nicht geladen werden.“: Der Editor ist eingetragen, ließ sich aber nicht laden.
- „Konnte Aufgabendefinition nicht laden“: Der Inhalt kam vom Server nicht an.

## Vorschau {#preview}

Die *Vorschau* spielt die Aufgabe mit dem Player ab, wie Testpersonen sie sehen, und zwar im aktuellen Stand, auch mit
ungespeicherten Änderungen. Antworten werden nicht gespeichert. Bleibt beim Wechsel zu einer anderen Aufgabe der Player
derselbe, bekommt er nur die neue Aufgabe; braucht sie einen anderen, lädt der Player neu. Will der Player zu einer
anderen Seite, wechselt die Vorschau dorthin und meldet „Player sendet PageNavigationRequest: "…"“. Will er zu einer
anderen Aufgabe, meldet sie nur „Player sendet UnitNavigationRequest: "…"“ und bleibt bei dieser Aufgabe.

Unter dem Player steht eine Leiste aus Symbolen; was sie tun, sagt der Hinweis beim Zeigen mit der Maus.

![Vorschau](preview-bar.png "Die Leiste unter der Vorschau.")

- **P, R, F:** was der Player meldet. *P* ist die Vollständigkeit der Präsentation: ob alles gesehen oder gehört wurde.
  *R* ist die Vollständigkeit der verpflichtenden Antworten. *F* sagt, ob der Player den Fokus hat. Die Farbe zeigt
  *Vollständig*, *Teilweise* oder *Keine*.
- **Pflichtfelder prüfen** (Warndreieck) bittet den Player, so zu reagieren, als wollten Testpersonen die Aufgabe mit
  fehlenden Pflichtantworten verlassen. Was dann geschieht, entscheidet der Player. Ältere Player kennen das nicht; dann
  ist der Knopf grau.
- **Kodierung prüfen** kodiert die bisherigen Antworten mit dem aktuellen Kodierschema, auch einem ungespeicherten, und
  zeigt das *Kodierergebnis* je Variable. Ohne Antworten erscheinen die Variablen ohne Wert. Hat die Aufgabe kein
  Kodierschema, zeigt der Dialog nur die Antwortdaten; ohne Antworten und Schema kommt „Kodierung erst anlegen und
  verändern!“. Im Dialog grenzt *Filtern nach...* die Variablen ein. *Nur Variablen mit Codes* blendet die übrigen aus,
  *Rohdaten anzeigen* zeigt dieselben Daten als JSON, und *Transformierte Werte (Fragmentierung)* zeigt die Werte nach
  der Fragmentierung; ist dieser Schalter grau, sagt ein Hinweis daneben, warum. Ist das Kodierschema in einem neueren
  Format geschrieben, als das Studio kennt, steht unten „Diese Aufgabe verwendet Schemaformat … Diese Studio-Version
  unterstützt Format … Das Kodierergebnis kann deshalb abweichen.“
- **Drucken** öffnet die *Druckoptionen* und danach die Druckansicht in einem neuen Tab. Bei ungespeicherten Änderungen
  kommt stattdessen „Aufgaben Änderungen erst speichern“. Die Optionen beschreibt [Drucken](print.html#options).
- **Seitendarstellung** stellt ein, wie der Player mehrere Seiten zeigt: *Blättern*, *Schaltflächen* (Standard),
  *Scrollen* oder *Magnetisch Scrollen*. Die Wahl gilt für alle Aufgaben, bis die Seite neu geladen wird.
- **Seiten:** Hat die Aufgabe mehr als eine Seite, steht die Seitenwahl ‹ 1 2 3 › da (*Seite auswählen*).
- Am Ende der Leiste steht der Name des Players.

## Widgets und Laufzeitfehler {#widgets}

- **Widgets:** Ruft der Player ein Hilfsmittel auf, ein Widget, öffnet es sich über der Vorschau. Das Ergebnis geht nur
  über den Knopf im Widget an den Player zurück; das ✕ schließt es ohne Ergebnis. Gibt es kein passendes Widget, sagt
  das Studio es. Widgets installiert die Systemverwaltung (siehe [Module, Widgets und
  Pakete](admin-modules.html#widgets)).
- **Laufzeitfehler:** Meldet der Player einen Fehler, erscheint der Dialog *Player-Laufzeitfehler* mit *Fehlercode* und
  *Session-ID*. Für bekannte Codes, etwa ein Bild, das nicht lädt, steht dort auch die Ursache und was zu tun ist.
  Mehrere Fehler sammeln sich in einem Dialog.

## Wenn die Vorschau leer bleibt {#preview-problems}

- „Kein gültiger Player zugewiesen. Bitte gehen Sie zu "Eigenschaften".“: In den Eigenschaften ist kein Player gewählt,
  oder er ist nicht installiert.
- „Der Player "…" konnte nicht geladen werden.“: Der Player ist eingetragen, ließ sich aber nicht laden.
- „Der Player "…" gibt an, das Format "…" dieser Aufgabe nicht zu lesen.“: Der Inhalt stammt aus einem Editor, dessen
  Format der Player nach eigener Angabe nicht kennt. Darunter steht, welche installierten Player es lesen; gewechselt wird
  in den Eigenschaften.
- „Zum Abspielen braucht diese Aufgabe Pakete, die im Studio nicht installiert sind: …“, ebenso für Widgets und Dateien:
  Die Darstellung kann dann fehlerhaft sein. Pakete und Widgets installiert die Systemverwaltung (siehe
  [Module, Widgets und Pakete](admin-modules.html#packages)).

## Kodierung {#coding}

Im Reiter *Kodierung* arbeitet der Schemer. Er legt fest, wie die Antworten zu Codes und Punkten werden.

- Er sieht die Variablen des aktuellen Inhalts, auch ungespeicherte aus dem Editor.
- Geändert wird erst nach *Bearbeiten*, gesichert mit *Speichern*, wie beim Editor.
- Erscheint kein Schemer, sagen es die Meldungen „Kein gültiger Editor für das Kodierschema zugewiesen.“ und „Der Editor
  für das Kodierschema "…" konnte nicht geladen werden.“; „Konnte Kodierschema nicht laden“ heißt, das Kodierschema kam
  vom Server nicht an.

Was am Kodierschema auffällt, zeigt die Technische Validierung (siehe [Kodierschema](unit-check.html#coding)).
