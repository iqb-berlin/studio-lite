# Arbeitsbereiche der Gruppe

Unter *Arbeitsbereiche* in der Bereichsgruppenverwaltung werden die Arbeitsbereiche der Gruppe angelegt, umbenannt,
verschoben und gelöscht. Hier wird auch festgelegt, wer in einem Arbeitsbereich arbeitet, und welcher Arbeitsbereich
der Abgabebereich eines anderen ist.

## Aufbau {#layout}

Über der Tabelle steht, wie viele Aufgaben die Gruppe insgesamt enthält, darüber eine Leiste mit Symbolen. Die Tabelle
hat die Spalten:

- *ID*: die Nummer des Arbeitsbereichs; ein Klick darauf öffnet ihn.
- *Name*.
- *Anzahl der Aufgaben*.
- *Ausgeblendet*: die Reiter, die in seinen Einstellungen ausgeblendet sind, oder „–“.
- *Abgabebereich*: der Arbeitsbereich, in den seine Aufgaben abgegeben werden, oder „–“.
- ganz rechts ein Papierkorb zum Löschen.

![Arbeitsbereiche der Gruppe](group-workspaces.png "Drei Arbeitsbereiche; zwei geben ihre Aufgaben in den dritten ab.")

Die Symbole in der Leiste, von links:

