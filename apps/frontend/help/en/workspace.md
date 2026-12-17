# The workspace

The units are worked on in the workspace. The list of units stands on the left, the open unit with its tabs on the
right. The header names the workspace group and the workspace.

![Workspace](workspace.png "A workspace with two unit groups and an open unit.")

## Layout {#layout}

- **At the top left** stands the bar. It says whether a unit is open and whether it can be edited, and carries the
  buttons for editing and saving (see [The bar](#bar)).
- **Below it** stands the list of units, with a search and groups (see [The list](#list)).
- **At the bottom left** stand three buttons: add units, delete units and *More functions* (see
  [The buttons below the list](#buttons)).
- **On the right** stand the tabs of the open unit. While no unit is open, they are grey.

The line between the list and the tabs can be dragged to make the list wider or narrower. The width holds until the page
is reloaded. In a very narrow list, the buttons of the bar lose their labels.

## Opening a unit {#open-unit}

A click on a row of the list opens the unit, in the tab selected last; if that tab is hidden, the properties open. The
row is highlighted.

A unit opens for reading. Changes are made only after *Edit* (see [Edit lock](unit-lock.html)). If changes to the unit
open so far are unsaved, the studio asks first (see [Saving, discarding, leaving](save.html#leave)).

## The list {#list}

- **Search:** the field *Search units* searches in the key and the name, not in the name of the group. The ✕ empties it
  again.
- **Sorting:** a click on the column header *Key* or *Name* sorts by it, a second click reverses the direction. At first
  the list is sorted by key. The sorting applies within every group; the groups themselves stand in alphabetical order.
- **Groups:** unit groups are expanded and collapsed with the arrow at their name, all at once with the arrow above the
  list. A collapsed group shows the number of its units. Units without a group stand in a group without a name. As soon
  as there are groups, the number of groups and units stands above the list.
- **Reloading:** what others create or change appears only after a click on the two arrows above the list (*Refresh
  unit list*). Only the locks update by themselves, every minute (see [Signs in the list](#markers)).

## Signs in the list {#markers}

Up to four signs stand before the key. What they mean is also given by the hint shown when the mouse points at them.

- **Dot on the far left** (*New comments*): someone else has commented since one last saw the comments of the unit. It
  disappears as soon as one looks at them. For a unit one has never opened, it does not appear.
- **Triangle:** pointing up (*Submitted unit*), it stands in a drop box: the unit was submitted here from another
  workspace. Pointing down (*Returned unit*), it stands in the workspace the unit was returned to from the drop box (see
  [Submitting](move-copy-submit.html#submit)).
- **Coloured square:** the status of the unit. Which statuses exist and which colour they have is set by the admins of
  the workspace group.
- **Lock:** someone else is editing the unit, for instance "Mara Klein has been editing this unit since …". The sign
  can lag behind by up to a minute. What is being edited in this browser is not marked.

## The tabs {#tabs}

An open unit has up to seven tabs:

- *Properties* (see [Properties and actions](unit-properties.html)), with the
  [technical validation](unit-check.html);
- *Metadata* (see [Metadata and items](metadata.html));
- *Editor*, *Preview* and *Coding*, where the schemer works (see [Editor, preview and coding](modules.html));
- *Comments* (see [Comments](comments.html));
- *Supplementary material* (see [Supplementary material](rich-notes.html)).

The selected tab stays selected when another unit is opened. The help button in the header opens the chapter on the
selected tab.

If a tab is missing, it is hidden in the [settings of the workspace](workspace-settings.html#tabs) under *Visible
tabs*. The properties cannot be hidden.
New workspaces hide *Supplementary material*. This is set by the admins of the workspace group.

## Pinning a tab {#pinned}

The pin at a tab pins it on the right as a third column; this way, two tabs stand side by side, *Editor* and *Preview*
for instance. The properties have no pin. The ✕ in the third column releases the tab again.

![Pinned tab](pinned.png "Comments as a pinned tab next to the properties.")

The pinned tab stays when another unit is opened. Next to the editor, a pinned preview shows changes straight away,
unsaved ones as well. The line before the third column can be dragged. If the pinned tab is hidden in the settings, it
is unpinned when another unit is opened or the page is reloaded.

## The bar {#bar}

The bar above the list shows what can be done with the open unit:

- *No unit open*.
- *Read only* with the button *Edit*: the unit is open for reading.
- *Read-only*: one's own role allows no changes (see [Reading and commenting](#commenting)).
- *In another tab*: the unit is being edited in another tab of this browser.
- *Discard*, *Save* and the lock *Stop editing*: the unit is being edited (see [Saving, discarding,
  leaving](save.html)).
- "… being edited" without an open unit: a unit is still being edited by oneself, after closing a tab for instance. A
  click opens it.

## The buttons below the list {#buttons}

- The **plus** adds units. For developers, it creates a new unit straight away; for admins, it opens a menu that also
  offers *New from an existing unit* and *Import unit(s)* (see [Adding, importing, deleting units](add-delete.html)).
- The **wastebasket** deletes units. It is active for admins only (see [Deleting](add-delete.html#delete)).
- **More functions** opens a menu with everything that concerns several units or the whole workspace.

![More functions](more-functions.png "The menu More functions as the Admin role sees it.")

Depending on the role, the menu contains:

- *Settings*: the settings of the workspace, for admins of the workspace group with the Admin role (see [Workspace
  settings](workspace-settings.html));
- *Unit groups* (see [Unit groups](unit-groups.html)) and *Reviews* (see [Creating and sharing reviews](reviews.html)),
  for admins;
- *Users*: who has access to the workspace;
- *Export*: downloading units as a file, for the testcenter for instance (see [Export for the testcenter](export.html));
- *Reports* with *Metadata*, *Coding* and *Codebook* (see [Reports](reports.html));
- *Print preview* (see [Printing](print.html));
- *Move* (for admins) and *Copy* to other workspaces, *Submit* and *Return* for the drop box (see [Moving, copying,
  submitting, returning](move-copy-submit.html)).

Entries the role may not use are missing. *Submit* is grey when no drop box is set for the workspace, *Return* when no
submitted unit is there.

## A unit through a link {#link}

The address in the browser leads exactly to the open unit and the selected tab. It can be copied and passed on; there is
no button of its own for this. Whoever opens the link needs a role in the workspace (see
[Roles and rights](roles.html#no-access)). If the tab is hidden there, the properties open. If the unit no longer
exists, "Data/object not found." appears at the top.

## An empty workspace {#empty}

A new workspace has no units yet: the list is empty, and the bar shows *No unit open*.

![Empty workspace](empty-workspace.png "A workspace without units.")

The first unit is created with the plus below the list. A new unit is being edited straight away (see
[Edit lock](unit-lock.html#new-unit)). Units from another studio are taken over with *Import unit(s)*, which admins find
in the menu of the plus (see [Importing](add-delete.html#import)).

While the workspace is empty, *Export* reports "This workspace contains no units."; *Print preview* and the three
reports do nothing.

## Reading and commenting {#commenting}

Whoever has the Commenter role in the workspace changes no unit; the bar shows *Read-only*. Everything else is open:

- Every unit can be opened, and every tab can be looked at: the content in the editor, the preview, the coding, the
  properties and the metadata.
- Comments are written in the tab *Comments* (see [Comments](comments.html)). The dot *New comments* in the list shows
  where others have commented since.
- *More functions* offers *Users*, *Export*, *Reports*, *Print preview*, *Copy*, and *Submit* and *Return*.

What else commenters may do is described in [Roles and rights](roles.html#roles).
