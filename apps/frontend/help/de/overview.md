# Das Studio im Überblick

Im Studio entstehen die Aufgaben für Testungen: Sie werden gestaltet, kodiert, kommentiert, begutachtet und am Ende für
das Testcenter exportiert. Dieses Kapitel erklärt, wie das Studio aufgebaut ist, welche Programme darin mitarbeiten und
wie die Kopfzeile und die Dialoge bedient werden. Die Wörter des Studios erklärt [Begriffe](glossary.html); was durch
mehrere Kapitel führt, steht Schritt für Schritt in [Abläufe](workflows.html).

## Bereichsgruppen, Arbeitsbereiche, Aufgaben {#structure}

Die Arbeit ist in drei Ebenen geordnet:

- Eine **Bereichsgruppe** fasst die Arbeitsbereiche eines Vorhabens oder Teams zusammen, etwa eines Fachs. Die
  Systemverwaltung legt Bereichsgruppen an und bestimmt ihre Admins (siehe
  [Bereichsgruppen und Übersichten](admin-groups.html)).
- Ein **Arbeitsbereich** enthält die Aufgaben. Wer in einem Arbeitsbereich arbeitet und mit welchen Rechten, legen die
  Admins der Bereichsgruppe fest (siehe [Rollen und Rechte](roles.html) und
  [Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html)).
- Eine **Aufgabe** (Unit) ist das, was später im Test gezeigt wird: Inhalt, Kodierung, Metadaten, Kommentare und
  Begleitmaterial gehören zu ihr.

Innerhalb eines Arbeitsbereichs gibt es drei weitere Ordnungen:

- **Aufgabengruppen** gliedern die Liste der Aufgaben. Eine Aufgabe gehört zu höchstens einer Gruppe.
- Eine **Aufgabenfolge** (Review) stellt Aufgaben in einer Reihenfolge zusammen, damit andere sie durchsehen und
  kommentieren. Personen mit Konto öffnen sie von der Startseite aus, andere über einen Link und ein Kennwort (siehe
  [Aufgabenfolgen anlegen und teilen](reviews.html)).
- Der **Abgabebereich** ist ein anderer Arbeitsbereich, in den fertige Aufgaben abgegeben werden. Abgegebene Aufgaben
  verlassen den Arbeitsbereich und können von dort zurückgegeben werden. Welcher Arbeitsbereich das ist, legen die Admins
  der Bereichsgruppe fest.

## Verona-Module {#modules}

Was eine Aufgabe zeigt und wie sie sich verhält, steuert nicht das Studio selbst, sondern Verona-Module. Das sind
eigene Programme, die nach den Verona-Spezifikationen gebaut sind und im Studio angezeigt werden:

- Mit dem **Editor** wird der Inhalt der Aufgabe gestaltet, im Reiter *Editor*.
- Der **Player** spielt die Aufgabe so ab, wie Testpersonen sie sehen: im Reiter *Vorschau*, in Aufgabenfolgen und
  später im Testcenter.
- Mit dem **Schemer** wird das Kodierschema bearbeitet, im Reiter *Kodierung*.
- **Widgets** sind Hilfsmittel, die ein Player während einer Aufgabe aufruft.