| Symbol | Hinweis | |
|---|---|---|
| Plus | *Neuer Arbeitsbereich* | [Anlegen](#add) |
| Stift | *Arbeitsbereich umbenennen* | [Umbenennen](#rename) |
| Ordner mit Stern | *Abgabebereich auswählen* | [Abgabebereich](#drop-box) |
| Pfeil | *Arbeitsbereich verschieben* | [In eine andere Bereichsgruppe](#move) |
| Zahnrad | *Arbeitsbereichseinstellungen ändern* | [Einstellungen](#settings) |
| Pfeil nach unten | *Excel Bericht über Module in Arbeitsbereich(en)* | [Bericht](#report) |

Bis auf Plus und Bericht wirken die Symbole auf den gewählten Arbeitsbereich; ohne gewählte Zeile sind sie grau.

## Einen Arbeitsbereich anlegen {#add}

Das Plus fragt im Dialog *Neuer Arbeitsbereich* nach dem Namen, höchstens 50 Zeichen; ein Zähler darunter zeigt, wie
viele es sind. *Anlegen* legt ihn an.

Ein neuer Arbeitsbereich ist leer, und niemand hat dort eine Rolle, auch nicht, wer ihn angelegt hat. Die Rollen werden
danach vergeben ([unten](#roles)). In seinen Einstellungen ist der Reiter *Begleitmaterial* ausgeblendet.

In einer Bereichsgruppe, deren Name „backup“ enthält, gleich in welcher Schreibweise, lassen sich höchstens fünf
Arbeitsbereiche anlegen. Danach öffnet das Plus statt des Dialogs den Hinweis „Die maximale Anzahl von Arbeitsbereichen
ist erreicht.“ Hat eine solche Gruppe mehr als fünf Arbeitsbereiche, etwa weil sie erst später umbenannt wurde, steht
über der Tabelle statt der Zahl der Aufgaben die Warnung „In dieser Bereichsgruppe sind mehr als 5 Arbeitsbereiche mit
insgesamt … Aufgaben vorhanden. Bitte löschen Sie Arbeitsbereiche, bevor Sie neue anlegen.“

## Umbenennen {#rename}

Der Stift öffnet den Namen des gewählten Arbeitsbereichs zum Ändern, wieder mit höchstens 50 Zeichen. Danach steht
„Arbeitsbereich umbenannt“ unten auf der Seite. Die Aufgaben und Rollen bleiben, wie sie sind.

## Der Abgabebereich {#drop-box}

Ein Arbeitsbereich kann einen Abgabebereich haben: einen anderen Arbeitsbereich derselben Gruppe, in den fertige
Aufgaben abgegeben und aus dem sie zurückgegeben werden (siehe
[Verschieben, kopieren, abgeben, zurückgeben](move-copy-submit.html#submit)).

Der Ordner mit Stern öffnet „Abgabebereich für … auswählen“. Zur Wahl stehen *Kein Abgabebereich* und die übrigen
Arbeitsbereiche der Gruppe. Nach dem Speichern steht der Name in der Spalte *Abgabebereich*. Mehrere Arbeitsbereiche
können denselben Abgabebereich haben.

## In eine andere Bereichsgruppe verschieben {#move}

Der Pfeil verschiebt den gewählten Arbeitsbereich mit allen Aufgaben in eine andere Bereichsgruppe. Im Dialog
*Arbeitsbereich verschieben* wird die Gruppe unter *Bereichsgruppe auswählen* gewählt; erst dann wird *Verschieben*
aktiv. Zur Wahl stehen die Gruppen, die man selbst auch verwaltet; System-Administrator:innen sehen alle. Wer nur diese
eine Gruppe verwaltet, bekommt statt der Auswahl den Hinweis „Es gibt keine andere Bereichsgruppe, in die der
Arbeitsbereich verschoben werden kann.“, und *Schließen* schließt den Dialog.

Beim Verschieben ändert sich mehr als die Gruppe; steht eine Gruppe zur Wahl, warnt der Dialog davor:

- Alle Aufgaben verlieren ihren Status. Die Status gehören zu den Einstellungen einer Bereichsgruppe (siehe
  [Einstellungen der Bereichsgruppe](group-settings.html#states)).
- Abgabebereiche zwischen dem verschobenen und den verbleibenden Arbeitsbereichen werden entfernt. Aufgaben, die
  dorthin abgegeben wurden, lassen sich nicht mehr zurückgeben.

Rollen und Aufgaben gehen mit.

## Einstellungen {#settings}

Das Zahnrad öffnet die *Arbeitsbereichseinstellungen* des gewählten Arbeitsbereichs: voreingestellte Module,
Metadatenprofile und die Reiter der Aufgabe. Der Dialog ist derselbe wie im Arbeitsbereich, nur geht er hier auch ohne
eigene Rolle dort (siehe [Arbeitsbereichseinstellungen](workspace-settings.html)).

## Löschen {#delete}

Der Papierkorb am Ende einer Zeile löscht diesen Arbeitsbereich; gewählt sein muss er dafür nicht. Die Frage nennt,
wie viele Aufgaben er enthält. Mit ihm werden alle seine Aufgaben, Aufgabenfolgen und Rollen gelöscht. Einen Papierkorb
zum Zurückholen gibt es nicht.

## Wer im Arbeitsbereich arbeitet {#roles}

Wird ein Arbeitsbereich gewählt, stehen rechts unter „Zugriffsrechte für“ mit seinem Namen alle Konten des Studios, je
mit Name und Notiz, und davor drei Knöpfe für die Rollen *Kommentierer:in*, *Entwickler:in* und *Admin*. Wer eine Rolle
hat, steht oben. Die Knöpfe wirken wie unter *Nutzer:innen*, nur von der anderen Seite: Dort stehen die Arbeitsbereiche
einer Person, hier die Personen eines Arbeitsbereichs (siehe
[Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html#roles)). Auch hier wird erst mit dem runden Knopf
gespeichert, und eine andere Zeile verwirft, was nicht gespeichert ist.

## Bericht über die Module {#report}

Der Pfeil nach unten lädt eine Excel-Datei über alle Arbeitsbereiche der Gruppe herunter, gleich welche Zeile gewählt
ist. Sie heißt mit dem Datum davor „Arbeitsbereiche.xlsx“. Je Arbeitsbereich stehen darin Name und Nummer der Gruppe und
des Arbeitsbereichs, die letzte Änderung und die Zahl der Aufgaben, dazu je Editor, Player und Schemer, den eine
Aufgabe nutzt, eine Spalte mit der Zahl der Aufgaben, die ihn nutzen.
