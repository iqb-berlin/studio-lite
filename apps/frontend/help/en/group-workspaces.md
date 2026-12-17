# Workspaces of the group

Under *Workspaces* in the workspace group administration, the workspaces of the group are created, renamed, moved and
deleted. Here it is also set who works in a workspace, and which workspace is the drop box of another.

## Layout {#layout}

Above the table stands how many units the group contains in all, and above that a bar of symbols. The table has the
columns:

- *ID*: the number of the workspace; a click on it opens it.
- *Name*.
- *Number of units*.
- *Hidden*: the tabs hidden in its settings, or "–".
- *Drop box*: the workspace its units are submitted to, or "–".
- at the far right, a bin for deleting.

![Workspaces of the group](group-workspaces.png "Three workspaces; two submit their units to the third.")

The symbols in the bar, from the left:

| Symbol | Hint | |
|---|---|---|
| Plus | *New workspace* | [Creating](#add) |
| Pencil | *Rename workspace* | [Renaming](#rename) |
| Folder with a star | *Select drop box* | [Drop box](#drop-box) |
| Arrow | *Move workspace* | [To another workspace group](#move) |
| Cogwheel | *Change workspace settings* | [Settings](#settings) |
| Arrow down | *Excel report on modules in workspace(s)* | [Report](#report) |

Except for the plus and the report, the symbols act on the selected workspace; without a selected row they are grey.

## Creating a workspace {#add}

The plus asks for the name in the dialogue *New workspace*, at most 50 characters; a counter below shows how many there
are. *Create* creates it.

A new workspace is empty, and nobody has a role there, not even whoever created it. The roles are given afterwards
([below](#roles)). In its settings, the tab *Supplementary material* is hidden.

In a workspace group whose name contains "backup", in whatever case, at most five workspaces can be created. After that,
the plus opens the hint "The maximum number of workspaces has been reached." instead of the dialogue. Where such a group
has more than five workspaces, for instance because it was only renamed later, the warning "This workspace group has
more than 5 workspaces with … units in total. Please delete workspaces before you create new ones." stands above the
table instead of the number of units.

## Renaming {#rename}

The pencil opens the name of the selected workspace for changing, again with at most 50 characters. Afterwards,
"Workspace renamed" appears at the bottom of the page. Units and roles stay as they are.

## The drop box {#drop-box}

A workspace can have a drop box: another workspace of the same group into which finished units are submitted and from
which they are returned (see [Moving, copying, submitting, returning](move-copy-submit.html#submit)).

The folder with a star opens "Select drop box for …". The options are *No drop box* or one of the other workspaces of
the group. After saving, the name stands in the column *Drop box*. Several workspaces can have the same drop box.

## Moving to another workspace group {#move}

The arrow moves the selected workspace with all its units to another workspace group. In the dialogue *Move workspace*,
the group is selected under *Select workspace group*; only then does *Move* become active. The options are the groups
one also manages oneself; system administrators see all of them. Whoever manages only this one group gets the hint
"There is no other workspace group to move the workspace into." instead of the list, and *Close* closes the dialogue.

Moving changes more than the group; where a group can be selected, the dialogue warns of it:

- All units lose their status. The states belong to the settings of a workspace group (see
  [Settings of the workspace group](group-settings.html#states)).
- Drop boxes between the moved workspace and those remaining are removed. Units submitted there can no longer be
  returned.

Roles and units go along.

## Settings {#settings}

The cogwheel opens the *Workspace settings* of the selected workspace: default modules, metadata profiles and the tabs
of the unit. The dialogue is the same as in the workspace, only here it works without a role of one's own there (see
[Workspace settings](workspace-settings.html)).

## Deleting {#delete}

The bin at the end of a row deletes this workspace; it need not be selected for this. The question names how many
units it contains. All its units, reviews and roles are deleted with it. There is no bin to bring it back from.

## Who works in the workspace {#roles}

When a workspace is selected, every account of the studio stands on the right under "Access rights for" with its name,
each with name and note, and in front of each three buttons for the roles *Commenter*, *Developer* and *Admin*.
Whoever has a role stands at the top. The buttons work as under *Users*, only from the other side: there stand the
workspaces of a person, here the people of a workspace (see
[Workspace group administration: layout and rights](group-admin.html#roles)). Here, too, saving is done with the round
button, and another row discards whatever is not saved.

## Report on the modules {#report}

The arrow down downloads an Excel file on every workspace of the group, whichever row is selected. Its name is
"workspaces.xlsx" with the date in front. For each workspace it holds the name and number of the group and of the
workspace, the last change and the number of units, and for each editor, player and schemer a unit uses, a column with
the number of units using it.
