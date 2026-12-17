# Abläufe

Manche Arbeit führt durch mehrere Kapitel und manchmal durch mehrere Hände. Hier stehen solche Abläufe Schritt für
Schritt; was ein Schritt im Einzelnen verlangt, sagt das verlinkte Kapitel. Die Begriffe erklärt
[Begriffe](glossary.html).

## Von der neuen Aufgabe bis zum Testcenter {#unit-to-testcenter}

1. Im Arbeitsbereich wird mit dem Plus unter der Liste eine neue Aufgabe angelegt. Sie bekommt die voreingestellten
   Module und ist gleich in Bearbeitung (siehe [Eine neue Aufgabe](add-delete.html#new)).
2. Im Reiter *Editor* wird der Inhalt gestaltet und mit *Speichern* gesichert (siehe [Editor](modules.html#editor) und
   [Speichern](save.html#save)).
3. Im Reiter *Kodierung* entsteht das Kodierschema. In der *Vorschau* wird die Aufgabe durchgespielt; *Kodierung prüfen*
   zeigt, wie die eigenen Antworten kodiert würden (siehe [Kodierung](modules.html#coding) und
   [Vorschau](modules.html#preview)).
4. Metadaten und Items werden im Reiter *Metadaten* eingetragen, soweit der Arbeitsbereich ein Profil vorsieht (siehe
   [Metadaten und Items](metadata.html)).
5. Die Technische Validierung in den *Eigenschaften* zeigt, was noch fehlt. Fehler werden behoben, Warnungen geprüft
   (siehe [Technische Validierung](unit-check.html)). Der Status der Aufgabe kann den Stand für alle sichtbar machen
   (siehe [Eigenschaften und Aktionen](unit-properties.html#settings)).
6. Zur Begutachtung kommt die Aufgabe in eine Aufgabenfolge (siehe [unten](#review)), fertige Aufgaben in den
   Abgabebereich (siehe [unten](#hand-over)).
7. Für das Testcenter werden die Aufgaben exportiert, auf Wunsch mit Playern, Logins und Testheft (siehe
   [Export für das Testcenter](export.html)).

## Aufgaben begutachten lassen {#review}

1. Admins des Arbeitsbereichs öffnen unter *Weitere Funktionen* mit *Aufgabenfolgen* den Dialog *Aufgabenfolgen
   verwalten* und legen eine Aufgabenfolge an (siehe [Anlegen](reviews.html#add)).
2. Die Aufgaben werden angehakt; neu angehakte kommen ans Ende der Aufgabenfolge (siehe
   [Die Aufgaben](reviews.html#units)).
3. Name und Kennwort werden eingetragen, dazu, was die Durchsehenden sehen und ob sie kommentieren können; dann wird
   gespeichert (siehe [Name, Kennwort und was zu sehen ist](reviews.html#settings)).
4. Wer im Arbeitsbereich eine Rolle hat, findet die Aufgabenfolge auf der Startseite. Allen anderen wird der Link
   geschickt, das Kennwort getrennt davon (siehe [Teilen](reviews.html#share)).
5. Die Durchsehenden blättern durch die Aufgaben und kommentieren (siehe [Eine Aufgabenfolge durchsehen](review.html)).
6. Ihre Kommentare stehen bei den Aufgaben im Reiter *Kommentare* (siehe
   [Kommentare aus einer Aufgabenfolge](comments.html#review)).

## Aufgaben an ein anderes Team geben {#hand-over}

1. Die Admins der Bereichsgruppe legen für den Arbeitsbereich einen Abgabebereich fest (siehe
   [Der Abgabebereich](group-workspaces.html#drop-box)).
2. Im Arbeitsbereich werden die Aufgaben mit *Abgeben* in den Abgabebereich geschoben. Dafür reicht jede Rolle (siehe
   [Abgeben](move-copy-submit.html#submit)).
3. Im Abgabebereich arbeitet das andere Team an den Aufgaben, mit seinen Rollen dort.
4. Mit *Zurückgeben* geht jede Aufgabe in den Arbeitsbereich zurück, aus dem sie kam (siehe
   [Zurückgeben](move-copy-submit.html#return)).

Kopiert werden Aufgaben in Arbeitsbereiche, in denen man Admin ist; verschoben, wenn man es in beiden ist (siehe
[Verschieben, kopieren, abgeben, zurückgeben](move-copy-submit.html)).

## Einen Arbeitsbereich einrichten {#new-workspace}

1. Die Admins der Bereichsgruppe legen den Arbeitsbereich in der Bereichsgruppenverwaltung an. Er ist leer, und
   niemand hat dort eine Rolle (siehe [Einen Arbeitsbereich anlegen](group-workspaces.html#add)).
2. Sie vergeben die Rollen, je Person oder je Arbeitsbereich (siehe [Rollen vergeben](group-admin.html#roles) und
   [Wer im Arbeitsbereich arbeitet](group-workspaces.html#roles)).
3. In den Arbeitsbereichseinstellungen legen sie die Module für neue Aufgaben fest, die Metadatenprofile und die
   Reiter, die zu sehen sind (siehe [Arbeitsbereichseinstellungen](workspace-settings.html)).
4. Bei Bedarf bestimmen sie einen Abgabebereich (siehe [Der Abgabebereich](group-workspaces.html#drop-box)).

## Ein neues Studio einrichten {#new-studio}

1. Die erste Anmeldung legt das erste Konto an, mit Rechten der Systemverwaltung (siehe
   [Das erste Konto](admin-users.html#first-account)).
2. Die Systemverwaltung lädt die Module hoch, bei Bedarf Widgets und Pakete (siehe
   [Module, Widgets und Pakete](admin-modules.html)).
3. In den Einstellungen trägt sie die Texte der Startseite ein, bei Bedarf eine E-Mail-Vorlage, die
   Profilregistrierung und das Missings-Profil (siehe [Einstellungen der Systemverwaltung](admin-settings.html)).
4. Sie legt die Konten an (siehe [Ein Konto anlegen](admin-users.html#add)) und die Bereichsgruppen mit ihren Admins
   (siehe [Bereichsgruppen](admin-groups.html#groups) und [Wer eine Gruppe verwaltet](admin-groups.html#admins)).
5. Die Admins der Bereichsgruppen wählen die Metadatenprofile und die Status ihrer Gruppe (siehe
   [Einstellungen der Bereichsgruppe](group-settings.html)) und richten die Arbeitsbereiche ein (siehe
   [oben](#new-workspace)).

## Eine Person aufnehmen {#new-person}

1. Die Systemverwaltung legt das Konto an. Mit einer E-Mail-Vorlage öffnet *Anlegen und E-Mail senden* eine Nachricht
   mit den Anmeldedaten im eigenen E-Mail-Programm (siehe [Ein Konto anlegen](admin-users.html#add)).
2. Die Admins der Bereichsgruppe geben der Person Rollen in den Arbeitsbereichen (siehe
   [Rollen vergeben](group-admin.html#roles)).
3. Die Person meldet sich an; auf der Startseite stehen ihre Arbeitsbereiche (siehe [Anmelden](account.html#login) und
   [Startseite](start-page.html)).
4. Im Menü des Kontos ändert sie ihr Kennwort (siehe [Kennwort ändern](account.html#password)).

## Eine Person verlässt das Team {#leaving}

- Bleibt das Konto für andere Arbeit, nehmen die Admins der Bereichsgruppe der Person ihre Rollen; ohne Rolle hat sie
  keinen Zugang zu einem Arbeitsbereich (siehe [Rollen vergeben](group-admin.html#roles)). Verwaltet sie eine
  Bereichsgruppe, nimmt die Systemverwaltung ihr dieses Recht (siehe
  [Wer eine Bereichsgruppe verwaltet](admin-users.html#group-admins)).
- Wird das Konto nicht mehr gebraucht, löscht es die Systemverwaltung (siehe
  [Ein Konto löschen](admin-users.html#delete)).
- Bearbeitet die Person noch eine Aufgabe, können die Admins der Bereichsgruppe ihr die Bearbeitung entziehen (siehe
  [Eine Bearbeitung entziehen](group-units.html#revoke)).

## Ein Modul aktualisieren {#module-update}

1. Die Systemverwaltung lädt die neue Version hoch. Eine neuere Patch-Version ersetzt die ältere derselben
   Minor-Version, etwa 2.5.1 die 2.5.0; jede andere Version kommt als eigener Eintrag dazu (siehe
   [Module](admin-modules.html#modules)).
2. Die Admins der Bereichsgruppe stellen in den Arbeitsbereichseinstellungen die neue Version für neue Aufgaben ein
   (siehe [Voreingestellte Module](workspace-settings.html#modules)).
3. Aufgaben, die es schon gibt, behalten ihre Version, bis in ihren Eigenschaften eine andere gewählt und gespeichert
   wird (siehe [Verona-Module](unit-properties.html#modules)). Die Technische Validierung weist auf neuere Versionen hin
   (siehe [Module](unit-check.html#modules)).
4. Wird die alte Version gelöscht, arbeiten Aufgaben, die sie nennen, mit einer späteren Minor-Version desselben Moduls
   weiter, etwa 2.6 statt 2.5. Eine neue Hauptversion wie 3.0 springt nicht ein; solche Aufgaben brauchen ein anderes
   Modul in ihren Eigenschaften (siehe [Welche Version eine Aufgabe bekommt](admin-modules.html#versions)).

## Aufgaben aus einem anderen Studio übernehmen {#from-other-studio}

1. Im anderen Studio werden die Aufgaben exportiert (siehe [Export für das Testcenter](export.html)).
2. Hier importieren Admins des Arbeitsbereichs die ZIP-Datei (siehe [Importieren](add-delete.html#import)).
3. Der Bericht nach dem Import nennt, was nicht übernommen wurde, etwa Player in der ZIP-Datei: Module installiert nur
   die Systemverwaltung (siehe [Der Bericht nach dem Import](add-delete.html#import-report)).
4. Die Technische Validierung zeigt an jeder Aufgabe fehlende Module und Pakete (siehe
   [Technische Validierung](unit-check.html#modules)).
5. Die Systemverwaltung installiert, was fehlt (siehe [Module, Widgets und Pakete](admin-modules.html)).
