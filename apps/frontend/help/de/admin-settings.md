# Einstellungen der Systemverwaltung

Unter *Einstellungen* in der Systemverwaltung steht, was für das ganze Studio gilt: Texte und Aussehen, die
E-Mail-Vorlage für neue Konten, Angaben für den Export und die Metadaten, Kategorien für Begleitmaterial und die
Größengrenzen der Technischen Validierung.

## Speichern {#save}

Die Einstellungen stehen auf Karten. Jede Karte hat ihren eigenen Knopf *Speichern*, der aktiv wird, sobald auf der
Karte etwas geändert ist. Konnte eine Karte nicht geladen werden, steht darin ein Hinweis statt der Felder.

Texte, Logo, Farben und die allgemeinen Kategorien für Begleitmaterial werden erst wirksam, wenn die Seite neu geladen
wird; die Karten sagen es nach dem Speichern.

## Texte {#texts}

Die Karte *Texte* hat einen Reiter je Sprache der Oberfläche. Ein leeres Feld in einer anderen Sprache als Deutsch
zeigt den deutschen Text.

![Texte](admin-settings.png "Die Karte Texte mit einer Warnung auf der Startseite.")

- **Name der Anwendung:** steht in der Kopfzeile und im Kasten rechts auf der Startseite.
- **Html-Inhalt für die Startseite:** der Text in diesem Kasten (siehe [Startseite](start-page.html#app-info)). Er
  wird als HTML eingegeben, ohne Vorschau.
- **Html-Inhalt für die Impressum-/Datenschutzseite:** was *Impressum/Datenschutz* zeigt, ebenfalls als HTML.

## Warnung auf der Startseite {#warning}

Die *Warnung auf der Startseite* ist ein Hinweis für alle, etwa auf eine Wartung. Er steht mit einer Glocke in der
Anmeldung und in *Arbeitsbereich wählen* (siehe [Startseite](start-page.html#warning)). Ein leeres Feld zeigt keinen
Hinweis.

Mit *Warnung anzeigen bis*, einem Datum und einer *Stunde* von 0 bis 23, verschwindet der Hinweis danach von selbst.
Diese Zeit gilt für alle Sprachen. Liegt sie in der Vergangenheit, sagt die Karte es. Ohne Datum bleibt der Hinweis
stehen, bis sein Text gelöscht wird.

## E-Mail-Vorlage {#email-template}

Die Karte *E-Mail-Template zum Anlegen neuer Nutzer:innen* hat je Sprache einen *E-Mail-Betreff* und einen
*E-Mail-Body*. Im Text werden `{{firstname}}`, `{{lastname}}`, `{{user}}` und `{{password}}` durch Vorname, Nachname,
Login-Name und Kennwort des neuen Kontos ersetzt. Ist eine Vorlage da, bietet das Anlegen eines Kontos
*Anlegen und E-Mail senden* an (siehe [Systemverwaltung: Konten und Sitzungen](admin-users.html#add)). Die Nachricht
kommt in der Sprache, in der die Systemverwaltung gerade bedient wird; fehlt die Vorlage dafür, in Deutsch.

## Logo und Farben {#logo}

*Logo hochladen* ersetzt das Logo in der Kopfzeile durch ein eigenes Bild, als PNG, JPEG, GIF,
WebP oder SVG. Eine Vorschau zeigt es. Der Papierkorb (*Logo zurücksetzen*) stellt das Logo des Studios wieder her.
Das Bild darf höchstens 20 MB groß sein und höchstens 15200 Pixel hoch und 25600 Pixel breit. Sonst wird es nicht
übernommen, und es erscheint „Datei zu groß ( > 20 MB)“, „Unzulässige Größe (maximal erlaubt:
15200*25600px)“ oder, bei einer anderen Art von Datei, „Zulässige Datei-Typen: png, jpeg, gif, webp, svg+xml“.

*Hintergrundfarbe der Anwendung* und *Hintergrundfarbe sekundäre Boxen* nehmen eine Farbe, wie sie in CSS geschrieben
wird, etwa `#e6f2f2`. Geprüft wird die Eingabe nicht.

## Animationen und Effekte {#effects}

*Schneefall auf der Startseite* lässt auf der Startseite Schnee fallen (siehe [Startseite](start-page.html#snowfall)).

## Parameter für den Unit-Export {#unit-export}

Drei Adressen von Schema-Dateien: *Xsd-Pfad für Unit.Xml*, *Xsd-Pfad für Booklet.Xml* und *Xsd-Pfad für Testtaker.Xml*.
Sie werden in die XML-Dateien geschrieben, die der Export für das Testcenter erzeugt (siehe
[Export für das Testcenter](export.html)).

## Profilregistrierung {#profiles-registry}

*URL der CSV-Datei* ist die Adresse der Liste, aus der das Studio seine Metadatenprofile kennt; vorgegeben ist
`https://w3id.org/iqb/metadata-registry`. Aus dieser Liste wählen die Bereichsgruppen ihre Profile (siehe
[Einstellungen der Bereichsgruppe](group-settings.html#profiles)). Ohne Adresse gibt es keine Profile zur Wahl.

## Missings-Profil {#missings}

*Kodierung: Missings Profile* nimmt im Feld *IQB-Standard* das Missings-Profil als JSON: welche Codes für fehlende
Antworten stehen. Das Codebook nennt sie (siehe [Berichte](reports.html#codebook)). Ist das Feld kein gültiges JSON,
steht „Kein gültiges JSON Format“, und gespeichert wird nicht.

## Kategorien für Begleitmaterial {#rich-note-tags}

Hier stehen die Adressen der Vokabulare, nach deren Kategorien Begleitmaterial geordnet wird (siehe
[Begleitmaterial](rich-notes.html#categories)). Sie gelten für alle Bereichsgruppen, die keine eigenen angeben (siehe
[Einstellungen der Bereichsgruppe](group-settings.html#rich-note-tags)).

## Aufgaben-Validierung {#unit-validation}

Unter *Größe der Aufgaben* stehen drei Grenzen in Kilobyte: *Mittel ab (KB)*, *Groß ab (KB)* und
*Sehr groß ab (KB)*, vorgegeben 200, 1024 und 5120. Darunter gilt eine Aufgabe als klein. Jede Grenze ist eine ganze
Zahl über 0 und größer als die vorige; sonst bleibt *Speichern* grau. Die Technische Validierung nennt die Größe einer
Aufgabe mit dieser Stufe (siehe [Technische Validierung](unit-check.html#content)).
