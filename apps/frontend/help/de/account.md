# Anmelden, Sitzung und Konto

Dieses Kapitel erklärt, wie man sich anmeldet und abmeldet, wie lange eine Sitzung läuft, was die Meldungen oben auf
der Seite bedeuten und was sich am eigenen Konto ändern lässt.

## Anmelden {#login}

Angemeldet wird auf der Startseite im Kasten *Anmeldung*, mit Anmeldename und Kennwort. *Anmelden* wird aktiv, sobald
beide Felder ausgefüllt sind. Enter im Feld des Namens springt ins Kennwortfeld.

![Anmeldung](login.png "Der Kasten Anmeldung auf der Startseite.")

Schlägt die Anmeldung fehl, erscheint kurz „Login nicht erfolgreich“, ohne Grund. Meist ist der Name oder das Kennwort
falsch geschrieben.

In einem Studio ohne jedes Konto heißt der Kasten „Anlegen eines ersten Nutzer:innen-Accounts“. Wer sich dort
anmeldet, legt damit das erste Konto an, mit Rechten der Systemverwaltung (siehe
[Das erste Konto](admin-users.html#first-account)).

## Kennwort vergessen {#forgotten-password}

Die Anmeldung hat keinen Weg, ein vergessenes Kennwort zurückzusetzen oder ein Konto zu beantragen. Ein neues Kennwort
setzt die Systemverwaltung (siehe [Kontodaten ändern](admin-users.html#edit)).

## Über einen Link anmelden {#direct-link}

Ein Link zu einem Arbeitsbereich oder einer Aufgabe führt ohne Anmeldung zur Startseite. Nach der Anmeldung öffnet sich
das Ziel des Links.

Ein Link mit nur einem Namen hinter `#/` füllt den Anmeldenamen schon aus. Dann ist nur das Kennwortfeld zu sehen, mit
dem Hinweis „Sie haben einen direkten Link benutzt, um auf Inhalte dieser Webanwendung zuzugreifen. Es ist noch die
Eingabe eines Kennwortes erforderlich.“ So kommen etwa die Links von Aufgabenfolgen;
ihr Kennwort teilen die mit, die sie angelegt haben. Wer schon angemeldet ist, sieht
statt der Abfrage die eigene Startseite und muss sich zuerst abmelden.

## Die Sitzung {#session}

Der schmale Balken unter der Kopfzeile zeigt, wie lange die Sitzung noch läuft:

- **Aktiv:** Jede Eingabe mit Maus, Tastatur oder Finger verlängert die Sitzung um 30 Minuten. Der dunkle Teil des
  Balkens zeigt, was davon übrig ist.
- **Passiv:** Nach 30 Minuten ohne Eingabe ist der dunkle Teil verschwunden, und der hellere Balken schrumpft. Die
  Sitzung läuft dann noch bis zu sieben Tage nach der letzten Eingabe; jede neue Eingabe macht sie wieder aktiv.
- **Ende:** Ist auch der hellere Balken leer, wird abgemeldet.

Eingaben in anderen Tabs desselben Browsers zählen mit. Ebenso zählt es als Eingabe, solange in der Systemverwaltung
die Liste *Nutzer:innen* offen und ihr Tab zu sehen ist: Die Liste lädt alle 15 Sekunden neu, und die Sitzung bleibt
aktiv.
Wer über den Link einer Aufgabenfolge angemeldet ist, hat keinen Balken.

## Automatisch abgemeldet {#logged-out}

Abgemeldet wird nicht nur mit *Abmelden*, sondern auch,

- wenn die Sitzung abgelaufen ist;
- wenn der Server die Anmeldung nicht mehr verlängert;
- wenn das Kennwort geändert wurde, auch in einem anderen Browser;
- wenn in einem anderen Tab desselben Browsers abgemeldet wurde.

Danach steht wieder die Anmeldung da; nur die Hilfe in einem eigenen Tab bleibt in diesen Fällen an ihrer Seite, es sei
denn, das Kennwort wurde in ihr selbst geändert (siehe [Hilfe zum Studio](index.html)). Was nicht gespeichert war, ist
verloren.

## Mehrere Tabs und Browser {#tabs}

Alle Tabs eines Browsers teilen sich eine Sitzung und ein Konto. Ein anderer Browser oder ein privates Fenster hat eine
eigene Sitzung.

Wird in einem Tab abgemeldet oder mit einem anderen Konto angemeldet, gilt das für alle Tabs des Browsers. Die übrigen
Tabs laden neu und melden: „In einem anderen Fenster dieses Browsers wurde ab- oder angemeldet. Dieses Fenster ist
deshalb neu geladen; was hier nicht gespeichert war, ist verworfen.“

Eine Aufgabe wird nur in einem Tab bearbeitet (siehe [Bearbeitungssperre](unit-lock.html#one-browser)).

## Server nicht erreichbar {#server-unreachable}

Antwortet der Server beim Öffnen des Studios nicht, steht auf der Startseite der Kasten *Server nicht erreichbar*: „Ihre
Anmeldung kann gerade nicht geprüft werden, weil der Server nicht antwortet.“

- *Erneut versuchen* startet das Studio neu, auf der Seite, die geöffnet werden sollte.
- *Abmelden* fragt wie im Menü des Kontos nach und führt dann zur Anmeldung. Die Sitzung auf dem Server bleibt dabei
  bestehen.

## Meldungen oben auf der Seite {#errors}

Geht beim Laden oder Speichern etwas schief, erscheint oben auf der Seite ein Kasten mit rotem Rand. Seine Meldung sagt,
was der Server geantwortet hat:

| Meldung | Bedeutung |
|---|---|
| „Allgemeiner Fehler (Server erreichbar?)“, „Fehler in der Netzwerkverbindung“, „Server derzeit nicht erreichbar.“ | Der Server ist nicht erreichbar. |
| „Daten/Objekt nicht gefunden.“ | Etwas gibt es nicht mehr, etwa weil es inzwischen gelöscht wurde. |
| „Das Objekt existiert bereits.“ | Die Anfrage widerspricht dem, was der Server schon hat. |
| „Für diese Aktion haben Sie keine Berechtigung.“ | Die Rolle reicht dafür nicht (siehe [Rollen und Rechte](roles.html#no-access)). |
| „Bitte für diese Aktion anmelden!“, „Anmeldung abgelaufen. Bitte erneut anmelden!“ | Die Anmeldung gilt nicht mehr. Der Knopf *Anmelden* meldet ab, ohne zu fragen; nach der neuen Anmeldung geht es dorthin zurück. |
| „Dieser Dateityp wird nicht unterstützt.“ | Eine Datei dieser Art nimmt der Server hier nicht an. |
| „Server meldet fehlerhaften Aufruf.“, „Die übermittelten Daten konnten nicht verarbeitet werden.“, „Der Server hat die Anfrage nicht angenommen.“ | Der Server hat die Anfrage abgelehnt, etwa weil ein Wert unzulässig ist. |
| „Allgemeines Server-Problem.“, „Zeitüberschreitung bei der Verarbeitung der Anfrage“, „Der Server konnte die Anfrage nicht bearbeiten.“ | Auf dem Server ist etwas schiefgegangen, oder er hat zu lange gebraucht. Ein zweiter Versuch hilft oft. |

„Bitte Anwendung neu laden!“ hat einen eigenen Abschnitt ([unten](#reload)).

Gleiche Meldungen stehen nur einmal da. Der Hinweis beim Zeigen mit der Maus nennt die technische Meldung. Das ✕
(*Fehlermeldung ausblenden*) schließt den Kasten.

Kürzere Rückmeldungen erscheinen unten auf der Seite: Sie bestätigen, was gelungen ist, etwa „Einstellungen
gespeichert“, oder sagen, was nicht gelungen ist, etwa „Konnte Aufgabendaten nicht speichern“. Die meisten verschwinden
nach wenigen Sekunden von selbst.

## Bitte Anwendung neu laden {#reload}

Nach einem Update des Studios nimmt der Server Anfragen der alten Fassung nicht mehr an und meldet „Bitte Anwendung neu
laden!“. Neu laden im Browser holt die neue Fassung. Was vorher nicht gespeichert war, geht dabei verloren.

## Sprache {#language}

Das Sprachsymbol in der Kopfzeile (*Sprache wählen*) öffnet die Liste der Sprachen; die gewählte trägt einen Haken.
Beim Wechsel lädt die Seite neu, in der neuen Sprache und mit deren Datumsformat. Ist eine Aufgabe ungespeichert, fragt
das Studio vorher.

Texte der Systemverwaltung, etwa Impressum oder Einleitung, erscheinen in der gewählten Sprache, wenn die
Systemverwaltung sie dafür eingetragen hat, sonst auf Deutsch.

Die Sprache steht in der Adresse der Seite: Englische Seiten beginnen mit `#/en/`. Gespeichert wird sie nicht. Ein
Lesezeichen oder Link ohne diesen Anfang öffnet das Studio auf Deutsch.

## Das Menü des Kontos {#user-menu}

Das Kontosymbol in der Kopfzeile (*Profilverwaltung*) öffnet das Menü des eigenen Kontos. Oben stehen der Name, bei
Konten der Systemverwaltung der Hinweis auf deren Rechte, und die Version des Studios. Darunter: *Kennwort ändern*,
*Meine Daten ändern* und *Abmelden*.

![Menü des Kontos](user-menu.png "Das Menü des Kontos.")

## Kennwort ändern {#password}

*Kennwort ändern* fragt nach dem alten Kennwort und zweimal nach dem neuen. Das Kennwort muss mindestens drei Zeichen
lang sein und darf keine Leerzeichen enthalten. *Speichern* wird aktiv, sobald alles stimmt.

![Kennwort ändern](change-password.png "Der Dialog Kennwort ändern.")

Ein neues Kennwort beendet alle Sitzungen des Kontos, in jedem Browser: „Neues Kennwort gespeichert. Bitte melden Sie
sich neu an.“ Schlägt die Änderung fehl, steht dort nur „Konnte Kennwort nicht ändern.“; meist war das alte Kennwort
falsch.

## Eigene Daten ändern {#my-data}

*Meine Daten ändern* öffnet den gleichnamigen Dialog: Nachname, Vorname, E-Mail-Adresse und eine Notiz. Der Anmeldename
lässt sich nicht ändern.

- Die E-Mail-Adresse sehen andere in den gemeinsamen Arbeitsbereichen nur mit dem Häkchen bei „Ich stimme zu, dass die
  E-Mail-Adresse für andere in meinen Arbeitsbereichen sichtbar ist.“ Die Admins der Bereichsgruppen und die
  Systemverwaltung sehen sie in ihrer Liste *Nutzer:innen* immer.
- Die Notiz steht in der Liste *Nutzer:innen* der Arbeitsbereiche, in der Spalte *Notiz/Beschreibung*.

## Abmelden {#logout}

*Abmelden* im Menü des Kontos fragt „Möchten Sie sich abmelden?“. Die Abmeldung gilt für alle Tabs des Browsers. In
anderen Browsern bleibt man angemeldet; dort endet die Sitzung erst mit einer eigenen Abmeldung, mit ihrem Ablauf oder
mit einem neuen Kennwort.