Jedes Modul bringt seine eigene Oberfläche mit. Wie diese bedient wird, beschreibt die Hilfe des Moduls; im
Hilfefenster wird sie mit *Modul* gewählt (siehe [Hilfe zu den Modulen](index.html#module-help)).

Die Module installiert die Systemverwaltung (siehe [Module, Widgets und Pakete](admin-modules.html)). Von einem Modul
können mehrere Versionen installiert sein. Eine Version mit einem Zusatz hinter der Nummer, etwa `2.5.0-beta`, ist eine
Vorabversion; die übrigen gelten als stabil. Welche Module eine Aufgabe nutzt, steht in ihren Eigenschaften.

## Testcenter und Kodierbox {#testcenter}

Zwei weitere Programme des IQB arbeiten mit dem Studio zusammen, ohne Teil davon zu sein:

- Im **Testcenter** werden die Tests durchgeführt. Dafür werden die Aufgaben aus dem Studio exportiert, auf Wunsch
  mit den Playern und den Angaben, die das Testcenter für Testhefte und Logins braucht. Manche Prüfungen im Studio nennen
  eine Version des Testcenters, etwa „ab Version 19“: Ältere Fassungen nehmen manches noch an, was neuere ablehnen.
- In der **Kodierbox** werden die Antworten kodiert, die das Testcenter erhoben hat, nach dem Kodierschema, das im
  Studio im Reiter *Kodierung* entsteht. Das Studio selbst nennt die Kodierbox nirgends.

## Die Kopfzeile {#header}

Die Kopfzeile steht über jeder Seite des Studios. Ihre Knöpfe sind Symbole; den Namen zeigt der Hinweis, der beim
Zeigen mit der Maus erscheint.

![Kopfzeile](header.png "Die Kopfzeile, angemeldet mit einem Konto der Systemverwaltung.")

- Das **Logo** führt zur Startseite.
- Daneben stehen der Name des Studios, den die Systemverwaltung festlegt, und der Titel der Seite.
- Das **Fragezeichen** (*Hilfe*) öffnet und schließt diese Hilfe, auch schon vor der Anmeldung. Sie öffnet bei dem
  Kapitel, das zur gezeigten Seite passt. In der Hilfe, die in einem eigenen Tab geöffnet wurde, fehlt es: Dort ist
  die Hilfe selbst die Seite.
- Das **i** (*Impressum/Datenschutz*) zeigt Impressum und Datenschutzerklärung. Ein zweiter Klick führt zurück zur
  Startseite.
- Das **Werkzeug** (*Systemverwaltung*) erscheint nur für Konten mit Rechten der Systemverwaltung (siehe
  [Systemverwaltung: Konten und Sitzungen](admin-users.html)).
- Mit dem **Sprachsymbol** (*Sprache wählen*) wird die Sprache der Oberfläche gewechselt (siehe
  [Anmelden, Sitzung und Konto](account.html#language)).
- Das **Kontosymbol** (*Profilverwaltung*) öffnet das Menü des eigenen Kontos.

Ist offen, was ein Knopf öffnet, ist sein Symbol unterstrichen. Vor der Anmeldung, in einer Aufgabenfolge und nach
einer Anmeldung über den Link einer Aufgabenfolge zeigt die Kopfzeile neben dem Logo nur Hilfe und Sprache.

Unter der Kopfzeile verläuft ein schmaler Balken. Er zeigt, wie lange die Sitzung noch läuft (siehe
[Anmelden, Sitzung und Konto](account.html#session)). Darunter erscheint bei Bedarf ein Band mit einem Hinweis zu einer
Aufgabe, etwa wenn sie nur zum Lesen geöffnet ist (siehe [Bearbeitungssperre](unit-lock.html#read-only)).

## Dialoge und Warten {#dialogs}

Viele Funktionen öffnen einen Dialog über der Seite. Ein Dialog wird mit seinen Knöpfen beantwortet. Mit Esc oder einem
Klick neben den Dialog wird er geschlossen, als wäre *Abbrechen* gewählt: Es geschieht nichts. Fragt ein Dialog nur nach
einem Namen, etwa für einen neuen Arbeitsbereich oder eine neue Aufgabenfolge, wirkt Enter im Feld wie der Knopf
darunter, sobald dieser aktiv ist.

Ausnahmen:

- *Aufgabenfolgen verwalten* und *Aufgabengruppen verwalten* fragen vor dem Schließen, wenn darin noch etwas
  ungespeichert ist.
- Die Frage nach 30 Minuten ohne Eingabe schließen weder Esc noch ein Klick daneben (siehe
  [Bearbeitungssperre](unit-lock.html#inactive)).

Solange das Studio auf den Server wartet, dreht sich in der Mitte der Seite ein Kreis. Beim Hochladen von Dateien steht
darunter der Fortschritt, in Prozent oder als übertragene Menge.
