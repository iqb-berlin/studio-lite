# Workspace groups and overviews

In the administration, the groups are created, renamed and deleted under *Workspace groups*, and it is set who manages
them. The tabs *Workspaces*, *Units* and *Items* show what there is in the whole studio; nothing is changed there.

## Workspace groups {#groups}

*Workspace groups* lists every group of the studio with *ID*, *Name* and a bin, with their number above. Above the
table stand three symbols:

- The plus (*New workspace group*) asks for the name in *New workspace group*, with at least three and at most 50
  characters. A new group has no admins, no workspaces and no metadata profiles yet.
- The pencil (*Change name*) renames the selected group. Its workspaces and settings remain.
- The cogwheel (*Settings*) opens *Assign metadata profiles* for the selected group: the same selection of metadata
  profiles as in the settings of the group (see [Settings of the workspace group](group-settings.html#profiles)). All
  other settings of the group are changed by its admins in the workspace group administration.

If the name of a group contains "backup", at most five workspaces can be created there (see
[Workspaces of the group](group-workspaces.html#add)).

## Who manages a group {#admins}

When a group is selected, every account of the studio stands on the right under "Access rights for" with its name,
each with its note and a tick. The ticked ones are the admins of the group; they stand at the top. Saving is done with
the round button, and another row discards whatever is not saved.

![Admins of a workspace group](admin-groups.png "A workspace group is selected; its admins are ticked on the right.")

Admins of a group need no rights of the administration. What they do in their group is described in
[Workspace group administration: layout and rights](group-admin.html). The same right can also be given from the
account, under *Users* (see [Administration: accounts and sessions](admin-users.html#group-admins)).

## Deleting a group {#delete}

The bin at the end of a row deletes the group after a question. All its workspaces are deleted with it, with their
units, reviews and roles; the question says how many workspaces and units that is. None of it can be brought back.
Whoever wants to keep workspaces moves them to another group first (see [Workspaces of the
group](group-workspaces.html#move)).

## All workspaces {#workspaces}

*Workspaces* says how many workspaces the studio has. Workspaces are changed in the workspace group administration of
their group.

The symbol at the top downloads the Excel report on the modules, here on every workspace of every group. The file is
called "Workspace report.xlsx" with the date in front; its content is the same as in the workspace group
administration (see [Workspaces of the group](group-workspaces.html#report)).

The table below shows every workspace and which versions of editor, player and schemer its units use. Each workspace has
a row with *ID*, *Name*, *ID (workspace group)* and the pages its settings hide, ordered by workspace group first, then
by name; the ID leads to the overview of the workspace. A workspace without units has a row without numbers. *Search
workspaces* shows only the workspaces whose name, *ID* or *ID (workspace group)* contains the search text; the line
above the table still counts every unit. A click on a column head sorts the workspaces, by a version by the number of
their units. Where there are more versions than the width holds, the table is scrolled sideways. Below the table the
pages are turned, 10, 25 or 100 workspaces each.

*Editor*, *Player* and *Coding* choose the kind of module, *Coding* only when a unit names a schemer. Each version has a
column, from the oldest to the newest, *none* last. Below each version it says whether it is the *newest* installed,
*older* or *not installed* (see [Which version a unit gets](admin-modules.html#versions)). The numbers of the newest
version are shaded teal. Where the player is missing or not installed they are red, for the editor and the schemer
yellow. Units without a schemer are not highlighted, as many units need no coding. A click on a number lists its units,
as on the overview of a workspace, each a link to its properties. Where the installed modules cannot be loaded, the
table lists the workspaces without the columns of the versions; where the workspaces themselves cannot be loaded, only a
message stands there.

## All units {#units}

*Units* lists every unit of the studio: its number (a link to the unit), *Key*, *Name*, the number of the workspace,
for the definition, the properties and the coding scheme each the date of the change and who changed it last, and the
size. Unlike in the workspace group administration, there is no lock and no bin here (see
[Units and items of the group](group-units.html)).

The symbol above the table (*Download units as a CSV file*) downloads the list as a CSV file, called "Units.csv" with
the date in front. It always holds every unit, even if the table is filtered.

## All items {#items}

*Items* lists every item of the studio with *ID*, *UUID*, *ID (unit)*, *ID (variable)*, *ID (variable, read-only)*,
*Note/description*, *Changed on* and *Created on*. An item can be deleted in the workspace group administration (see
[Units and items of the group](group-units.html#items)).
