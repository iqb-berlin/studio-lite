# Bereichsgruppenverwaltung: Aufbau und Rechte

In der Bereichsgruppenverwaltung richten die Admins einer Bereichsgruppe die Gruppe ein: Sie vergeben die Rollen in
ihren Arbeitsbereichen, legen Arbeitsbereiche an und ändern die Einstellungen der Gruppe. Dieses Kapitel beschreibt
den Aufbau der Verwaltung und die Rollen; die übrigen Reiter haben eigene Kapitel.

## Der Weg hinein {#open}

Auf der Startseite steht im Kopf der Karte einer Bereichsgruppe ein Zahnrad (*Bereichsgruppenverwaltung*), wenn man
sie verwaltet (siehe [Startseite](start-page.html#group-admin)). Wer das Recht dazu hat, legt die Systemverwaltung fest;
System-Administrator:innen verwalten jede Bereichsgruppe (siehe [Rollen und Rechte](roles.html#group-admins)).

Die Seite trägt den Titel „Bereichsgruppe:“ mit dem Namen der Gruppe. Darunter stehen fünf Reiter:

- *Nutzer:innen*: die Rollen je Person, in diesem Kapitel;
- *Arbeitsbereiche*: anlegen, umbenennen, verschieben, löschen und die Rollen je Arbeitsbereich (siehe
  [Arbeitsbereiche der Gruppe](group-workspaces.html));
- *Aufgaben* und *Items*: alles, was in den Arbeitsbereichen der Gruppe liegt (siehe
  [Aufgaben und Items der Gruppe](group-units.html));
- *Einstellungen*: Metadatenprofile, Status, Kategorien für Begleitmaterial und Pakete (siehe
  [Einstellungen der Bereichsgruppe](group-settings.html)).

Die Verwaltung öffnet mit *Nutzer:innen*.

## Listen und Tabellen {#tables}

Jeder Reiter zeigt eine Tabelle mit einer Zeile zur Zahl der Einträge darüber. Das Feld *Suchbegriff* filtert die
Zeilen, ein Klick auf einen Spaltenkopf sortiert nach der Spalte. Die Tabellen *Aufgaben* und *Items* werden in Seiten
geblättert, die übrigen zeigen alle Zeilen untereinander. Der Filter gilt nur, solange der Reiter offen ist.

Bei *Nutzer:innen* und *Arbeitsbereiche* wird eine Zeile mit einem Klick gewählt; ein zweiter Klick auf dieselbe Zeile
hebt die Wahl wieder auf. Rechts neben der Liste stehen dann die Rollen zur gewählten Zeile.

Wird ein Reiter gewechselt, geht verloren, was dort noch nicht gespeichert war; gefragt wird nicht.

## Personen finden {#users}

Unter *Nutzer:innen* stehen alle Konten des Studios, nicht nur die, die schon in der Gruppe arbeiten. Die Spalten sind
*Login-Name*, *Name*, *Admin-Rechte*, *E-Mail* und *Notiz*. Gesucht wird in Login-Name, Vor- und Nachname,
E-Mail-Adresse und Notiz; nach *Name* wird über den Nachnamen sortiert.

Ein Häkchen unter *Admin-Rechte* steht bei Konten der Systemverwaltung. Die Admins der Bereichsgruppe sind darin nicht
markiert, und mit der Rolle Admin in einem Arbeitsbereich hat die Spalte nichts zu tun (siehe
[Drei Bedeutungen von „Admin“](roles.html#admin-meanings)).

Konten legt nur die Systemverwaltung an, ändert und löscht sie (siehe
[Systemverwaltung: Konten und Sitzungen](admin-users.html)).

## Rollen vergeben {#roles}

Wird eine Person gewählt, stehen rechts unter „Zugriffsrechte für“ mit ihrem Login-Namen alle Arbeitsbereiche der
Gruppe. Vor jedem stehen drei Knöpfe, einer je Rolle: *Kommentierer:in*, *Entwickler:in* und *Admin*. Welche Rolle ein
Knopf meint, zeigen die Symbole darüber und der Hinweis am Knopf.

![Rollen einer Person](group-admin.png "Unter Nutzer:innen ist eine Person gewählt; rechts stehen ihre Rollen in den Arbeitsbereichen der Gruppe.")

- Arbeitsbereiche, in denen die Person eine Rolle hat, stehen oben, über einer Linie; darunter folgen die übrigen.
- Ein anderer Knopf wechselt die Rolle.
- Ein Klick auf den Knopf der Rolle, die schon gewählt ist, nimmt die Rolle weg. Ohne Rolle hat die Person in dem
  Arbeitsbereich keinen Zugang. Einen eigenen Knopf zum Entfernen gibt es nicht.

Übernommen wird das alles erst mit dem runden Knopf zum Speichern oben rechts; er wird aktiv, sobald sich etwas
geändert hat. Danach steht „Zugriffsrechte geändert“ unten auf der Seite. Solange die Rechte laden, sind die Knöpfe
gesperrt. Konnten sie nicht geladen werden, steht dort „Die Zugriffsrechte konnten nicht geladen werden.“, und
gespeichert wird nichts.

Dieselben Rollen lassen sich auch von der anderen Seite her vergeben: unter *Arbeitsbereiche*, je Arbeitsbereich mit
allen Konten (siehe [Arbeitsbereiche der Gruppe](group-workspaces.html#roles)).

## Ungespeicherte Rollen {#unsaved}

Wird eine andere Person gewählt, bevor gespeichert ist, lädt die Verwaltung deren Rollen, und die Änderungen sind
verworfen. Der Hinweis „Zugriffsrechte nicht gespeichert.“ erscheint erst danach; zurückholen lassen sie sich nicht.
Ein Wechsel des Reiters verwirft sie ohne Hinweis.

## Was jede Rolle darf {#roles-table}

Über den Knöpfen steht ein Fragezeichen (*Zugriffsrechte der Rollen*). Es öffnet die Tabelle, die für jede Rolle
zeigt, was sie darf (siehe [Rollen und Rechte](roles.html#roles)). Das Fragezeichen erscheint, sobald rechts
Arbeitsbereiche stehen.

![Zugriffsrechte der Rollen](roles-table.png "Die Tabelle Zugriffsrechte der Rollen.")

## Selbst in einem Arbeitsbereich arbeiten {#own-role}

Das Recht, eine Bereichsgruppe zu verwalten, ist keine Rolle in ihren Arbeitsbereichen. Wer in einem Arbeitsbereich
der Gruppe selbst Aufgaben sehen oder bearbeiten will, gibt sich hier eine Rolle, so wie jeder anderen Person: das
eigene Konto wählen, Rolle setzen, speichern. Danach steht der Arbeitsbereich auf der Startseite.

System-Administrator:innen arbeiten in Arbeitsbereichen ohne Rolle mit den Rechten von Kommentierer:innen. Auch sie
geben sich eine Rolle, um dort Aufgaben anzulegen oder zu bearbeiten.
