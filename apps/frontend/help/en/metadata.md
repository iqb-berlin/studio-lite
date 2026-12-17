# Metadata and items

The tab *Metadata* describes what a unit is and what it measures: on the left the metadata of the unit as a whole, on
the right its items. Which fields there are is set by the metadata profiles assigned to the workspace.

## Layout {#layout}

- **On the left** is the card *Metadata (unit)* with the form of the profile for units.
- **On the right** is the card *Metadata (items)* with the list of items and the form of the profile for items.

Every role can read the metadata. They are changed only after *Edit* (see [Edit lock](unit-lock.html)) and saved with
*Save* in the bar, together with the other tabs (see [Saving, discarding, leaving](save.html)). Until the profile and the
variables of the unit have loaded, a circle spins in the cards.

## Profiles {#profiles}

A metadata profile is a list of fields, such as key idea, level of demand or time on task, often with a vocabulary the
values are selected from. Which profile applies to units and which to items is set in the [settings of the
workspace](workspace-settings.html#profiles); without a profile it says "No profile assigned."

If the unit has values from a profile that is not (or no longer) assigned to the workspace, after the profile was
changed or from another workspace, say, *Unused profiles* with their number stands above the form. A click opens the
list. These values stay stored but are neither shown nor edited. The technical validation names the profiles as well
(see [Technical validation](unit-check.html#info)).

## Metadata of the unit {#unit}

The form shows the fields of the profile. Terms from a vocabulary appear in the language of the interface if the profile
supplies them in that language. If a vocabulary cannot be loaded, the field says "Vocabulary could not be loaded.".
Required fields are marked; a value that does not fit is reported as invalid.

## Adding items {#add-item}

An item is the part of a unit that is evaluated on its own, mostly a response to a question. It links a variable of the
unit with metadata of its own.

- *Add item* below the list adds an item.
- If there are items already, the dialogue *Create item* asks whether the new item is to take over the profile values of
  an existing one (*Copy content from*). ID, variable and note are not taken over. *Item without profile metadata*
  starts empty.

## Editing an item {#item}

Every item is a row that can be expanded. Its head shows the *Item ID* or *without ID*, followed by the linked variable
with a chain icon, or a broken chain if no variable is linked.

- **Item ID:** the name of the item. It is unique in the unit; "Item ID assigned more than once" reports a doubling.
- **Select variable:** the variable whose response the item evaluates. Only variables that no other item has are
  offered; they come from the content in the editor and from the coding.
- **Note:** free text about the item.
- The fields of the profile for items follow.

If an item has an error, its head turns red. If the linked variable no longer exists, because the element was deleted in
the editor, say, the link is dropped when saving.

The bin beside an item deletes it after the question "Delete item …?". It is deleted after *Save*.

## Sorting and reading items {#view}

- The select above the list sorts the items *by item ID* or *by variable ID*.
- The eye (*Show items read-only*) shows all items as a table with variable, note and profile values; the pencil (*Show
  items editable*) switches back. Without *Edit* there is only the table.

The metadata of many units at once is shown by the report *Metadata* under *More functions* › *Reports*.

## When the metadata do not load {#not-loaded}

"Could not load the metadata of the unit." means: the server's answer did not arrive. Opening the unit again or
reloading the page usually helps.
