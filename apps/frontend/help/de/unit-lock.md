# Bearbeitungssperre

Eine Aufgabe wird immer nur von einer Person geändert. Sie öffnet zum Lesen. Mit *Bearbeiten* wird sie für die eigene
Bearbeitung gesperrt, und bis die Bearbeitung endet, kann niemand sonst sie ändern. So überschreibt niemand unbemerkt die
Arbeit anderer.

Das Wichtigste in Kürze:

- Geändert wird erst nach *Bearbeiten*.
- Wer eine Aufgabe bearbeitet, ist für die anderen mit Namen zu sehen. Die anderen können lesen und kommentieren.
- Zwischendurch wird gespeichert. Die Bearbeitung endet mit *Bearbeitung beenden* oder beim Wechsel zu einer anderen
  Aufgabe.
- Nach 30 Minuten ohne Eingabe endet das Bearbeitungsrecht. Ungespeichertes speichert das Studio nie von selbst, es
  fragt.
- Wer lange weg war, hat die Aufgabe vielleicht an jemand anderen verloren. Ungespeicherte Änderungen sind dann
  verloren.

## Eine Aufgabe öffnet zum Lesen {#read-only}

Wird eine Aufgabe in der Liste ausgewählt, ist alles zu sehen: Editor, Eigenschaften, Metadaten, Vorschau, Kodierung und
Kommentare. Geändert werden kann noch nichts. Das zeigen zwei Stellen:

- das Band unter der Kopfzeile: „Die Aufgabe … ist nur zum Lesen geöffnet“, mit dem Knopf *Bearbeiten*; *Mehr dazu*
  öffnet diese Hilfe bei dem Abschnitt, der erklärt, was das Band sagt;
- die Leiste über der Aufgabenliste mit *Nur lesen* und ebenfalls dem Knopf *Bearbeiten*.

![Band unter der Kopfzeile](read-only-band.png "Das Band unter der Kopfzeile, nachdem eine Aufgabe geöffnet wurde.")

![Leiste über der Aufgabenliste](read-only-bar.png "Die Leiste über der Aufgabenliste: nur lesen, mit dem Knopf Bearbeiten.")

Wer im Arbeitsbereich nur kommentieren darf, bekommt keinen Knopf *Bearbeiten*.

## Mit Bearbeiten ändert nur eine Person die Aufgabe {#editing}

Mit *Bearbeiten* wird die Aufgabe für die eigene Bearbeitung gesperrt. Die Leiste über der Liste zeigt dann *Verwerfen*,
*Speichern* und das Schloss *Bearbeitung beenden*, und das Band verschwindet.

Geändert wird wie gewohnt: im Editor, in der Kodierung, in den Eigenschaften oder in den Metadaten. Sobald es
Ungespeichertes gibt, werden *Speichern* und *Verwerfen* aktiv. Beim Speichern bleibt die Aufgabe in Bearbeitung.

![Leiste in Bearbeitung](editing-bar.png "In Bearbeitung, nach einer Änderung: Speichern und Verwerfen sind aktiv, das Schloss beendet die Bearbeitung.")

Mit *Bearbeitung beenden* wird die Aufgabe wieder freigegeben. Sie ist dann wieder nur zum Lesen geöffnet, und andere
können sie sofort bearbeiten. Ist noch etwas ungespeichert, fragt das Studio vorher:

- *Speichern* speichert und beendet die Bearbeitung.
- *Änderungen verwerfen* beendet die Bearbeitung ohne Speichern.
- *Abbrechen* lässt die Aufgabe in der eigenen Bearbeitung.

Die Bearbeitung endet auch von selbst: beim Wechsel zu einer anderen Aufgabe, beim Verlassen des Arbeitsbereichs und
beim Abmelden. Gibt es dann noch Ungespeichertes, fragt das Studio vorher wie gewohnt.

## Bearbeitet jemand anderes, bleiben Lesen und Kommentieren {#held}

Bearbeitet jemand anderes eine Aufgabe, steht in der Aufgabenliste ein Schloss vor ihrem Kurznamen. Der Hinweis am
Schloss nennt, wer sie seit wann bearbeitet. Wird die Aufgabe geöffnet, nennt das Band die Person und die Uhrzeit.

