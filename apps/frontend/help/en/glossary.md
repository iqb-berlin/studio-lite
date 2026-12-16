# Glossary

The words of the studio are explained here in short, ordered by topic, each with the chapter that says more about it.
Words that stand for different things in the studio are put together at the end.

## How the work is arranged {#structure}

- **Drop box:** a workspace of the same workspace group that finished units are submitted to and returned from. The
  admins of the workspace group set it for each workspace (see [Submitting](move-copy-submit.html#submit) and
  [The drop box](group-workspaces.html#drop-box)).
- **Key:** the identifier of a unit, unique in the workspace. The unit stands under it in the list, and the testcenter
  knows it by it (see [Properties and actions](unit-properties.html#key)).
- **Review:** units in an order that others look through and comment on, with an account or through a link (see
  [Creating and sharing reviews](reviews.html)).
- **Status:** a marker with a colour and a name, such as "In progress". Which ones there are is set by the admins of
  the workspace group (see [Settings of the workspace group](group-settings.html#states)).
- **Unit:** what is shown in the test later, with its content, coding scheme, metadata, comments and supplementary
  material (see [The workspace](workspace.html)).
- **Unit group:** structures the list of units of a workspace; a unit belongs to one group at most (see
  [Unit groups](unit-groups.html)).
- **Workspace:** holds the units. Who works in it and with which role is set by the admins of the workspace group (see
  [The studio at a glance](overview.html#structure)).
- **Workspace group:** brings together the workspaces of a project or team. The administration creates it and appoints
  its admins (see [Workspace groups and overviews](admin-groups.html)).

## The unit {#unit}

- **Coding scheme:** sets how the responses become codes and points. It is made in the *Coding* tab with the schemer
  (see [Editor, preview and coding](modules.html#coding)).
- **Dependencies:** resource packages, widgets, files and services that the content of a unit needs, by its own
  account, to be played or edited (see [Technical validation](unit-check.html#content)).
- **Error, warning, hint:** the three levels of the technical validation: fix, check, note (see
  [Error, warning, hint](unit-check.html#levels)).
- **Item:** the part of a unit that is evaluated on its own, mostly a response. It links a variable to metadata of its
  own (see [Metadata and items](metadata.html#add-item)).
- **Metadata profile:** a list of fields, such as the key idea or the time to work on a unit, often with a vocabulary
  for the values. The workspace sets one profile for units and one for items (see
  [Metadata and items](metadata.html#profiles)).
- **Outdated:** a section of the properties with fields of earlier versions of the studio, for reading only (see
  [Properties and actions](unit-properties.html#deprecated)).
- **P, R, F:** what the player reports in the preview: completeness of the presentation, completeness of the required
  responses, player focus (see [Preview](modules.html#preview)).
- **Page display:** how the player shows several pages of a unit: *Page by page*, *Buttons*, *Scrolling* or *Snap
  scrolling* (see [Preview](modules.html#preview)).
- **Supplementary material:** texts and links for the unit, ordered by categories. In a new workspace, its tab is hidden
  (see [Supplementary material](rich-notes.html)).
- **Tabs:** the views of an open unit: *Properties*, *Metadata*, *Editor*, *Preview*, *Coding*, *Comments*,
  *Supplementary material* (see [The tabs](workspace.html#tabs)).
- **Technical validation:** the card that checks a unit for errors, such as missing modules or doubled variable IDs (see
  [Technical validation](unit-check.html)).
- **Variable:** a value a unit collects. *Base variables* come from the editor, *derived variables* are made from others
  in the coding scheme (see [Doubled variable IDs](unit-check.html#variable-ids)).
- **Visible tabs:** the tabs that are shown in a workspace (see [Workspace settings](workspace-settings.html#tabs)).

## Modules and resource packages {#modules}

- **Default, fixed version:** One of the versions of a resource package is the default. A workspace group follows the
  default or chooses a fixed version (see [Settings of the workspace group](group-settings.html#packages)).
- **Editor:** the Verona module the content of a unit is designed with, in the *Editor* tab (see
  [Editor, preview and coding](modules.html#editor)).
- **Player:** the Verona module that plays a unit as test takers see it: in the *Preview*, in a review and in the
  testcenter (see [The studio at a glance](overview.html#modules)).
- **Resource package:** a ZIP file that units load, such as GeoGebra. Units name it by its package name; there can be
  several versions of one name (see [Modules, widgets and resource packages](admin-modules.html#packages)).
- **Schemer:** the Verona module the coding scheme is edited with, in the *Coding* tab. Some messages call it the
  "editor for the coding scheme" (see [Editor, preview and coding](modules.html#coding)).
- **Stable, pre-release:** A version with an addition after its number, such as `2.5.0-beta`, is a pre-release; the
  others count as stable (see [Stable modules only](workspace-settings.html#stable)).
- **Verona modules:** programs of their own, built to the Verona specifications, that run in the studio: editor,
  player, schemer and widgets. The administration installs them (see [The studio at a glance](overview.html#modules)).
- **Widget:** a tool that a player calls during a unit, such as a calculator (see
  [Widgets and runtime errors](modules.html#widgets)).

## Editing and session {#editing}

- **Edit:** locks a unit, so that only one person changes it. A unit opens for reading first (see
  [Edit lock](unit-lock.html)).
- **Orphaned session:** a session without a valid login that only remains in the database (see
  [Orphaned sessions](admin-users.html#orphaned)).
- **Read only:** stands in the bar above the list of units as long as a unit is not being edited (see
  [Edit lock](unit-lock.html#read-only)).
- **Read-only:** stands there for commenters, who change no unit (see [Roles and rights](roles.html#write-protected)).
- **Revoking an editing:** the admins of the workspace group lift the lock of another person (see
  [Revoking an editing](group-units.html#revoke)).
- **Session:** a login in a browser. *Active* means work was done there in the last 30 minutes, *passive* that it
  carries on without input, for up to seven days (see [The session](account.html#session)).

## Roles and administration {#roles}

- **Admin, developer, commenter:** the three roles in a workspace. Each may do everything the role before it may, and
  more (see [The roles in a workspace](roles.html#roles)).
- **Administration:** manages the whole studio: accounts, workspace groups, modules, resource packages and settings
  (see [Administration](roles.html#administration)).
- **Admins of the workspace group:** manage a workspace group, its workspaces and roles (see
  [Admins of the workspace group](roles.html#group-admins)).
- **Profile:** the menu of one's own account behind the account symbol in the header (see
  [The menu of the account](account.html#user-menu)).
- **Studio account:** a login with a login name and a password. Whoever comes through the link of a review has none and
  cannot vote, for instance (see [Agreeing and disagreeing](comments.html#votes)).
- **Workspace group administration:** the page on which the admins of a workspace group manage it (see
  [Workspace group administration: layout and rights](group-admin.html)).

## Comments and reviews {#reviews}

- **Hide:** hides a comment for everybody; *Ignore visibility settings* in the filter shows it again (see
  [Hiding and filtering](comments.html#filter)).
- **Looking through a review:** the page on which a review is looked through (see
  [Looking through a review](review.html)).
- **More information:** in a review, the area beside the unit, with its key and name and, depending on the review,
  its description and metadata, for instance (see [Additional information](review.html#info)).
- **Vote:** agreeing or disagreeing with a comment, with the thumbs. *Controversial* means there are both (see
  [Agreeing and disagreeing](comments.html#votes)).

## Testcenter, export and coding {#testcenter}

- **Booklet:** sets in the testcenter which units are shown in which order and display. The export creates it with the
  logins; its settings are called *Booklet settings* (see [Booklet and procedure](export.html#booklet)).
- **Codebook:** a document with the variables and codes of the chosen units (see [Codebook](reports.html#codebook)).
- **Coding box:** a program of the IQB in which the responses from the testcenter are coded by the coding scheme. The
  studio does not name it anywhere (see [Testcenter and coding box](overview.html#testcenter)).
- **Coding report:** an overview of the coding of all units of a workspace, under *Reports* with *Coding* (see
  [Coding](reports.html#coding)).
- **Login:** in the export, an access to the testcenter, for review, monitoring or testing; the studio generates login
  names and passwords (see [Logins](export.html#logins)).
- **Missings profile:** which codes stand for missing responses. The administration enters it, the codebook names it
  (see [Missings profile](admin-settings.html#missings)).
- **Testcenter:** the program of the IQB in which the tests are run. For this, the units are exported (see
  [Export for the testcenter](export.html)).
- **Testtakers file:** the file with the logins for the testcenter (see [Logins](export.html#logins)).

## One word, several meanings {#ambiguous}

- **Access rights:** in the workspace group administration, the roles in the workspaces; in the administration, the
  right to manage a workspace group.
- **Admin:** the role in a workspace, the right to manage a workspace group, and the rights of the administration. The
  three are not connected (see [Three meanings of "admin"](roles.html#admin-meanings)).
- **Editor:** the module in the *Editor* tab; in messages on the coding scheme also the schemer, as the "editor for the
  coding scheme".
- **Group:** the workspace group, the unit group in a workspace, and in the export the test group of the testcenter. In
  printing and in the properties, "group" means the unit group.
- **Password:** that of one's own account, that of a review for access through its link, and the passwords of the
  logins that the export generates for the testcenter.
- **Preview:** the tab in which the player plays the unit, and the *Print preview*, in which units are put together for
  printing.
- **Read only and read-only:** *Read only* says a unit is open for reading; *Read-only* says the role changes no unit.
- **Review:** both the units put together and looking through them. The German interface has two words for it.
- **Status:** the status of a unit; in the preview, what P, R and F show; in the coding result, the state of the coding
  for each variable.
- **Tab:** a tab of the browser, and a view of the unit in the studio. The German interface has two words for it.
