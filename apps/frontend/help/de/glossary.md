# Begriffe

Hier sind die Wörter des Studios kurz erklärt, nach Themen geordnet, je mit dem Kapitel, das mehr dazu sagt. Wörter,
die im Studio für Verschiedenes stehen, sind am Ende zusammengestellt.

## Ordnung der Arbeit {#structure}

- **Abgabebereich:** ein Arbeitsbereich derselben Bereichsgruppe, in den fertige Aufgaben abgegeben und aus dem sie
  zurückgegeben werden. Die Admins der Bereichsgruppe legen ihn je Arbeitsbereich fest (siehe
  [Abgeben](move-copy-submit.html#submit) und [Der Abgabebereich](group-workspaces.html#drop-box)).
- **Arbeitsbereich:** enthält die Aufgaben. Wer darin arbeitet und mit welcher Rolle, legen die Admins der
  Bereichsgruppe fest (siehe [Das Studio im Überblick](overview.html#structure)).
- **Aufgabe** (Unit): das, was später im Test gezeigt wird, mit Inhalt, Kodierschema, Metadaten, Kommentaren und
  Begleitmaterial (siehe [Der Arbeitsbereich](workspace.html)).
- **Aufgabenfolge** (Review): Aufgaben in einer Reihenfolge, die andere durchsehen und kommentieren, mit Konto oder
  über einen Link (siehe [Aufgabenfolgen anlegen und teilen](reviews.html)).
- **Aufgabengruppe:** gliedert die Aufgabenliste eines Arbeitsbereichs; eine Aufgabe gehört zu höchstens einer Gruppe
  (siehe [Aufgabengruppen](unit-groups.html)).
- **Bereichsgruppe:** fasst die Arbeitsbereiche eines Vorhabens oder Teams zusammen. Die Systemverwaltung legt sie an
  und bestimmt ihre Admins (siehe [Bereichsgruppen und Übersichten](admin-groups.html)).
- **Kurzname:** der Schlüssel einer Aufgabe, im Arbeitsbereich eindeutig. Unter ihm steht sie in der Liste und kennt sie
  das Testcenter (siehe [Eigenschaften und Aktionen](unit-properties.html#key)).
- **Status:** eine Markierung mit Farbe und Namen, etwa „In Arbeit“. Welche es gibt, legen die Admins der Bereichsgruppe
  fest (siehe [Einstellungen der Bereichsgruppe](group-settings.html#states)).

## Die Aufgabe {#unit}

- **Abhängigkeiten:** Pakete, Widgets, Dateien und Dienste, die der Inhalt einer Aufgabe nach eigener Angabe zum
  Abspielen oder Bearbeiten braucht (siehe [Technische Validierung](unit-check.html#content)).
- **Arbeitsfläche:** die Reiter, die in einem Arbeitsbereich zu sehen sind (siehe
  [Arbeitsbereichseinstellungen](workspace-settings.html#tabs)).
- **Begleitmaterial:** Texte und Links zur Aufgabe, nach Kategorien geordnet. In einem neuen Arbeitsbereich ist der
  Reiter ausgeblendet (siehe [Begleitmaterial](rich-notes.html)).
- **Fehler, Warnung, Hinweis:** die drei Stufen der Technischen Validierung: beheben, prüfen, zur Kenntnis (siehe
  [Fehler, Warnung, Hinweis](unit-check.html#levels)).
- **Item:** der Teil einer Aufgabe, der für sich ausgewertet wird, meist eine Antwort. Es verbindet eine Variable mit
  eigenen Metadaten (siehe [Metadaten und Items](metadata.html#add-item)).
- **Kodierschema:** legt fest, wie die Antworten zu Codes und Punkten werden. Es entsteht im Reiter *Kodierung* mit dem
  Schemer (siehe [Editor, Vorschau und Kodierung](modules.html#coding)).
- **Metadatenprofil:** eine Liste von Feldern, etwa Leitidee oder Bearbeitungszeit, oft mit einem Vokabular für die
  Werte. Je ein Profil für Aufgaben und für Items legt der Arbeitsbereich fest (siehe [Metadaten und
  Items](metadata.html#profiles)).
- **P, R, F:** was der Player in der Vorschau meldet: Vollständigkeit der Präsentation, Vollständigkeit der
  verpflichtenden Antworten, Player-Fokus (siehe [Vorschau](modules.html#preview)).
- **Reiter:** die Ansichten einer offenen Aufgabe: *Eigenschaften*, *Metadaten*, *Editor*, *Vorschau*, *Kodierung*,
  *Kommentare*, *Begleitmaterial* (siehe [Die Reiter](workspace.html#tabs)).
- **Seitendarstellung:** wie der Player mehrere Seiten einer Aufgabe zeigt: *Blättern*, *Schaltflächen*, *Scrollen* oder
  *Magnetisch Scrollen* (siehe [Vorschau](modules.html#preview)).
- **Technische Validierung:** die Karte, die eine Aufgabe auf Fehler prüft, etwa fehlende Module oder doppelte
  Variablen-IDs (siehe [Technische Validierung](unit-check.html)).
- **Variable:** ein Wert, den eine Aufgabe erhebt. *Basisvariablen* kommen aus dem Editor, *abgeleitete Variablen*
  entstehen im Kodierschema aus anderen (siehe [Doppelte Variablen-IDs](unit-check.html#variable-ids)).
- **Veraltet:** ein Abschnitt der Eigenschaften mit Feldern früherer Versionen des Studios, nur zum Lesen (siehe
  [Eigenschaften und Aktionen](unit-properties.html#deprecated)).

## Module und Pakete {#modules}

- **Editor:** das Verona-Modul, mit dem der Inhalt einer Aufgabe gestaltet wird, im Reiter *Editor* (siehe
  [Editor, Vorschau und Kodierung](modules.html#editor)).
- **Paket:** eine Zip-Datei, die Aufgaben nachladen, etwa GeoGebra. Aufgaben nennen es beim Paketnamen; von einem Namen
  kann es mehrere Fassungen geben (siehe [Module, Widgets und Pakete](admin-modules.html#packages)).
- **Player:** das Verona-Modul, das eine Aufgabe so abspielt, wie Testpersonen sie sehen: in der *Vorschau*, im Review
  und im Testcenter (siehe [Das Studio im Überblick](overview.html#modules)).
- **Schemer:** das Verona-Modul, mit dem das Kodierschema bearbeitet wird, im Reiter *Kodierung*. Manche Meldungen
  nennen ihn „Editor für das Kodierschema“ (siehe [Editor, Vorschau und Kodierung](modules.html#coding)).
- **Stabil, Vorabversion:** Eine Version mit einem Zusatz hinter der Nummer, etwa `2.5.0-beta`, ist eine Vorabversion,
  die übrigen gelten als stabil (siehe [Nur stabile Module](workspace-settings.html#stable)).
- **Standard, feste Version:** Von den Fassungen eines Pakets ist eine der Standard. Eine Bereichsgruppe folgt dem
  Standard oder wählt eine feste Fassung (siehe [Einstellungen der Bereichsgruppe](group-settings.html#packages)).
- **Verona-Module:** eigene Programme nach den Verona-Spezifikationen, die im Studio laufen: Editor, Player, Schemer und
  Widgets. Die Systemverwaltung installiert sie (siehe [Das Studio im Überblick](overview.html#modules)).
- **Widget:** ein Hilfsmittel, das ein Player während einer Aufgabe aufruft, etwa ein Rechner (siehe
  [Widgets und Laufzeitfehler](modules.html#widgets)).

## Bearbeiten und Sitzung {#editing}

- **Bearbeiten:** sperrt eine Aufgabe, damit nur eine Person sie ändert. Eine Aufgabe öffnet zuerst zum Lesen (siehe
  [Bearbeitungssperre](unit-lock.html)).
- **Bearbeitung entziehen:** Die Admins der Bereichsgruppe heben die Sperre einer anderen Person auf (siehe
  [Eine Bearbeitung entziehen](group-units.html#revoke)).
- **Nur lesen:** steht in der Leiste über der Aufgabenliste, solange eine Aufgabe nicht bearbeitet wird (siehe
  [Bearbeitungssperre](unit-lock.html#read-only)).
- **Schreibgeschützt:** steht dort für Kommentierer:innen, die keine Aufgabe ändern (siehe
  [Rollen und Rechte](roles.html#write-protected)).
- **Sitzung** (Session): eine Anmeldung in einem Browser. *Aktiv* heißt, in den letzten 30 Minuten wurde dort
  gearbeitet, *passiv*, sie läuft ohne Eingabe weiter, bis zu sieben Tage (siehe [Die Sitzung](account.html#session)).
- **Verwaiste Sitzung:** eine Sitzung ohne gültige Anmeldung, die nur noch in der Datenbank steht (siehe
  [Verwaiste Sitzungen](admin-users.html#orphaned)).

## Rollen und Verwaltung {#roles}

- **Kommentierer:in, Entwickler:in, Admin:** die drei Rollen in einem Arbeitsbereich. Jede darf alles, was die Rolle
  davor darf, und mehr (siehe [Die Rollen im Arbeitsbereich](roles.html#roles)).
- **Admins der Bereichsgruppe:** verwalten eine Bereichsgruppe, ihre Arbeitsbereiche und Rollen (siehe
  [Admins der Bereichsgruppe](roles.html#group-admins)).
- **Bereichsgruppenverwaltung:** die Seite, auf der die Admins einer Bereichsgruppe sie verwalten (siehe
  [Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html)).
- **Profilverwaltung:** das Menü des eigenen Kontos hinter dem Kontosymbol in der Kopfzeile (siehe
  [Das Menü des Kontos](account.html#user-menu)).
- **Studio-Konto:** eine Anmeldung mit Login-Namen und Kennwort. Wer über den Link einer Aufgabenfolge kommt, hat
  keines und kann etwa nicht abstimmen (siehe [Zustimmen und ablehnen](comments.html#votes)).
- **Systemverwaltung:** verwaltet das ganze Studio: Konten, Bereichsgruppen, Module, Pakete und Einstellungen (siehe
  [Systemverwaltung](roles.html#administration)).

## Kommentare und Aufgabenfolgen {#reviews}

- **Review:** das Durchsehen einer Aufgabenfolge, und die Seite dafür (siehe
  [Eine Aufgabenfolge durchsehen](review.html)).
- **Verbergen:** blendet einen Kommentar für alle aus; *Sichtbarkeitseinstellungen ignorieren* im Filter zeigt ihn
  wieder (siehe [Verbergen und filtern](comments.html#filter)).
- **Votum:** Zustimmung oder Ablehnung zu einem Kommentar, mit den Daumen. *Kontrovers* heißt, es gibt beides (siehe
  [Zustimmen und ablehnen](comments.html#votes)).
- **Weitere Informationen:** im Review der Bereich neben der Aufgabe, mit Kurzname und Name und, je nach
  Aufgabenfolge, etwa Beschreibung und Metadaten (siehe [Weitere Informationen](review.html#info)).

## Testcenter, Export und Kodierung {#testcenter}

- **Codebook:** ein Dokument mit den Variablen und Codes der gewählten Aufgaben (siehe
  [Codebook](reports.html#codebook)).
- **Kodierbericht:** eine Übersicht über die Kodierung aller Aufgaben eines Arbeitsbereichs, unter *Berichte* mit
  *Kodierung* (siehe [Kodierung](reports.html#coding)).
- **Kodierbox:** ein Programm des IQB, in dem die Antworten aus dem Testcenter nach dem Kodierschema kodiert werden. Das
  Studio nennt es nirgends (siehe [Testcenter und Kodierbox](overview.html#testcenter)).
- **Login:** im Export ein Zugang zum Testcenter, für Review, Monitor oder Test; das Studio erzeugt Login-Namen und
  Kennwörter (siehe [Logins](export.html#logins)).
- **Missings-Profil:** welche Codes für fehlende Antworten stehen. Die Systemverwaltung trägt es ein, das Codebook nennt
  es (siehe [Missings-Profil](admin-settings.html#missings)).
- **Testcenter:** das Programm des IQB, in dem die Tests durchgeführt werden. Dafür werden die Aufgaben exportiert
  (siehe [Export für das Testcenter](export.html)).
- **Testheft** (Booklet): legt im Testcenter fest, welche Aufgaben in welcher Folge und Darstellung gezeigt werden. Der
  Export legt es mit den Logins an; seine Einstellungen heißen *Booklet-Einstellungen* (siehe
  [Testheft und Ablauf](export.html#booklet)).
- **Testtaker-Datei:** die Datei mit den Logins für das Testcenter (siehe [Logins](export.html#logins)).

## Ein Wort, mehrere Bedeutungen {#ambiguous}

- **Admin:** die Rolle in einem Arbeitsbereich, das Recht, eine Bereichsgruppe zu verwalten, und die Rechte der
  Systemverwaltung. Die drei hängen nicht zusammen (siehe [Drei Bedeutungen von „Admin“](roles.html#admin-meanings)).
- **Aufgabe und Unit:** dasselbe. Manche Einstellungen, etwa für das Review und den Export, sagen „Unit“.
- **Aufgabenfolge und Review:** Die Aufgabenfolge ist die Zusammenstellung, das Review ihr Durchsehen. Viele Texte
  verwenden die Wörter gleich.
- **Editor:** das Modul im Reiter *Editor*; in Meldungen zum Kodierschema auch der Schemer, als „Editor für das
  Kodierschema“.
- **Gruppe:** die Bereichsgruppe, die Aufgabengruppe im Arbeitsbereich und im Export die Testgruppe des Testcenters.
  Im Druck und in den Eigenschaften meint „Gruppe“ die Aufgabengruppe.
- **Kennwort:** das des eigenen Kontos, das einer Aufgabenfolge für den Zugang über ihren Link und die Kennwörter der
  Logins, die der Export für das Testcenter erzeugt.
- **Status:** der Status einer Aufgabe; in der Vorschau, was P, R und F anzeigen; im Kodierergebnis der Stand der
  Kodierung je Variable.
- **Tab und Reiter:** Ein Tab ist ein Tab des Browsers, ein Reiter eine Ansicht der Aufgabe im Studio.
- **Vorschau:** der Reiter, in dem der Player die Aufgabe abspielt, und die *Druckvorschau*, in der Aufgaben für den
  Druck zusammengestellt werden.
- **Zugriffsrechte:** in der Bereichsgruppenverwaltung die Rollen in den Arbeitsbereichen, in der Systemverwaltung das
  Recht, eine Bereichsgruppe zu verwalten.
