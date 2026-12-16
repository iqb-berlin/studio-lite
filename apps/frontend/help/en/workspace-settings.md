# Workspace settings

The settings of a workspace apply to all units in it and to everyone who works in it: which modules new units get,
which metadata profiles apply and which tabs are shown.

## Who changes them {#who}

The settings are changed by the admins of the workspace group, in two ways:

- in the workspace, under *More functions* with *Settings*. The entry is there only where one is admin of the workspace
  group and has the Admin role in the workspace at the same time (see [Roles and rights](roles.html)).
- in the workspace group administration, with *Change workspace settings* for the workspace selected. This works
  without a role in the workspace as well (see [Workspaces of the group](group-workspaces.html#settings)).

Both ways open the same dialogue *Workspace settings*. On the left stand the *Verona modules*, on the right the
*Metadata* and the *Visible tabs*.

![Workspace settings](workspace-settings.png "The dialogue with default modules, a unit profile and the supplementary material hidden.")

*Save* takes the settings over, *Cancel* leaves everything as it was. In the workspace, "Settings saved" appears after
saving; while the settings are being saved, *Settings* is grey in the menu.

## Default modules {#modules}

*Default editor*, *Default player* and *Default schemer* set the modules with which a new, empty unit is created. Units
that exist already, or are imported or copied, keep their modules; they are changed in the properties of the unit (see
[Properties and actions](unit-properties.html)).

The selection shows the newest version of each module first, *Show all versions* the older ones as well. A module
saved already stays selectable, even where it is no longer among the newest. In the properties of a unit, the default
module is marked *(default)*.

## Stable modules only {#stable}

With the tick *Only offer modules marked as "stable" (no beta versions).*, the selection fields offer no pre-release
versions: here in the dialogue and in the properties of the units. In a new workspace it is set.

## Metadata profiles {#profiles}

*Unit profile* and *Item profile* set the profiles by which the metadata of the units and their items are recorded (see
[Metadata and items](metadata.html)).

- The profiles of the workspace group are offered. Which ones these are, the admins of the workspace group set in its
  settings (see [Settings of the workspace group](group-settings.html#profiles)). Where the group has none, "The
  workspace group has no unit profiles." or "The workspace group has no item profiles." appears.
- The empty entry means: no profile.
- In brackets after a profile stand the languages it is complete in.
- A saved profile the workspace group no longer offers is marked "(not in the workspace group)".

Where another profile is saved, the open unit is left first and the workspace is loaded anew. Where something in the
unit is unsaved, the question comes as when leaving it; where that is cancelled, the settings stay unsaved.

## Showing and hiding tabs {#tabs}

Under *Visible tabs* stands a tick for each tab of the unit: *Metadata*, *Editor*, *Preview*, *Coding*, *Comments* and
*Supplementary material*. A tick set means the tab is shown. The *Properties* cannot be hidden.

- In a new workspace, only *Supplementary material* is hidden.
- A hidden tab is missing for everyone. Whoever calls it up by its address ends up in the *Properties*.
- Where *Coding* is hidden, the coding report lacks the units without coding (see [Reports](reports.html)).
