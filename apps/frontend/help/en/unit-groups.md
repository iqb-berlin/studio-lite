# Unit groups

Unit groups order the list of a workspace: each unit stands in at most one group, and the list shows the groups to be
expanded and collapsed (see [The list](workspace.html#list)). Groups apply only in their own workspace. Moved or
copied, a unit loses its group (see [Moving, copying, submitting, returning](move-copy-submit.html)).

## Managing groups {#manage}

Admins manage the groups under *More functions* → *Unit groups*. Where a unit with unsaved changes is open, the studio
asks first (see [Saving, discarding, leaving](save.html#other-functions)).

![Manage unit groups](unit-groups.png "The dialogue Manage unit groups with a group chosen.")

The groups stand on the left, the units of the workspace on the right:

- The number at a group says how many units it has. A group without units has no number.
- *Search groups* filters the groups by their name.
- As long as no group is chosen, "Select a group or create a new one" stands on the right. A click on a group shows
  the units on the right, with ticks at those in the group.

## Assigning units {#assign}

On the right, ticks are set or removed, with the search and the tick in the header as in every selection (see
[Choosing units](add-delete.html#select)). As soon as something changes, the right side takes on a colour, and *Save*
and *Discard* below become active:

- *Save* puts the chosen units into the group and takes the others out of it: "Group saved". A unit that stood in
  another group before changes over.
- *Discard* restores the ticks as they are saved.

A unit someone else is editing keeps its group; the report *Save group - incomplete* names it (see
[Feedback](add-delete.html#feedback)).

When another group is chosen, a group is created or renamed, or the dialogue is closed with unsaved ticks, the studio
asks: "The changes to the unit group will be discarded." *Close* at the bottom is grey as long as something is unsaved.

## Creating, renaming, deleting {#edit}

Three buttons stand below the list of groups:

- **Plus** (*Add group*) asks in *New unit group* for the *Name of the group*. The new group is chosen afterwards and
  has no units yet.
- **Pencil** (*Rename group*) changes the name of the chosen group, for all its units. Given the name of another group,
  the two become one.
- **Wastebasket** (*Delete group*) deletes the chosen group after the question "The group currently selected, "…", will
  be deleted. All units are kept." Its units stand without a group afterwards.

A name needs at least two characters; otherwise "Could not save the new group" or "Could not rename group" appears.

## A group for one unit {#unit}

A single unit is also given its group in its properties, in the field *Group* (see [Name, status, group,
description](unit-properties.html#settings)). Everyone who may edit the unit can do so; there too, the plus creates a
new group. The dialogue *New unit* chooses a group right away as well (see [A new unit](add-delete.html#new)).
