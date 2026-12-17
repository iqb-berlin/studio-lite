# Metadaten und Items

Im Reiter *Metadaten* wird beschrieben, was eine Aufgabe ist und was sie misst: links die Metadaten der Aufgabe als
Ganzes, rechts ihre Items. Welche Felder es gibt, legen die Metadatenprofile fest, die dem Arbeitsbereich zugewiesen
sind.

## Aufbau {#layout}

- **Links** steht die Karte *Metadaten (Aufgabe)* mit dem Formular des Profils für Aufgaben.
- **Rechts** steht die Karte *Metadaten (Items)* mit der Liste der Items und dem Formular des Profils für Items.

Lesen kann die Metadaten jede Rolle. Geändert werden sie erst nach *Bearbeiten* (siehe
[Bearbeitungssperre](unit-lock.html)) und gespeichert mit *Speichern* in der Leiste, zusammen mit den anderen Reitern
(siehe [Speichern, Verwerfen, Verlassen](save.html)). Bis Profil und Variablen der Aufgabe geladen sind, dreht sich in
den Karten ein Kreis.

## Profile {#profiles}

Ein Metadatenprofil ist eine Liste von Feldern, etwa Leitidee, Anforderungsbereich oder Bearbeitungszeit, oft mit einem
Vokabular, aus dem die Werte gewählt werden. Welches Profil für Aufgaben und welches für Items gilt, steht in den
[Einstellungen des Arbeitsbereichs](workspace-settings.html#profiles); ohne Profil steht dort „Kein Profil zugewiesen.“

Hat die Aufgabe Werte aus einem Profil, das dem Arbeitsbereich nicht (mehr) zugewiesen ist, etwa nach einem Wechsel des
Profils oder aus einem anderen Arbeitsbereich, steht über dem Formular *Nicht genutzte Profile* mit ihrer Zahl. Ein Klick
klappt die Liste auf. Diese Werte bleiben gespeichert, werden aber nicht angezeigt und nicht bearbeitet. Die Technische
Validierung nennt die Profile ebenfalls (siehe [Technische Validierung](unit-check.html#info)).

## Metadaten der Aufgabe {#unit}

Das Formular zeigt die Felder des Profils. Begriffe aus einem Vokabular erscheinen in der Sprache der Oberfläche, wenn das
Profil sie in dieser Sprache liefert. Kann ein Vokabular nicht geladen werden, steht beim Feld „Vokabular konnte nicht
geladen werden!“. Pflichtfelder sind markiert; ein Wert, der nicht passt, wird als ungültig gemeldet.

## Items anlegen {#add-item}

Ein Item ist der Teil einer Aufgabe, der für sich ausgewertet wird, meist eine Antwort auf eine Frage. Es verbindet eine
Variable der Aufgabe mit eigenen Metadaten.

- *Item hinzufügen* unter der Liste legt ein Item an.
- Gibt es schon Items, fragt der Dialog *Item erstellen*, ob das neue Item die Profilwerte eines vorhandenen übernehmen
  soll (*Inhalt für Item übernehmen*). ID, Variable und Notiz werden nicht übernommen. *Item ohne Profil-Metadaten*
  beginnt leer.

## Ein Item bearbeiten {#item}

Jedes Item ist eine Zeile, die sich aufklappen lässt. Ihr Kopf zeigt die *Item ID* oder *ohne ID*, dahinter die
verbundene Variable mit einem Kettensymbol, oder eine durchbrochene Kette, wenn keine Variable verbunden ist.

- **Item ID:** der Name des Items. Er ist in der Aufgabe eindeutig; „Item ID mehrfach zugewiesen“ meldet eine Doppelung.
- **Variable auswählen:** die Variable, deren Antwort das Item auswertet. Zur Wahl stehen nur Variablen, die noch kein
  anderes Item hat; sie kommen aus dem Inhalt im Editor und aus der Kodierung.
- **Notiz:** freier Text zum Item.
- Darunter folgen die Felder des Profils für Items.

Hat ein Item einen Fehler, wird sein Kopf rot. Gibt es die verbundene Variable nicht mehr, etwa weil das Element im Editor
gelöscht wurde, entfällt die Verbindung beim Speichern.

Der Papierkorb neben einem Item löscht es nach der Frage „Soll Item … gelöscht werden?“. Gelöscht ist es nach
*Speichern*.

## Items sortieren und lesen {#view}

- Die Auswahl über der Liste sortiert die Items *Nach Item ID* oder *Nach Variablen ID*.
- Das Auge (*Items nur lesbar anzeigen*) zeigt alle Items als Tabelle mit Variable, Notiz und Profilwerten; der Stift
  (*Items bearbeitbar anzeigen*) schaltet zurück. Ohne *Bearbeiten* gibt es nur die Tabelle.

Die Metadaten vieler Aufgaben auf einmal zeigt der Bericht *Metadaten* unter *Weitere Funktionen* › *Berichte*.

## Wenn die Metadaten nicht laden {#not-loaded}

„Die Metadaten der Aufgabe konnten nicht geladen werden.“ heißt: Die Antwort des Servers kam nicht an. Meist hilft es,
die Aufgabe noch einmal zu öffnen oder die Seite neu zu laden.