![Aufgabenliste mit Schloss](held-list.png "Das Schloss in der Aufgabenliste: Diese Aufgabe bearbeitet gerade jemand anderes.")

Wird trotzdem *Bearbeiten* gewählt, nennt eine Meldung, wer die Aufgabe bearbeitet.

![Meldung nach Bearbeiten](held-dialog.png "Die Meldung nach Bearbeiten, solange jemand anderes die Aufgabe bearbeitet.")

Lesen, Vorschau, Kommentare, Kopieren, Exportieren und Drucken gehen weiter wie bisher. Bearbeitet werden kann die
Aufgabe, sobald die Bearbeitung dort endet. Am schnellsten geht das mit einer Absprache.

Bis dahin gilt an dieser Aufgabe für alle, was sonst für Kommentierer:innen gilt, auch für Admins: Editor und Kodierung
zeigen sie nur, Eigenschaften und Metadaten sind grau, und Kommentare lassen sich schreiben, aber keinen Items zuordnen
(*Mit Item verbinden: Aufgabe wird bearbeitet*). Was sonst noch auf die Bearbeitung wartet, steht unter
[Was die Sperre schützt und was frei bleibt](#protected).

## Ein Browser bearbeitet eine Aufgabe {#one-browser}

Alle Tabs eines Browsers gehören zu einer Anmeldung. Damit es keine zwei Stände derselben Aufgabe gibt, bearbeitet immer
nur ein Tab, und zwar nur eine Aufgabe.

- Wird die Aufgabe, die gerade bearbeitet wird, in einem zweiten Tab geöffnet, steht dort *In anderem Tab*, und das Band
  sagt dasselbe. Im zweiten Tab kann bearbeitet werden, sobald die Bearbeitung im ersten beendet oder der erste Tab
  geschlossen ist.
- Soll im zweiten Tab eine andere Aufgabe bearbeitet werden, nennt das Studio die Aufgabe, die im ersten Tab noch in
  Bearbeitung ist.

Ein privates Fenster hat eine eigene Anmeldung und zählt deshalb wie ein eigener Browser.

## Nach 30 Minuten ohne Eingabe endet das Bearbeitungsrecht {#inactive}

Gibt es in dem Tab, in dem bearbeitet wird, 30 Minuten lang keine Eingabe, endet das Bearbeitungsrecht. Als Eingabe
zählen Tippen und Klicken, auch im Editor, und Mausbewegungen im Studio außerhalb des Editors. Lesen allein zählt nicht.
Was danach geschieht, hängt davon ab, ob noch etwas ungespeichert ist.

### Alles gespeichert: Die Bearbeitung endet {#inactive-saved}

Das Studio gibt die Aufgabe frei, zeigt sie wieder nur zum Lesen und sagt das in einer Meldung. Zum Weiterarbeiten wird
wieder *Bearbeiten* gewählt. Hat inzwischen jemand anderes mit der Bearbeitung begonnen, nennt das Studio die Person.

### Ungespeicherte Änderungen: Das Studio fragt {#inactive-unsaved}

Gespeichert wird nicht von selbst. Das Studio fragt, und die Frage bleibt stehen, bis sie beantwortet ist. So lange
bleibt die Aufgabe in der eigenen Bearbeitung, es sei denn, jemand anderes übernimmt sie (siehe nächster Abschnitt).

- *Ja, weiterarbeiten*: Die Änderungen bleiben und können gespeichert werden, und die 30 Minuten beginnen neu. Hat in der
  Zwischenzeit jemand anderes die Aufgabe bearbeitet, lässt sich nicht mehr speichern, und das Studio sagt das.
- *Nein, Änderungen verwerfen*: Die ungespeicherten Änderungen werden verworfen. Die Aufgabe zeigt den zuletzt
  gespeicherten Stand und ist wieder frei.

![Frage nach 30 Minuten](unsaved-question.png "Die Frage bei ungespeicherten Änderungen. Sie lässt sich nicht wegklicken.")

## Wer lange weg ist, kann die Aufgabe verlieren {#taken}

Gibt es im eigenen Studio 30 Minuten lang keine Eingabe, in keinem Tab des Browsers, kann jemand anderes die Aufgabe
bearbeiten. Das ist Absicht: Niemand soll eine Aufgabe stundenlang blockieren, weil ein Laptop zugeklappt im Büro liegt.

Beginnt dann jemand anderes mit der Bearbeitung, bemerkt das eigene Studio das innerhalb einer Minute. Die Frage aus dem
vorigen Abschnitt verschwindet, und das Band nennt, wer jetzt bearbeitet. Ungespeicherte Änderungen sind verloren, und
die Aufgabe zeigt den gespeicherten Stand.

Deshalb wird vor dem Verlassen des Platzes gespeichert. Gespeichertes geht nie verloren.

## Admins der Bereichsgruppe können eine Bearbeitung entziehen {#revoke}

Manchmal muss eine Aufgabe frei werden, obwohl die Person, die sie bearbeitet, nicht erreichbar ist. Dafür steht in der
Bereichsgruppenverwaltung unter *Aufgaben* ein Schloss bei jeder Aufgabe, die gerade bearbeitet wird. Ein Klick darauf
fragt nach, und erst *Entziehen* beendet die Bearbeitung. Bei der Person, die bearbeitet hat, erscheint innerhalb einer
Minute das Band „… wurde entzogen“ (siehe [Aufgaben und Items der Gruppe](group-units.html#locks)).

![Bereichsgruppenverwaltung mit Schloss](group-admin-locks.png "In der Bereichsgruppenverwaltung: das Schloss an einer Aufgabe, die gerade bearbeitet wird.")

Eine Aufgabe, die gerade bearbeitet wird, lässt sich auch nicht löschen. Gelöscht werden kann sie erst nach dem
Entziehen. So erfährt die Person, die bearbeitet, dass ihre Bearbeitung beendet wurde, statt dass die Aufgabe einfach
verschwindet.

## Hinweise, wenn die Bearbeitung verloren ist {#lost}

Die Bänder „Die Bearbeitung von „…“ ist beendet: … bearbeitet die Aufgabe seit … Ungespeicherte Änderungen konnten nicht
mehr gespeichert werden.“ und „Die Bearbeitung von „…“ wurde entzogen. Ungespeicherte Änderungen konnten nicht mehr
gespeichert werden.“ bleiben stehen, auch wenn eine andere Aufgabe oder Seite geöffnet wird. Geschlossen werden sie mit
dem ✕ (*Hinweis schließen*); beim Abmelden verschwinden sie.

Wird gespeichert, bevor das Studio den Verlust bemerkt hat, lehnt der Server das Speichern ab. Dann erscheint der Dialog
*Speichern nicht mehr möglich*: „Ihre Änderungen können nicht mehr gespeichert werden. Die Aufgabe wird so angezeigt, wie
sie gespeichert ist.“ Er nennt, wer die Aufgabe jetzt bearbeitet; bearbeitet sie niemand, steht dort „Diese Session hält
die Sperre der Aufgabe nicht mehr.“ Nach *OK* zeigt die Aufgabe den gespeicherten Stand.

## Eine neue Aufgabe ist gleich in Bearbeitung {#new-unit}

Eine neu angelegte Aufgabe öffnet direkt in der eigenen Bearbeitung. *Bearbeiten* ist dafür nicht nötig. Beim Wechsel
zur nächsten Aufgabe endet die Bearbeitung wie gewohnt.

## Im Lesemodus wird nichts gespeichert {#not-saved}

Manche Editoren und Schemer lassen sich auch im Lesemodus bedienen. Was dort geändert wird, ändert nur die Anzeige,
gespeichert wird nichts. Darauf weist das Band hin, sobald etwas geändert wird, je nach Grund mit einem eigenen Text:

- „… ist nur zum Lesen geöffnet. Änderungen werden nicht gespeichert. Zum Bearbeiten klicken Sie auf „Bearbeiten“.“:
  Die Aufgabe ist frei, aber *Bearbeiten* wurde nicht gewählt.
- „… ist nur zum Lesen geöffnet: Mara Klein bearbeitet sie seit … Änderungen hier werden nicht gespeichert.“
- „… wird in einem anderen Tab bearbeitet. Änderungen hier werden nicht gespeichert.“
- „… ist schreibgeschützt. Änderungen werden nicht gespeichert.“: Die eigene Rolle erlaubt keine Änderungen.

Wird die Aufgabe danach verlassen, erinnert das Band noch einmal: „Änderungen an „…“ wurden nicht gespeichert: Die Aufgabe
war nur zum Lesen geöffnet.“ Wer nach einer solchen Änderung *Bearbeiten* wählt, verliert sie: Der Editor startet für die
Bearbeitung neu, mit dem gespeicherten Stand. Die Änderung wird danach noch einmal vorgenommen.

## Was die Sperre schützt und was frei bleibt {#protected}

### Nur, wer die Aufgabe bearbeitet {#protected-editing}

- Inhalt im Editor ändern
- Kodierung ändern
- Eigenschaften ändern
- Metadaten der Aufgabe und ihrer Items ändern
- Begleitmaterial anlegen, ändern und löschen

### Nur, solange niemand anderes bearbeitet {#protected-free}

- Begleitmaterial anlegen, ändern und löschen, als Admin der Bereichsgruppe ohne eigene Rolle zum Bearbeiten (siehe
  [Wer Begleitmaterial ändert](rich-notes.html#who))
- Kommentare Items zuordnen
- Aufgabe verschieben, abgeben und zurückgeben
- Aufgabe löschen

Beim Verschieben, Abgeben oder Zurückgeben übergeht das Studio Aufgaben, die gerade bearbeitet werden, und meldet das.

### Für alle, jederzeit {#protected-never}

- Aufgabe lesen und in der Vorschau ansehen
- Kommentieren
- Kopieren und exportieren
- Drucken

## Häufige Fragen {#faq}

### Was tun, wenn eine Aufgabe dringend gebraucht wird, die jemand anderes bearbeitet? {#faq-urgent}

Am schnellsten hilft eine Absprache: Die Bearbeitung wird dort beendet, oder es wird zu einer anderen Aufgabe
gewechselt. Ist die Person nicht erreichbar, kann ein Admin der Bereichsgruppe die Bearbeitung entziehen. Gab es in ihrem
Studio 30 Minuten lang keine Eingabe, ist die Aufgabe ohnehin frei.

### Lassen sich zwei Aufgaben gleichzeitig bearbeiten? {#faq-two-units}

Nicht im selben Browser: Ein Browser bearbeitet immer eine Aufgabe. Ein privates Fenster hat eine eigene Anmeldung und
zählt wie ein eigener Browser.

### Warum erscheint nach „Ja, weiterarbeiten“ ein Band? {#faq-band-after-yes}

Dann hat während der Pause jemand anderes die Aufgabe bearbeitet. Das Band nennt, wer sie jetzt bearbeitet, oder dass
die Bearbeitung entzogen wurde. Die Aufgabe zeigt den gespeicherten Stand, und die ungespeicherten Änderungen lassen sich
nicht mehr speichern. So wird die Arbeit der anderen Person nicht überschrieben.

### Was geschieht, wenn der Tab geschlossen wird, ohne die Bearbeitung zu beenden? {#faq-tab-closed}

Wird in einem anderen Tab des Studios weitergearbeitet, gibt das Studio die Aufgabe nach ein bis zwei Minuten frei. Sonst
ist sie für andere frei, sobald es im Studio 30 Minuten lang keine Eingabe gab.

### Was gilt in einem Studio ohne HTTPS? {#faq-without-https}

Beginnt die Adresse des Studios mit `http://` statt `https://`, bietet der Browser den Tabs keine Absprache an. Die Tabs
wissen dann nicht genau, welche Aufgabe ein anderer Tab bearbeitet. Verlässt ein Tab eine Aufgabe, die ein anderer Tab
desselben Browsers bearbeitet, gibt er sie frei, und der bearbeitende Tab kann seine Änderungen nicht mehr speichern. In
einem solchen Studio wird eine Aufgabe am besten nur in einem Tab geöffnet. HTTPS richten die ein, die das Studio
betreiben.

### Zählt Lesen als Eingabe? {#faq-reading}

Nein. Es zählt, was getippt und geklickt wird, auch im Editor, und die Maus im Studio außerhalb des Editors. Wer länger
außerhalb des Studios arbeitet, speichert vorher, was in der Aufgabe geändert wurde.
