# Roles and rights

What someone can do in the studio depends on two things: on the role in a workspace and on special rights for a
workspace group or for the whole studio. This chapter explains both and how to recognise one's own role.

## The roles in a workspace {#roles}

In every workspace, a person has one of three roles. Each role may do everything the role before it may, and more:

- **Commenter:** read, comment on, copy, export, submit and return units, create reports and print views.
- **Developer:** also create and edit units, and add, change and delete supplementary material.
- **Admin:** also move, delete and import units, create a unit from an existing one, create and delete reviews, manage
  unit groups.

The roles are given by the admins of the workspace group (see [Workspace group administration: layout and
rights](group-admin.html#roles)). There, the table *Access rights of the roles* shows exactly which role may do what:

![Access rights of the roles](roles-table.png "The table Access rights of the roles from the workspace group administration.")

Two notes below the table apply everywhere:

- Units are copied and moved only to workspaces in which one has the Admin role.
- Editor, player and schemer implement the rights according to their own needs.

## Read-only {#write-protected}

Commenters change no unit. For them, the bar above the list of units shows *Read-only* with a lock, even when no unit is
open. They have no *Edit* button, and *New unit* below the list is greyed out. Reading and commenting work as for
everyone else.

Developers and admins also open a unit for reading first. The bar then shows *Read only*, and changes are made after
*Edit* (see [Edit lock](unit-lock.html)).

## Recognising one's own role {#own-role}

The studio does not show one's own role as a word anywhere, not on the home page either. It can be recognised by the bar
and by the buttons below the list of units:

- *Read-only* in the bar: commenter.
- *Edit* in the bar as soon as a unit is open, and the plus below the list creates a new unit straight away: developer.
- The plus opens a menu (*New unit*, *New from an existing unit*, *Import unit(s)*), *Delete unit(s)* is active, and
  *More functions* contains *Unit groups*, *Reviews* and *Move*: admin.

Who has access to the workspace is shown under *More functions* › *Users*. The list gives the name, the email address
(where shared) and the note, but no roles. It has three parts:

- the accounts with a role in the workspace; where there are none, it says "No users with regular read and write
  rights are assigned.";
- the admins of the workspace group: they are the people to ask for another role;
- the system administration, which helps with special problems.

Admins of the workspace group and accounts of the administration stand only in their own part, even if they have a
role.

## Admins of the workspace group {#group-admins}

The admins of a workspace group manage it: they give the roles in its workspaces, create workspaces and change the
settings of the group. On the home page, a cogwheel (*Workspace group administration*) stands for this in the head of
the card of their workspace group; its layout is described in
[Workspace group administration: layout and rights](group-admin.html).

The right to manage a workspace group is not a role in its workspaces. To work in a workspace of the group themselves,
the admins of the group need a role there too. They can give it to themselves in the workspace group administration (see
[Working in a workspace oneself](group-admin.html#own-role)).
Where they have the Admin role, *More functions* also offers them *Settings*, the settings of the workspace (see
[Workspace settings](workspace-settings.html)).

## Administration {#administration}

Accounts with the rights of the administration (system administrators) manage the whole studio: accounts, workspace
groups and their admins, modules and the settings (see [Administration: accounts and sessions](admin-users.html)).
They see the tool *Administration* in the header, all workspace
groups on the home page and, in the information on the login, "Permission to change user rights and workspaces".

They may manage every workspace group. In a workspace in which they have no role, they work with the rights of
commenters; the bar then shows *Read-only*. The home page lists only the workspaces in which they have a role.

## Three meanings of "admin" {#admin-meanings}

The word stands for three different rights in the studio:

- the **Admin role** in a workspace (above);
- **admin of the workspace group**: the right to manage a workspace group;
- **Admin rights** in the lists of accounts: the rights of the administration.

The three are not connected. Whoever has one of them does not have the others as well.

## No access {#no-access}

When a link leads into a workspace in which one has no role, the message "You do not have permission for this action."
appears at the top, and briefly "Could not load data for the workspace" at the bottom. Logging in again with the same
account changes nothing; a role is given by the admins of the workspace group. An administration without the right to
it leads to the home page without a message.
