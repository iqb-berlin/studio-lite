# Rollen und Rechte

Was jemand im Studio tun kann, hängt an zwei Dingen: an der Rolle in einem Arbeitsbereich und an besonderen Rechten
für eine Bereichsgruppe oder für das ganze Studio. Dieses Kapitel erklärt beides und wie die eigene Rolle zu erkennen
ist.

## Die Rollen im Arbeitsbereich {#roles}

In jedem Arbeitsbereich hat eine Person eine von drei Rollen. Jede Rolle darf alles, was die Rolle davor darf, und mehr:

- **Kommentierer:in:** Aufgaben lesen, kommentieren, kopieren, exportieren, abgeben und zurückgeben, Berichte und
  Druckansichten erstellen.
- **Entwickler:in:** dazu Aufgaben anlegen und bearbeiten sowie Begleitmaterial anlegen, ändern und löschen.
- **Admin:** dazu Aufgaben verschieben, löschen und importieren, eine Aufgabe aus einer vorhandenen erstellen,
  Aufgabenfolgen anlegen und löschen und Aufgabengruppen verwalten.

Die Rollen vergeben die Admins der Bereichsgruppe (siehe [Bereichsgruppenverwaltung: Aufbau und
Rechte](group-admin.html#roles)). Dort zeigt die Tabelle *Zugriffsrechte der Rollen* genau, welche Rolle was darf:

![Zugriffsrechte der Rollen](roles-table.png "Die Tabelle Zugriffsrechte der Rollen aus der Bereichsgruppenverwaltung.")

Zwei Hinweise unter der Tabelle gelten überall:

- Kopiert und verschoben werden Aufgaben nur in Arbeitsbereiche, in denen man die Rolle Admin hat.
- Editor, Player und Schemer setzen die Rechte nach eigenen Anforderungen um.

## Schreibgeschützt {#write-protected}

Kommentierer:innen ändern keine Aufgabe. In der Leiste über der Aufgabenliste steht für sie mit einem Schloss
*Schreibgeschützt*, auch wenn keine Aufgabe offen ist. Den Knopf *Bearbeiten* gibt es für sie nicht, und *Neue Aufgabe*
unter der Liste ist ausgegraut. Lesen und Kommentieren gehen wie für alle anderen.

Entwickler:innen und Admins öffnen eine Aufgabe ebenfalls zuerst zum Lesen. In der Leiste steht dann *Nur lesen*, und
mit *Bearbeiten* wird geändert (siehe [Bearbeitungssperre](unit-lock.html)).

## Die eigene Rolle erkennen {#own-role}

Das Studio zeigt die eigene Rolle nirgends als Wort an, auch nicht auf der Startseite. Sie ist an der Leiste und an den
Knöpfen unter der Aufgabenliste zu erkennen:

- *Schreibgeschützt* in der Leiste: Kommentierer:in.
- *Bearbeiten* in der Leiste, sobald eine Aufgabe offen ist, und das Plus unter der Liste legt gleich eine neue
  Aufgabe an: Entwickler:in.
- Das Plus öffnet ein Menü (*Neue Aufgabe*, *Neu von vorhandener Aufgabe*, *Import von Aufgabe(n)*),
  *Aufgabe(n) löschen* ist aktiv, und
  *Weitere Funktionen* enthält *Aufgabengruppen*, *Aufgabenfolgen* und *Verschieben*: Admin.

Wer im Arbeitsbereich Zugang hat, zeigt *Weitere Funktionen* › *Nutzer:innen*. Die Liste nennt Name, E-Mail-Adresse
(wenn freigegeben) und Notiz, aber keine Rollen. Sie hat drei Teile:

- die Konten mit einer Rolle im Arbeitsbereich; gibt es keine, steht dort „Es sind keine Nutzer:innen mit regulären
  Lese- und Schreibrechten zugewiesen.“;
- die Admins der Bereichsgruppe: Sie sind die Ansprechpersonen für eine andere Rolle;
- die Systemverwaltung, die bei besonderen Problemen hilft.

Admins der Bereichsgruppe und Konten der Systemverwaltung stehen nur in ihrem eigenen Teil, auch wenn sie eine Rolle
haben.

## Admins der Bereichsgruppe {#group-admins}

Die Admins einer Bereichsgruppe verwalten sie: Sie vergeben die Rollen in ihren Arbeitsbereichen, legen Arbeitsbereiche
an und ändern die Einstellungen der Gruppe. Auf der Startseite steht dafür im Kopf der Karte ihrer Bereichsgruppe ein
Zahnrad (*Bereichsgruppenverwaltung*); wie sie aufgebaut ist, beschreibt
[Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html).

Das Recht, eine Bereichsgruppe zu verwalten, ist keine Rolle in ihren Arbeitsbereichen. Um selbst in einem
Arbeitsbereich der Gruppe zu arbeiten, brauchen auch die Admins der Gruppe dort eine Rolle. Sie können sie sich in der
Bereichsgruppenverwaltung selbst geben (siehe [Selbst in einem Arbeitsbereich arbeiten](group-admin.html#own-role)). Wo
sie die Rolle Admin haben, steht für sie unter *Weitere Funktionen* auch *Einstellungen*, die Einstellungen des
Arbeitsbereichs (siehe [Arbeitsbereichseinstellungen](workspace-settings.html)).

## Systemverwaltung {#administration}

Konten mit Rechten der Systemverwaltung (System-Administrator:innen) verwalten das ganze Studio: Konten, Bereichsgruppen
und ihre Admins, Module und die Einstellungen (siehe [Systemverwaltung: Konten und Sitzungen](admin-users.html)). Sie
sehen in der Kopfzeile das Werkzeug *Systemverwaltung*, auf der Startseite alle Bereichsgruppen und in der Info zur
Anmeldung „Berechtigung zum Ändern von Nutzer:innen-Rechten und Arbeitsbereichen“.

Jede Bereichsgruppe dürfen sie verwalten. In einem Arbeitsbereich, in dem sie keine Rolle haben, arbeiten sie mit den
Rechten von Kommentierer:innen; die Leiste zeigt dann *Schreibgeschützt*. Auf der Startseite stehen nur die
Arbeitsbereiche, in denen sie eine Rolle haben.

## Drei Bedeutungen von „Admin“ {#admin-meanings}

Das Wort steht im Studio für drei verschiedene Rechte:

- die **Rolle Admin** in einem Arbeitsbereich (oben);
- **Admin der Bereichsgruppe**: das Recht, eine Bereichsgruppe zu verwalten;
- **Admin-Rechte** in den Listen der Konten: die Rechte der Systemverwaltung.

Die drei hängen nicht zusammen. Wer eines davon hat, hat die anderen nicht von selbst.

## Kein Zugriff {#no-access}

Führt ein Link in einen Arbeitsbereich, in dem man keine Rolle hat, erscheint oben die Meldung „Für diese Aktion haben
Sie keine Berechtigung.“, unten kurz „Konnte Daten für Arbeitsbereich nicht laden“. Eine neue Anmeldung mit demselben
Konto ändert daran nichts; eine Rolle vergeben die Admins der Bereichsgruppe. Eine Verwaltung ohne das Recht dazu führt
ohne Meldung zur Startseite.
