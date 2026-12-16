# Settings of the workspace group

Under *Settings* in the workspace group administration, what applies to every workspace of the group is set: which
metadata profiles they offer, which states a unit can have, by which categories supplementary material is arranged and
which version of a resource package the units get.

## Saving {#save}

The settings stand on cards side by side: *Assign metadata profiles*, *Status configurations*,
*Categories for supplementary material* and, if there is something to choose for it, *Resource packages*. All cards
are saved together with the round button at the bottom right. It becomes active as soon as something has changed and
is locked while saving. Afterwards, "Settings changed" appears at the bottom of the page.

Whoever leaves the page or changes the tab before saving loses the changes; there is no question. If the settings
could not be loaded, "The settings of the workspace group could not be loaded." stands there instead of the cards.

## Metadata profiles {#profiles}

*Assign metadata profiles* lists the profiles the profile registry of the studio names, each with a tick and the
languages in which the profile is complete. The registry is entered by the administration (see
[Settings of the administration](admin-settings.html#profiles-registry)); while it loads, a circle spins.

The ticked profiles are offered by the group to its workspaces. Which of them a workspace uses for units and for items
is set in its settings (see [Workspace settings](workspace-settings.html#profiles)). A profile that is unticked while
a workspace uses it stays set there and is then marked "(not in the workspace group)".

## States {#states}

A status is a marker with a colour and a name that a unit can get in its properties, for instance "In progress" or
"Done" (see [Properties and actions](unit-properties.html#settings)). In the list of units, the colour stands in front
of the unit.

![States of the workspace group](group-settings.png "The card Status configurations with three states.")

- *Add status* adds a new row, yellow and without a name.
- The colour is chosen with the field on the left, the name in the text field beside it. After saving, a change
  applies to every unit with this status.
- The bin asks in *Delete status*. Units with this status need a new one afterwards. Deleting, too, is taken over only
  with saving.

The states belong to the workspace group. When a workspace or a unit is moved to another group, the units lose their
status (see [Workspaces of the group](group-workspaces.html#move) and
[Moving, copying, submitting, returning](move-copy-submit.html#other-group)).

## Categories for supplementary material {#rich-note-tags}

Supplementary material is arranged by categories (see [Supplementary material](rich-notes.html#categories)). The
categories come from vocabularies that stand on the web under an address.

On this card, the group can name vocabularies of its own: *Add vocabulary URL* adds a field, the bin beside it removes
it. The address must begin with `http://` or `https://`. Empty fields are not saved.

If no address stands here, the general categories of the studio apply, which the administration sets (see
[Settings of the administration](admin-settings.html#rich-note-tags)).

## Resource packages {#packages}

Some units need a resource package, for instance GeoGebra. Several versions of a resource package can be installed in
the administration (see [Modules, widgets and resource packages](admin-modules.html#packages)). Only then does the card
*Resource packages* appear, with a selection field for each package name:

- *Always use the default*: the group gets the version the administration marks as the default. In brackets stands
  which one that currently is. If another one is marked there, the group changes along.
- a version under *Fixed version*: the group keeps it, even if the administration marks another default.
