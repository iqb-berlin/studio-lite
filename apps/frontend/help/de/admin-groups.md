# Bereichsgruppen und Übersichten

In der Systemverwaltung werden unter *Bereichsgruppen* die Gruppen angelegt, umbenannt und gelöscht, und es wird
festgelegt, wer sie verwaltet. Die Reiter *Arbeitsbereiche*, *Aufgaben* und *Items* zeigen, was es im ganzen Studio
gibt; geändert wird dort nichts.

## Bereichsgruppen {#groups}

Unter *Bereichsgruppen* stehen alle Gruppen des Studios mit *ID*, *Name* und einem Papierkorb, darüber ihre Zahl. Über
der Tabelle stehen drei Symbole:

- Das Plus (*Neue Bereichsgruppe*) fragt in *Neue Gruppe für Arbeitsbereiche* nach dem Namen, mit mindestens drei und
  höchstens 50 Zeichen. Eine neue Gruppe hat noch keine Admins, keine Arbeitsbereiche und keine Metadatenprofile.
- Der Stift (*Name ändern*) benennt die gewählte Gruppe um. Ihre Arbeitsbereiche und Einstellungen bleiben.
- Das Zahnrad (*Einstellungen*) öffnet für die gewählte Gruppe *Metadaten Profile zuweisen*: dieselbe Auswahl der
  Metadatenprofile wie in den Einstellungen der Gruppe (siehe
  [Einstellungen der Bereichsgruppe](group-settings.html#profiles)). Alle anderen Einstellungen der Gruppe ändern ihre
  Admins in der Bereichsgruppenverwaltung.

Enthält der Name einer Gruppe „backup“, lassen sich dort höchstens fünf Arbeitsbereiche anlegen (siehe
[Arbeitsbereiche der Gruppe](group-workspaces.html#add)).

## Wer eine Gruppe verwaltet {#admins}

Wird eine Gruppe gewählt, stehen rechts unter „Zugriffsrechte für“ mit ihrem Namen alle Konten des Studios, je mit
Notiz und einem Häkchen. Die angehakten sind die Admins der Gruppe; sie stehen oben. Gespeichert wird mit dem runden
Knopf, und eine andere Zeile verwirft, was nicht gespeichert ist.

![Admins einer Bereichsgruppe](admin-groups.png "Eine Bereichsgruppe ist gewählt; rechts sind ihre Admins angehakt.")

Admins einer Gruppe brauchen keine Rechte der Systemverwaltung. Was sie in ihrer Gruppe tun, beschreibt
[Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html). Dasselbe Recht lässt sich auch vom Konto her vergeben,
unter *Nutzer:innen* (siehe [Systemverwaltung: Konten und Sitzungen](admin-users.html#group-admins)).

## Eine Gruppe löschen {#delete}

Der Papierkorb am Ende einer Zeile löscht die Gruppe nach einer Frage. Mit ihr werden alle ihre Arbeitsbereiche
gelöscht, mit deren Aufgaben, Aufgabenfolgen und Rollen; die Frage nennt, wie viele Arbeitsbereiche und Aufgaben das
sind. Zurückholen lässt sich nichts davon. Wer Arbeitsbereiche behalten will, verschiebt sie vorher in eine andere
Gruppe (siehe [Arbeitsbereiche der Gruppe](group-workspaces.html#move)).

## Alle Arbeitsbereiche {#workspaces}

Unter *Arbeitsbereiche* steht, wie viele Arbeitsbereiche das Studio hat. Geändert werden Arbeitsbereiche in der
Bereichsgruppenverwaltung ihrer Gruppe.

Das Symbol oben lädt den Excel-Bericht über die Module herunter, hier über alle Arbeitsbereiche aller Gruppen. Die
Datei heißt mit dem Datum davor „Bericht Arbeitsbereiche.xlsx“; ihr Inhalt ist derselbe wie in der
Bereichsgruppenverwaltung (siehe [Arbeitsbereiche der Gruppe](group-workspaces.html#report)).

Die Tabelle darunter zeigt alle Arbeitsbereiche und welche Versionen von Editor, Player und Schemer ihre Aufgaben
nutzen. Je Arbeitsbereich steht eine Zeile mit *ID*, *Name*, *ID (Bereichsgruppe)* und den Seiten, die seine
Einstellungen ausblenden, zuerst nach der Bereichsgruppe, dann nach dem Namen geordnet; die ID führt zur Übersicht des
Arbeitsbereichs. Ein Arbeitsbereich ohne Aufgaben hat eine Zeile ohne Zahlen. *Suche nach Arbeitsbereichen* zeigt nur
die Arbeitsbereiche, deren Name, *ID* oder *ID (Bereichsgruppe)* den Suchtext enthält; die Zeile über der Tabelle zählt
weiter alle Aufgaben. Ein Klick auf einen Spaltenkopf sortiert die Arbeitsbereiche, nach einer Version nach der Zahl
ihrer Aufgaben. Sind es mehr Versionen, als die Breite fasst, wird die Tabelle seitlich verschoben. Unter der Tabelle
wird geblättert, je Seite 10, 25 oder 100 Arbeitsbereiche.

*Editor*, *Player* und *Kodierung* wählen die Art des Moduls, *Kodierung* nur, wenn eine Aufgabe einen Schemer nennt. Je
Version steht eine Spalte, von der ältesten zur neuesten, *keiner* zuletzt. Unter jeder Version steht, ob sie die
*neueste* installierte ist, *älter* oder *nicht installiert* (siehe [Welche Version eine Aufgabe
bekommt](admin-modules.html#versions)). Die Zahlen der neuesten Version sind blaugrün hinterlegt. Fehlt der Player oder
ist er nicht installiert, sind sie rot, bei Editor und Schemer gelb. Aufgaben ohne Schemer werden nicht hervorgehoben,
weil viele Aufgaben keine Kodierung brauchen. Ein Klick auf eine Zahl listet ihre Aufgaben auf, wie auf der Übersicht
eines Arbeitsbereichs, jede als Link zu ihren Eigenschaften. Können die installierten Module nicht geladen werden,
stehen die Arbeitsbereiche ohne die Spalten der Versionen in der Tabelle; können die Arbeitsbereiche selbst nicht
geladen werden, steht dort nur eine Meldung.

## Alle Aufgaben {#units}

Unter *Aufgaben* stehen alle Aufgaben des Studios: Nummer (ein Link auf die Aufgabe), *Kurzname*, *Name*, Nummer des
Arbeitsbereichs, je für Definition, Eigenschaften und Kodierschema das Änderungsdatum und wer zuletzt geändert hat, und
die Größe. Anders als in der Bereichsgruppenverwaltung gibt es hier kein Schloss und keinen Papierkorb (siehe
[Aufgaben und Items der Gruppe](group-units.html)).

Das Symbol über der Tabelle (*Aufgaben als CSV-Datei herunterladen*) lädt die Liste als CSV-Datei herunter, mit dem
Datum vor dem Namen „Units.csv“. Sie enthält immer alle Aufgaben, auch wenn die Tabelle gefiltert ist, und hat englische
Spaltenköpfe.

## Alle Items {#items}

Unter *Items* stehen alle Items des Studios mit *ID*, *UUID*, *ID (Aufgabe)*, *ID (Variable)*,
*ID (Variable schreibgeschützt)*, *Notiz/Beschreibung*, *Geändert am* und *Erstellt am*. Löschen lässt sich ein Item
in der Bereichsgruppenverwaltung (siehe [Aufgaben und Items der Gruppe](group-units.html#items)).
