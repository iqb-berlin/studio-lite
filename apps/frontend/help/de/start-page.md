# Startseite

Die Startseite ist der Ausgangspunkt: Hier wird angemeldet, und von hier aus werden Arbeitsbereiche und Aufgabenfolgen
geöffnet. Das Logo in der Kopfzeile führt von überall hierher zurück.

## Aufbau {#layout}

Was die Startseite zeigt, hängt von der Anmeldung ab:

- **Nicht angemeldet:** die Anmeldung und rechts die Infos zum Studio (siehe
  [Anmelden, Sitzung und Konto](account.html#login)).
- **Angemeldet:** *Arbeitsbereich wählen* und rechts die Infos zum Studio.
- **Angemeldet, mit Aufgabenfolgen:** *Arbeitsbereich wählen* und rechts *Aufgabenfolge starten*. Die Infos zum Studio
  entfallen dann; Impressum und Datenschutz zeigt das i in der Kopfzeile.
- **Über den Link einer Aufgabenfolge angemeldet:** nur *Aufgabenfolge starten* und die Infos zum Studio.

![Startseite](start-page.png "Die Startseite einer Person mit zwei Bereichsgruppen und einer Aufgabenfolge.")

Logo, Farben, den Namen des Studios und den Text in den Infos legt die Systemverwaltung fest. Sie sehen daher in jedem
Studio etwas anders aus.

## Einen Arbeitsbereich öffnen {#workspaces}

Unter *Arbeitsbereich wählen* stehen die Arbeitsbereiche, in denen man eine Rolle hat, in einer Karte je
Bereichsgruppe, alphabetisch geordnet. Ein Klick auf den Namen öffnet den Arbeitsbereich (siehe
[Der Arbeitsbereich](workspace.html)). Welche Rolle man darin hat, zeigt die Startseite nicht (siehe
[Rollen und Rechte](roles.html#own-role)).

Ohne einen solchen Arbeitsbereich steht dort „Für diese Anmeldung wurden keine Arbeitsbereiche gefunden.“ Eine Rolle
vergeben die Admins der Bereichsgruppe.

Nach der Rückkehr aus einem Arbeitsbereich rollt die Seite zu dem Arbeitsbereich, der gerade verlassen wurde, wenn er
sonst außerhalb der Sicht läge.

## Die Bereichsgruppenverwaltung {#group-admin}

Admins einer Bereichsgruppe sehen im Kopf ihrer Karte ein Zahnrad (*Bereichsgruppenverwaltung*). Es öffnet die
Verwaltung der Gruppe (siehe [Bereichsgruppenverwaltung: Aufbau und Rechte](group-admin.html)). Eine Bereichsgruppe, in
der sie selbst keinen Arbeitsbereich haben, steht für sie trotzdem da, nur mit Namen und Zahnrad.

System-Administrator:innen sehen alle Bereichsgruppen mit Zahnrad, aber nur die Arbeitsbereiche, in denen sie eine
Rolle haben.

## Ein Hinweis der Systemverwaltung {#warning}

Die Systemverwaltung kann einen Hinweis für alle setzen, etwa eine angekündigte Wartung. Er steht mit einer Glocke oben
in der Anmeldung und in *Arbeitsbereich wählen*, in der Sprache der Oberfläche. Ist für den Hinweis ein Ende
eingestellt, verschwindet er danach von selbst (siehe
[Einstellungen der Systemverwaltung](admin-settings.html#warning)).

## Infos zum Studio {#app-info}

Der Kasten rechts trägt den Namen des Studios und einen Einleitungstext. Darunter stehen die Version des Studios und
die Anmeldung: „Nicht angemeldet“, „Für Aufgabenfolge angemeldet“ oder „Angemeldet als“ mit dem Namen. Bei Konten der
Systemverwaltung steht dort zusätzlich „Berechtigung zum Ändern von Nutzer:innen-Rechten und Arbeitsbereichen“. Der
Knopf *Impressum/Datenschutz* zeigt Impressum und Datenschutzerklärung.

## Aufgabenfolgen {#reviews}

Unter *Aufgabenfolge starten* stehen die Aufgabenfolgen der Arbeitsbereiche, in denen man eine Rolle hat, je
Bereichsgruppe. Aufgabenfolgen ohne Aufgaben erscheinen nicht. Ein Klick auf den Namen öffnet die Aufgabenfolge.

- Das Symbol im Kopf einer Gruppe wechselt zwischen *Listensicht* (nur die Namen) und *Detailansicht* (dazu Arbeitsbereich
  und Änderungsdatum). Der Hinweis am Symbol nennt die Ansicht, zu der gewechselt wird. Die Wahl gilt bis zum Verlassen
  der Seite.
- Bei mehr als einer Aufgabenfolge lässt sich die Detailansicht über die Spaltenköpfe sortieren.
- Ein Stern mit dem Hinweis *Neu* zeigt eine Aufgabenfolge, die in den letzten drei Tagen geändert wurde. Ob man sie
  schon angesehen hat, spielt dafür keine Rolle.

Wer über den Link einer Aufgabenfolge angemeldet ist, sieht nur diese eine Aufgabenfolge, ohne den Namen der
Bereichsgruppe. Daneben steht der Knopf *Abmelden*. Wie eine Aufgabenfolge durchgesehen wird, beschreibt
[Eine Aufgabenfolge durchsehen](review.html).

## Schneefall {#snowfall}

Die Systemverwaltung kann auf der Startseite Schnee fallen lassen. Abschalten lässt er sich nur dort (siehe
[Einstellungen der Systemverwaltung](admin-settings.html#effects)). Ist im
Betriebssystem eingestellt, Bewegung zu reduzieren, fällt kein Schnee.
