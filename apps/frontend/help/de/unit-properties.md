# Eigenschaften und Aktionen

Der Reiter *Eigenschaften* zeigt, was eine Aufgabe ausmacht, außer ihrem Inhalt: Kurzname, Name, Status, Gruppe und die
Verona-Module, mit denen sie bearbeitet, abgespielt und kodiert wird. Darunter stehen die *Aktionen* für die ganze
Aufgabe, rechts daneben die *Technische Validierung*.

![Eigenschaften](unit-properties.png "Der Reiter Eigenschaften einer Aufgabe in Bearbeitung: links die Eigenschaften und die Aktionen, rechts die Technische Validierung.")

## Aufbau {#layout}

- **Links** steht die Karte *Aufgaben-Eigenschaften* mit den Abschnitten *Einstellungen* und *Verona-Module*. Hat die
  Aufgabe noch Angaben aus älteren Versionen des Studios, folgt der Abschnitt *Veraltet*. Aufgeklappt ist anfangs nur
  *Einstellungen*; ein Klick auf den Titel eines Abschnitts klappt ihn auf oder zu.
- **Darunter** steht die Karte *Aktionen* (siehe [Aktionen](#actions)).
- **Rechts** steht die *Technische Validierung*. Sie prüft die ganze Aufgabe, über alle Reiter hinweg (siehe
  [Technische Validierung](unit-check.html)).

Lesen kann die Eigenschaften jede Rolle. Geändert werden sie erst nach *Bearbeiten*; bis dahin sind die Felder grau
(siehe [Bearbeitungssperre](unit-lock.html)). Gespeichert wird mit *Speichern* in der Leiste, zusammen mit den
Änderungen aus den anderen Reitern (siehe [Speichern, Verwerfen, Verlassen](save.html)).

## Kurzname {#key}

Der Kurzname ist der Schlüssel der Aufgabe: Unter ihm steht sie in der Liste, und unter ihm kennt sie das Testcenter. Im
Arbeitsbereich ist er eindeutig; Groß- und Kleinschreibung zählen dabei nicht.

Vorgesehen sind 3 bis 20 Zeichen, beginnend mit einem Buchstaben, danach Buchstaben ohne Umlaute, Ziffern, `_` und `-`.
Ein Kurzname, der davon abweicht, lässt sich trotzdem speichern, denn ältere Aufgaben haben oft solche Kurznamen; die
Technische Validierung weist darauf hin. Nicht gespeichert wird ein geänderter Kurzname, der leer, länger als 20 Zeichen
oder im Arbeitsbereich schon vergeben ist. Unter dem Feld steht dann „Ungültige Länge, ungültige Zeichen oder schon
vorhanden“, und *Speichern* bleibt grau.

## Name, Status, Gruppe, Beschreibung {#settings}

- **Name:** der Titel der Aufgabe, höchstens 100 Zeichen. Er steht in der Liste neben dem Kurznamen.
- **Status:** wie weit die Aufgabe ist. Welche Status es gibt und welche Farbe sie haben, legen die Admins der
  Bereichsgruppe fest (siehe [Einstellungen der Bereichsgruppe](group-settings.html#states)). Die Farbe erscheint als
  Kästchen in der Liste (siehe [Zeichen in der Liste](workspace.html#markers)). Die leere Auswahl bedeutet: kein Status.
- **Gruppe:** die Aufgabengruppe, in der die Aufgabe in der Liste steht, gewählt unter den Gruppen des Arbeitsbereichs.
  Für Admins und Admins der Bereichsgruppe steht daneben ein Plus (*Neue Gruppe anlegen*), das nach dem Namen einer
  neuen Gruppe fragt. Die Gruppe wird sofort gespeichert und steht dann allen zur Wahl; der Aufgabe zugeordnet ist sie
  erst nach *Speichern*. Ein Name, den es schon gibt, auch in anderer Groß- und Kleinschreibung, wählt die vorhandene
  Gruppe.
- **Beschreibung/Notizen:** freier Text zur Aufgabe, etwa wofür sie gedacht ist. Das ist nicht das Begleitmaterial,
  das einen eigenen Reiter hat (siehe [Begleitmaterial](rich-notes.html)).

## Verona-Module {#modules}

Jede Aufgabe nennt drei Module: den *Editor*, in dem ihr Inhalt entsteht, den *Player (Vorschau)*, der sie abspielt, im
Studio wie im Testcenter, und den *Schemer (Kodierung)*, in dem ihr Kodierschema entsteht (siehe
[Editor, Vorschau und Kodierung](modules.html)).

- Zur Wahl stehen die Module, die im Studio installiert sind, von jedem Modul die neuesten Versionen. Ältere bietet der
  Eintrag *Alle Versionen anzeigen* an. Ist von einer Art kein Modul installiert, steht dort etwa „Kein Player (Vorschau)
  in diesem System verfügbar.“
- *(Standard)* hinter einem Eintrag markiert das Modul, das die [Einstellungen des
  Arbeitsbereichs](workspace-settings.html#modules) für neue Aufgaben vorsehen.
- Sehen die Einstellungen nur stabile Module vor, fehlen Beta-Versionen in der Liste. Das Modul, das die Aufgabe schon
  hat, bleibt immer wählbar.
- Ist das Modul der Aufgabe nicht installiert, wohl aber eine spätere Minor-Version desselben Moduls, etwa 2.6 statt
  2.5, arbeitet das Studio mit dieser und sagt es: „Das Modul mit der Kennung … ist nicht in diesem System verfügbar. Es
  wird statt dessen … benutzt.“ An der Aufgabe bleibt das ursprüngliche Modul eingetragen, bis ein anderes gewählt und
  gespeichert wird.
- Gibt es keine solche Version, steht dort etwa „Player (Vorschau) ist nicht gültig“; fehlt die Angabe ganz, „… ist
  nicht definiert“. Ohne Player bleibt die Vorschau leer, und das Testcenter kann die Aufgabe nicht abspielen.

Ob ein Player die Aufgabe abspielen kann, sagt die Vorschau (siehe
[Wenn die Vorschau leer bleibt](modules.html#preview-problems)).

## Veraltet {#deprecated}

Ältere Versionen des Studios hatten Felder für ein *Transkript* und für *Copyright/Quellen*. Hat eine Aufgabe dort noch
Text, zeigt ihn der Abschnitt *Veraltet*, nur zum Lesen. Admins können ihn mit *Löschen* entfernen, solange sie die
Aufgabe bearbeiten; weg ist er nach *Speichern*.

## Aktionen {#actions}

Die Karte *Aktionen* wirkt auf die geöffnete Aufgabe als Ganzes. Sie trägt nur Symbole; was sie tun, sagt der Hinweis
beim Zeigen mit der Maus. Bis die Liste der Aufgaben geladen ist, sind sie grau.

![Aktionen](unit-actions.png "Die Karte Aktionen, wie sie die Rolle Admin sieht.")

- **Aufgabe abgeben** gibt die Aufgabe in den Abgabebereich, den die Admins der Bereichsgruppe für den Arbeitsbereich
  festgelegt haben; darunter steht „Abgabebereich: …“ oder „Kein Abgabebereich definiert“. Nach der Frage verlässt die
  Aufgabe den Arbeitsbereich.
- **Aufgabe zurückgeben** gibt im Abgabebereich eine abgegebene Aufgabe an ihren Arbeitsbereich zurück; darunter steht
  „Abgegeben aus: …“. Der Knopf ist nur bei einer Aufgabe aktiv, die abgegeben und noch nicht zurückgegeben ist.
- **Aufgabe kopieren** legt eine Kopie in einem anderen Arbeitsbereich an. Im Dialog wird der *Ziel-Arbeitsbereich*
  gewählt, als „Bereichsgruppe: Arbeitsbereich“; *Kommentare mitkopieren* ist vorgewählt, Voten gehen nicht mit. Kopiert
  wird der gespeicherte Stand, ohne ungespeicherte Änderungen. Die Aufgabe bleibt offen.
- **Aufgabe verschieben** bringt die Aufgabe in einen anderen Arbeitsbereich, mit demselben Dialog. Bei einer
  abgegebenen Aufgabe geht dabei die Angabe verloren, wohin sie zurückgegeben wird.
- **Aufgabe löschen** löscht die Aufgabe nach einer Frage. Das lässt sich nicht rückgängig machen. Eine Aufgabe, die
  jemand anderes gerade bearbeitet, wird nicht gelöscht.

Welche Knöpfe erscheinen, hängt an der Rolle: Abgeben und Zurückgeben gibt es ab Kommentierer:in, Löschen nur für
Admins. Kopieren erscheint für alle, die in einem anderen Arbeitsbereich die Rolle Admin haben, denn nur dorthin wird
kopiert; Verschieben braucht dazu die Rolle Admin auch hier. Mehrere Aufgaben auf einmal werden über *Weitere Funktionen*
abgegeben, kopiert und verschoben (siehe [Verschieben, kopieren, abgeben, zurückgeben](move-copy-submit.html)).

## Wenn die Eigenschaften nicht laden {#not-loaded}

Steht im Reiter „Die Eigenschaften der Aufgabe konnten nicht geladen werden.“, kam die Antwort des Servers nicht an. Die
Aufgabe lässt sich dann hier nicht ändern. Meist hilft es, die Aufgabe noch einmal zu öffnen oder die Seite neu zu laden.
