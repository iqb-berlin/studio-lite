# Workspace group administration: layout and rights

In the workspace group administration, the admins of a workspace group set the group up: they give the roles in its
workspaces, create workspaces and change the settings of the group. This chapter describes the layout of the
administration and the roles; the other tabs have chapters of their own.

## The way in {#open}

On the home page, a cogwheel (*Workspace group administration*) stands in the head of the card of a workspace group if
one manages it (see [Home page](start-page.html#group-admin)). Who has the right to, is set by the administration;
system administrators manage every workspace group (see [Roles and rights](roles.html#group-admins)).

The page carries the title "Workspace group:" with the name of the group. Below it stand five tabs:

- *Users*: the roles of each person, in this chapter;
- *Workspaces*: creating, renaming, moving and deleting them, and the roles of each workspace (see
  [Workspaces of the group](group-workspaces.html));
- *Units* and *Items*: everything in the workspaces of the group (see [Units and items of the group](group-units.html));
- *Settings*: metadata profiles, status, categories for supplementary material and resource packages (see
  [Settings of the workspace group](group-settings.html)).

The administration opens on *Users*.

## Lists and tables {#tables}

Every tab shows a table, with a line on the number of entries above it. The field *Search term* filters the rows; a
click on a column header sorts by the column. The tables *Units* and *Items* are paged; the others show all rows one
below the other. The filter applies only while the tab is open.

Under *Users* and *Workspaces*, a row is selected with a click; a second click on the same row clears the selection.
The roles for the selected row then stand to the right of the list.

When the tab is changed, whatever was not saved there is lost; there is no question.

## Finding people {#users}

*Users* lists every account of the studio, not only those who already work in the group. The columns are
*Login name*, *Name*, *Admin rights*, *Email* and *Note*. The search looks in the login name, first and last name, email
address and note; *Name* sorts by the last name.

A tick under *Admin rights* marks accounts of the administration. The admins of the workspace group are not marked in
it, and the column has nothing to do with the Admin role in a workspace (see
[Three meanings of "admin"](roles.html#admin-meanings)).

Accounts are created, changed and deleted by the administration only (see
[Administration: accounts and sessions](admin-users.html)).

## Giving roles {#roles}

When a person is selected, every workspace of the group stands on the right under "Access rights for" with their login
name. In front of each stand three buttons, one for each role: *Commenter*, *Developer* and *Admin*. Which role a
button stands for is shown by the symbols above and by the hint on the button.

![Roles of a person](group-admin.png "A person is selected under Users; their roles in the workspaces of the group stand on the right.")

- Workspaces in which the person has a role stand at the top, above a line; the others follow below it.
- Another button changes the role.
- A click on the button of the role already selected takes the role away. Without a role, the person has no access to
  the workspace. There is no button of its own for removing.

All this is taken over only with the round save button at the top right; it becomes active as soon as something has
changed. Afterwards, "Access rights changed" appears at the bottom of the page. While the rights are loading, the
buttons are locked. If they could not be loaded, "The access rights could not be loaded." stands there, and nothing is
saved.

The same roles can also be given from the other side: under *Workspaces*, for each workspace with all accounts (see
[Workspaces of the group](group-workspaces.html#roles)).

## Unsaved roles {#unsaved}

If another person is selected before saving, the administration loads their roles, and the changes are discarded. The
hint "Access rights not saved." appears only afterwards; they cannot be brought back. Changing the tab discards them
without a hint.

## What each role may do {#roles-table}

Above the buttons stands a question mark (*Access rights of the roles*). It opens the table that shows for each role
what it may do (see [Roles and rights](roles.html#roles)). The question mark appears as soon as workspaces stand on the
right.

![Access rights of the roles](roles-table.png "The table Access rights of the roles.")

## Working in a workspace oneself {#own-role}

The right to manage a workspace group is not a role in its workspaces. Whoever wants to see or edit units in a
workspace of the group themselves gives themselves a role here, as to any other person: select their own account, set
the role, save. Afterwards, the workspace stands on the home page.

System administrators work in workspaces without a role with the rights of commenters. They, too, give themselves a
role to create or edit units there.
