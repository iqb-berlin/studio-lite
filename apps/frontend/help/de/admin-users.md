# Systemverwaltung: Konten und Sitzungen

Die Systemverwaltung richtet das ganze Studio ein: Konten, Bereichsgruppen und ihre Admins, Module und Pakete sowie
die Einstellungen. Dieses Kapitel beschreibt ihren Aufbau und den Reiter *Nutzer:innen* mit den Konten und ihren
Sitzungen.

## Der Weg hinein {#open}

Konten mit Rechten der Systemverwaltung sehen in der Kopfzeile ein Werkzeug (*Systemverwaltung*). Es öffnet die
Systemverwaltung und bleibt unterstrichen, solange sie offen ist; ein zweiter Klick führt zur Startseite zurück. Wer
diese Rechte hat, steht unter [Rollen und Rechte](roles.html#administration).

Die Systemverwaltung hat neun Reiter und öffnet mit *Nutzer:innen*:

- *Nutzer:innen*: die Konten, ihre Sitzungen und welche Bereichsgruppen sie verwalten, in diesem Kapitel;
- *Bereichsgruppen*, *Arbeitsbereiche*, *Aufgaben* und *Items* (siehe [Bereichsgruppen und
  Übersichten](admin-groups.html));
- *Module*, *Widgets* und *Pakete* (siehe [Module, Widgets und Pakete](admin-modules.html));
- *Einstellungen* (siehe [Einstellungen der Systemverwaltung](admin-settings.html)).

Die Tabellen lassen sich wie in der Bereichsgruppenverwaltung durchsuchen und sortieren (siehe
[Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html#tables)). In Seiten geblättert werden die Tabellen
*Arbeitsbereiche*, *Aufgaben* und *Items*.

## Das erste Konto {#first-account}

Ein Studio ohne jedes Konto zeigt statt der Anmeldung den Kasten „Anlegen eines ersten Nutzer:innen-Accounts“. Wer
sich dort mit einem Namen und einem Kennwort anmeldet, legt damit das erste Konto an, mit Rechten der Systemverwaltung,
und landet in der Systemverwaltung. Diese Anmeldedaten sollten notiert werden: Ein vergessenes Kennwort kann nur ein
anderes Konto der Systemverwaltung neu setzen.

## Die Konten {#users}

Unter *Nutzer:innen* stehen alle Konten des Studios mit den Spalten *Sessions*, *Login-Name*, *Name*, *Admin-Rechte*,
*E-Mail*, *ID*, *Zugriffe*, *Notiz* und einem Papierkorb. Darüber steht, wie viele Konten es gibt, wie viele davon
angemeldet sind und wie viele Sitzungen aktiv, passiv und verwaist sind. Die Liste wird alle 15 Sekunden neu geladen,
solange sie zu sehen ist; eine gewählte Zeile bleibt dabei gewählt. Das Neuladen zählt als Eingabe: Solange die
Liste zu sehen ist, wird die eigene Sitzung nicht passiv (siehe [Anmelden, Sitzung und Konto](account.html#session)).

![Konten in der Systemverwaltung](admin-users.png "Unter Nutzer:innen ist ein Konto gewählt; rechts stehen die Bereichsgruppen, die es verwalten kann.")

Über der Tabelle stehen drei Symbole:

- das Plus (*Nutzer:in hinzufügen*) legt ein Konto an ([unten](#add));
- der Stift (*Nutzer:innen-Daten ändern*) ändert das gewählte Konto ([unten](#edit));
- ein durchgestrichenes Kettenglied erscheint, wenn das gewählte Konto verwaiste Sitzungen hat ([unten](#orphaned)).

## Sitzungen {#sessions}

Jede Anmeldung in einem Browser ist eine Sitzung. Die Punkte unter *Sessions* zeigen, welche ein Konto hat:

- **Aktiv:** In den letzten 30 Minuten wurde dort gearbeitet.
- **Passiv:** angemeldet, aber länger als 30 Minuten ohne Eingabe; nach sieben Tagen ohne Eingabe endet die Sitzung
  (siehe [Anmelden, Sitzung und Konto](account.html#session)).
- **Grau** (*Inaktiv oder Offline*): weder eine aktive noch eine passive Sitzung.

Hat ein Konto mehrere Sitzungen derselben Art, steht ihre Zahl am Punkt; der Hinweis am Punkt nennt, wann dort zuletzt
gearbeitet wurde. Nach dieser Spalte sortiert, stehen aktive Konten oben.

Ein Klick auf die Punkte öffnet „Sessions von“ mit dem Namen: je Sitzung der Status und die letzte Aktivität, die
neueste oben. *Beenden* meldet diese Sitzung ab, nach einer Frage; wurde dort in den letzten Minuten gearbeitet, sagt
die Frage, dass ungespeicherte Änderungen verloren gehen. Welcher Browser oder welches Gerät hinter einer Sitzung
steckt, zeigt die Liste nicht. Die eigene Sitzung heißt „Diese Session“ und hat keinen Knopf. So lässt sich etwa ein
verlorenes Gerät abmelden.

## Verwaiste Sitzungen {#orphaned}

Eine verwaiste Sitzung hat keine gültige Anmeldung mehr und lässt sich nicht fortsetzen; sie steht nur noch in der
Datenbank. Sie hat einen eigenen Punkt in der Zeile. Ein Klick darauf löscht sie nach einer Frage. Das Kettenglied über
der Tabelle löscht alle verwaisten Sitzungen des gewählten Kontos; seine übrigen Sitzungen bleiben.

## Ein Konto anlegen {#add}

Das Plus öffnet *Neue/r Nutzer:in* mit den Feldern *Login-Name*, *Nachname*, *Vorname*, *E-Mail*, *Notiz*, dem Häkchen
*System-Administrator:in* und *Kennwort*.

- Der Login-Name besteht aus Kleinbuchstaben, auch ä, ö, ü und ß, mit mindestens drei und höchstens 50 Zeichen.
- Das Kennwort hat mindestens drei Zeichen und keine Leerzeichen. Das Auge im Feld zeigt es an; der Knopf daneben
  (*Kennwort generieren*) erzeugt eines mit acht Zeichen und zeigt es gleich an.
- *Anlegen* bleibt grau, solange Login-Name, Kennwort oder E-Mail-Adresse nicht passen.

Gibt es eine E-Mail-Vorlage (siehe [Einstellungen der Systemverwaltung](admin-settings.html#email-template)), steht
daneben *Anlegen und E-Mail senden*. Das legt das Konto an und öffnet im eigenen E-Mail-Programm eine Nachricht an die
neue Person, mit dem Text der Vorlage; Name, Login-Name und Kennwort sind darin eingesetzt. Das Kennwort steht damit
lesbar in der Nachricht. Das Studio verschickt selbst nichts.

Die Rollen in Arbeitsbereichen vergeben danach die Admins der Bereichsgruppe (siehe
[Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html#roles)).

## Kontodaten ändern {#edit}

Der Stift öffnet für das gewählte Konto *Nutzer:innen-Daten bearbeiten* mit denselben Feldern. Das Kennwort heißt hier
*Neues Kennwort* und bleibt leer, wenn es nicht geändert werden soll. Ein neues Kennwort beendet alle Sitzungen des
Kontos. Wird es für das eigene Konto gesetzt, wird man selbst abgemeldet und meldet sich neu an.

Gibt es eine E-Mail-Vorlage, steht auch hier *Speichern und E-Mail senden* ([oben](#add)). Ohne neues Kennwort bleibt
die Stelle des Kennworts in der Nachricht leer.

Ob die Person ihre E-Mail-Adresse anderen in ihren Arbeitsbereichen zeigt, legt sie selbst fest (siehe
[Anmelden, Sitzung und Konto](account.html#my-data)); der Dialog nennt es nur.

Das Häkchen *System-Administrator:in* gibt oder nimmt die Rechte der Systemverwaltung. Beim eigenen Konto ist es
gesperrt: „Das Recht als System-Administrator:in kann man sich nicht selbst entziehen.“

## In welchen Arbeitsbereichen ein Konto arbeitet {#workspaces}

Der Knopf unter *Zugriffe* nennt, in wie vielen Arbeitsbereichen das Konto eine Rolle hat. Ein Klick öffnet
„Arbeitsbereiche von“ mit Bereichsgruppe, Arbeitsbereich und Rolle. Geändert werden die Rollen hier nicht, sondern in
der Bereichsgruppenverwaltung.

## Wer eine Bereichsgruppe verwaltet {#group-admins}

Wird ein Konto gewählt, stehen rechts unter „Zugriffsrechte für“ alle Bereichsgruppen, je mit einem Häkchen. Ein
Häkchen macht das Konto zum Admin dieser Gruppe; die angehakten stehen oben. Gespeichert wird mit dem runden Knopf.
Eine andere Zeile verwirft, was nicht gespeichert ist.

Dasselbe geht von der Gruppe her, unter *Bereichsgruppen* (siehe
[Bereichsgruppen und Übersichten](admin-groups.html#admins)).

## Ein Konto löschen {#delete}

Der Papierkorb am Ende einer Zeile löscht das Konto nach einer Frage. In der eigenen Zeile fehlt er.
