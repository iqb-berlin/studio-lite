# Units and items of the group

The tabs *Units* and *Items* of the workspace group administration list everything in the workspaces of the group in
one table. Here the admins of the group see who is editing which unit, and can revoke an editing, delete a unit or an
item.

## The units of the group {#units}

Above the table stands how many units the group contains, below it the field *Search term*. A row shows for each unit:

- *ID*: the number of the unit; a click on it opens it in its workspace;
- *Key* and *Name*;
- *Being edited*: a lock, while somebody is editing the unit ([below](#locks));
- *ID (workspace)*, a link to the workspace, and *Workspace name*;
- for the definition, the properties and the coding scheme each, the date of the change and who changed it last;
- *Size (definition)*, or "-" if the unit has no definition yet;
- at the far right, a bin ([below](#delete)).

The table is paged in pages of 10, 50 or 100 rows. A click on a column header sorts by the column.

Opening a unit takes a role in its workspace (see
[Workspace group administration: layout and rights](group-admin.html#own-role)).

## Who is editing {#locks}

A lock under *Being edited* shows that the unit is being edited. The hint on the lock names who has been editing since
when, or "You have been editing this unit … since …", in this or in another browser. Sorted by this column, the oldest
editings stand at the top. While the tab can be seen, the column is loaded again every minute.

![Workspace group administration with a lock](group-admin-locks.png "Under Units: the lock on a unit that is being edited.")

## Revoking an editing {#revoke}

A click on the lock asks in *Revoke editing*. The question says who is editing and that unsaved changes can then no
longer be saved. *Revoke* ends the editing. Whoever was editing sees a band about it within a minute (see
[Edit lock](unit-lock.html#revoke)).

If the editing has changed in the meantime, for instance because the person stopped themselves, the studio says so and
shows the current state.

## Deleting a unit {#delete}

The bin deletes the unit after a question ("Delete unit …?"). While the unit is being edited, it is grey, and its hint
says that the editing has to be revoked through the lock first. Deleted units cannot be brought back.

## Items {#items}

*Items* lists every item of the units of the group (see [Metadata and items](metadata.html)), with their number above.
The columns are *ID*, *UUID*, *ID (variable)*, *ID (variable, read-only)*, *Note/description*, the number, key and
name of the unit, the number and name of the workspace, *Changed on* and *Created on*. The numbers of the unit and of
the workspace are links.

The bin at the end of a row deletes the item after a question with its UUID. While its unit is being edited, the item
cannot be deleted; unlike with the units, the table does not show this beforehand.
