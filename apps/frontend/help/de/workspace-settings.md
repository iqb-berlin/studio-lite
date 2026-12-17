# Arbeitsbereichseinstellungen

Die Einstellungen eines Arbeitsbereichs gelten für alle Aufgaben darin und für alle, die darin arbeiten: welche Module
neue Aufgaben bekommen, welche Metadatenprofile gelten und welche Reiter zu sehen sind.

## Wer sie ändert {#who}

Geändert werden die Einstellungen von den Admins der Bereichsgruppe, auf zwei Wegen:

- im Arbeitsbereich unter *Weitere Funktionen* mit *Einstellungen*. Der Eintrag ist nur da, wo man zugleich Admin der
  Bereichsgruppe ist und im Arbeitsbereich die Rolle Admin hat (siehe [Rollen und Rechte](roles.html)).
- in der Bereichsgruppenverwaltung mit *Arbeitsbereichseinstellungen ändern* für den gewählten Arbeitsbereich. Das
  geht auch ohne Rolle im Arbeitsbereich (siehe [Arbeitsbereiche der Gruppe](group-workspaces.html#settings)).

Beide Wege öffnen denselben Dialog *Arbeitsbereichseinstellungen*. Links stehen die *Verona Module*, rechts die
*Metadaten* und die *Arbeitsfläche*.

![Arbeitsbereichseinstellungen](workspace-settings.png "Der Dialog mit voreingestellten Modulen, einem Aufgaben-Profil und ausgeblendetem Begleitmaterial.")

*Speichern* übernimmt die Einstellungen, *Abbrechen* lässt alles, wie es war. Im Arbeitsbereich steht nach dem Speichern
„Einstellungen gespeichert“; solange gespeichert wird, ist *Einstellungen* im Menü grau.

## Voreingestellte Module {#modules}

*Voreingestellter Editor*, *Voreingestellter Player* und *Voreingestellter Schemer* legen fest, mit welchen Modulen eine
neue, leere Aufgabe angelegt wird. Aufgaben, die es schon gibt, die importiert oder kopiert werden, behalten ihre
Module; sie werden in den Eigenschaften der Aufgabe gewechselt (siehe [Eigenschaften und
Aktionen](unit-properties.html)).

Die Auswahl zeigt zuerst die neueste Version jedes Moduls, *Alle Versionen anzeigen* auch die älteren. Ein schon
gespeichertes Modul bleibt wählbar, auch wenn es nicht mehr zu den neuesten gehört. In den Eigenschaften einer Aufgabe
ist das voreingestellte Modul mit *(Standard)* markiert.

## Nur stabile Module {#stable}

Mit dem Häkchen „Nur Module zur Auswahl anzeigen, die als "stabil" markiert sind (keine Beta-Versionen).“ bieten die
Auswahlfelder keine Vorabversionen an: hier im Dialog und in den Eigenschaften der Aufgaben. In einem neuen
Arbeitsbereich ist es gesetzt.

## Metadatenprofile {#profiles}

*Aufgaben Profil* und *Item Profil* legen fest, nach welchen Profilen die Metadaten der Aufgaben und ihrer Items erfasst
werden (siehe [Metadaten und Items](metadata.html)).

- Zur Wahl stehen die Profile der Bereichsgruppe. Welche das sind, legen die Admins der Bereichsgruppe in deren
  Einstellungen fest (siehe [Einstellungen der Bereichsgruppe](group-settings.html#profiles)). Hat die Gruppe keine,
  steht „Bereichsgruppe enthält keine Aufgaben Profile!“ bzw. „Bereichsgruppe enthält keine Item Profile!“.
- Der leere Eintrag heißt: kein Profil.
- In Klammern hinter einem Profil stehen die Sprachen, in denen es vollständig vorliegt.
- Ein gespeichertes Profil, das die Bereichsgruppe nicht mehr anbietet, ist mit „(nicht in der Bereichsgruppe)“
  markiert.

Wird ein anderes Profil gespeichert, wird die offene Aufgabe zuerst verlassen, und der Arbeitsbereich wird neu geladen.
Ist an der Aufgabe etwas ungespeichert, wird wie beim Verlassen gefragt; wird das abgebrochen, bleiben die Einstellungen
ungespeichert.

## Reiter ein- und ausblenden {#tabs}

Unter *Arbeitsfläche* steht je Reiter der Aufgabe ein Häkchen: *Metadaten*, *Editor*, *Vorschau*, *Kodierung*,
*Kommentare* und *Begleitmaterial*. Ein gesetztes Häkchen heißt, der Reiter ist zu sehen. Die *Eigenschaften* lassen
sich nicht ausblenden.

- In einem neuen Arbeitsbereich ist nur *Begleitmaterial* ausgeblendet.
- Ein ausgeblendeter Reiter fehlt für alle. Wer ihn über seine Adresse aufruft, landet in den *Eigenschaften*.
- Ist *Kodierung* ausgeblendet, fehlen im Kodierbericht die Aufgaben ohne Kodierung (siehe [Berichte](reports.html)).
