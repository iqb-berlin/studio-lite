# Einstellungen der Bereichsgruppe

Unter *Einstellungen* in der Bereichsgruppenverwaltung wird festgelegt, was für alle Arbeitsbereiche der Gruppe gilt:
welche Metadatenprofile sie anbieten, welche Status eine Aufgabe haben kann, nach welchen Kategorien Begleitmaterial
geordnet wird und welche Version eines Pakets die Aufgaben bekommen.

## Speichern {#save}

Die Einstellungen stehen auf Karten nebeneinander: *Metadaten Profile zuweisen*, *Status Konfigurationen*,
*Kategorien für Begleitmaterial* und, wenn es dafür etwas zu wählen gibt, *Pakete*. Alle Karten werden zusammen mit dem
runden Knopf unten rechts gespeichert. Er wird aktiv, sobald sich etwas geändert hat, und ist gesperrt, solange
gespeichert wird. Danach steht „Einstellungen geändert“ unten auf der Seite.

Wer die Seite verlässt oder den Reiter wechselt, bevor gespeichert ist, verliert die Änderungen; gefragt wird nicht.
Konnten die Einstellungen nicht geladen werden, steht statt der Karten „Die Einstellungen der Bereichsgruppe konnten
nicht geladen werden.“

## Metadatenprofile {#profiles}

*Metadaten Profile zuweisen* listet die Profile, die die Profilregistrierung des Studios nennt, je mit einem Häkchen
und den Sprachen, in denen das Profil vollständig vorliegt. Die Registrierung trägt die Systemverwaltung ein (siehe
[Einstellungen der Systemverwaltung](admin-settings.html#profiles-registry)); solange sie lädt, dreht sich ein Kreis.

Die angehakten Profile bietet die Gruppe ihren Arbeitsbereichen an. Welches davon ein Arbeitsbereich für Aufgaben und
für Items nutzt, steht in dessen Einstellungen (siehe [Arbeitsbereichseinstellungen](workspace-settings.html#profiles)).
Ein Profil, das abgewählt wird, während ein Arbeitsbereich es nutzt, bleibt dort eingestellt und ist dann mit „(nicht in
der Bereichsgruppe)“ markiert.

## Status {#states}

Ein Status ist eine Markierung mit Farbe und Namen, die eine Aufgabe in ihren Eigenschaften bekommen kann, etwa
„In Arbeit“ oder „Fertig“ (siehe [Eigenschaften und Aktionen](unit-properties.html#settings)). In der Aufgabenliste
steht die Farbe vor der Aufgabe.

![Status der Bereichsgruppe](group-settings.png "Die Karte Status Konfigurationen mit drei Status.")

- *Status hinzufügen* legt eine neue Zeile an, gelb und ohne Namen.
- Die Farbe wird mit dem Feld links gewählt, der Name im Textfeld daneben. Eine Änderung gilt nach dem Speichern für
  alle Aufgaben mit diesem Status.
- Der Papierkorb fragt in *Status löschen* nach. Aufgaben mit diesem Status brauchen danach einen neuen. Auch das
  Löschen wird erst mit dem Speichern übernommen.

Die Status gehören zur Bereichsgruppe. Wird ein Arbeitsbereich oder eine Aufgabe in eine andere Gruppe verschoben,
verlieren die Aufgaben ihren Status (siehe [Arbeitsbereiche der Gruppe](group-workspaces.html#move) und
[Verschieben, kopieren, abgeben, zurückgeben](move-copy-submit.html#other-group)).

## Kategorien für Begleitmaterial {#rich-note-tags}

Begleitmaterial wird nach Kategorien geordnet (siehe [Begleitmaterial](rich-notes.html#categories)). Die Kategorien
stammen aus Vokabularen, die im Netz unter einer Adresse stehen.

Auf dieser Karte kann die Gruppe eigene Vokabulare angeben: *Vokabular-URL hinzufügen* fügt ein Feld an, der Papierkorb
daneben entfernt es. Die Adresse muss mit `http://` oder `https://` beginnen. Leere Felder werden nicht gespeichert.

Steht hier keine Adresse, gelten die allgemeinen Kategorien des Studios, die die Systemverwaltung festlegt (siehe
[Einstellungen der Systemverwaltung](admin-settings.html#rich-note-tags)).

## Pakete {#packages}

Manche Aufgaben brauchen ein Paket, etwa GeoGebra. Von einem Paket können in der Systemverwaltung mehrere Versionen
installiert sein (siehe [Module, Widgets und Pakete](admin-modules.html#packages)). Nur dann erscheint die Karte
*Pakete*, mit einem Auswahlfeld je Paketname:

- *Immer den Standard nutzen*: Die Gruppe bekommt die Version, die die Systemverwaltung als Standard markiert. In
  Klammern steht, welche das zurzeit ist. Wird dort eine andere markiert, wechselt die Gruppe mit.
- eine Version unter *Feste Version*: Die Gruppe behält diese, auch wenn die Systemverwaltung einen anderen Standard
  markiert.
