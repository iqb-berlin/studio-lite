# The studio at a glance

The units for tests are made in the studio: they are designed, coded, commented on, reviewed and in the end exported
for the testcenter. This chapter explains how the studio is structured, which programs work in it and how the header
and the dialogues are used. The words of the studio are explained in [Glossary](glossary.html); what leads through
several chapters stands step by step in [Workflows](workflows.html).

## Workspace groups, workspaces, units {#structure}

The work is arranged in three levels:

- A **workspace group** brings together the workspaces of a project or team, a subject for instance. The administration
  creates workspace groups and appoints their admins (see [Workspace groups and overviews](admin-groups.html)).
- A **workspace** holds the units. Who works in a workspace and with which rights is set by the admins of the workspace
  group (see [Roles and rights](roles.html) and
  [Workspace group administration: layout and rights](group-admin.html)).
- A **unit** is what is shown in the test later: its content, coding, metadata, comments and supplementary material
  belong to it.

Within a workspace there are three more ways of ordering:

- **Unit groups** structure the list of units. A unit belongs to one group at most.
- A **review** puts units together in an order, so that others look through them and comment on them. People with an
  account open it from the home page, others through a link and a password (see [Creating and sharing
  reviews](reviews.html)).
- The **drop box** is another workspace that finished units are submitted to. Submitted units leave the workspace and
  can be returned from there. Which workspace that is, the admins of the workspace group decide.

## Verona modules {#modules}

What a unit shows and how it behaves is not controlled by the studio itself but by Verona modules. These are programs
of their own, built to the Verona specifications and shown in the studio:

- With the **editor**, the content of the unit is designed, in the *Editor* tab.
- The **player** plays the unit as test takers see it: in the *Preview* tab, in reviews and later in the testcenter.
- With the **schemer**, the coding scheme is edited, in the *Coding* tab.
- **Widgets** are tools that a player calls up during a unit.

Every module brings its own interface. How it is used is described by the help of the module; in the help window it is
selected with *Module* (see [Help on the modules](index.html#module-help)).

The modules are installed by the administration (see [Modules, widgets and resource packages](admin-modules.html)).
Several versions of a module can be installed. A version with an
addition after its number, such as `2.5.0-beta`, is a pre-release; the others count as stable. Which modules a unit uses
is stated in its properties.

## Testcenter and coding box {#testcenter}

Two more programs of the IQB work together with the studio without being part of it:

- Tests are run in the **testcenter**. For this, the units are exported from the studio, with the players if wanted and
  with what the testcenter needs for booklets and logins. Some checks in the studio name a version of the testcenter,
  such as "from version 19": older versions still accept some things that newer ones refuse.
- In the **coding box**, the responses collected by the testcenter are coded, following the coding scheme made in the
  studio in the *Coding* tab. The studio itself does not mention the coding box anywhere.

## The header {#header}

The header stands above every page of the studio. Its buttons are icons; their names are shown by the hint that appears
when the mouse points at them.

![Header](header.png "The header, logged in with an account of the administration.")

- The **logo** leads to the home page.
- Next to it stand the name of the studio, which the administration sets, and the title of the page.
- The **question mark** (*Help*) opens and closes this help, before the login as well. It opens at the chapter that fits
  the page shown. In the help opened in a tab of its own it is missing: there the help itself is the page.
- The **i** (*Legal notice/privacy*) shows the legal notice and the privacy policy. A second click leads back to the
  home page.
- The **tool** (*Administration*) appears only for accounts with the rights of the administration (see
  [Administration: accounts and sessions](admin-users.html)).
- With the **language icon** (*Select language*), the language of the interface is changed (see
  [Logging in, session and account](account.html#language)).
- The **account icon** (*Profile*) opens the menu of one's own account.

While what a button opens is open, its icon is underlined. Before the login, in a review and after a login through the
link of a review, the header shows only help and language beside the logo.

Below the header runs a narrow bar. It shows how long the session still lasts (see
[Logging in, session and account](account.html#session)). Below it, a band with a notice about a unit appears when
needed, for instance when the unit is open for reading only (see [Edit lock](unit-lock.html#read-only)).

## Dialogues and waiting {#dialogs}

Many functions open a dialogue above the page. A dialogue is answered with its buttons. Esc or a click beside the
dialogue closes it as if *Cancel* had been clicked: nothing happens. Where a dialogue only asks for a name, such as for
a new workspace or a new review, Enter in the field acts like the button below it, once that button is active.

Exceptions:

- *Manage reviews* and *Manage unit groups* ask before they close when something in them is still unsaved.
- The question after 30 minutes without input is closed neither by Esc nor by a click beside it (see
  [Edit lock](unit-lock.html#inactive)).

While the studio waits for the server, a circle turns in the middle of the page. When files are uploaded, the progress
stands below it, as a percentage or as the amount transferred.
