# Adding, importing, deleting units

New units are created with the **plus** below the list (*Add unit(s)*), and units are deleted with the **wastebasket**
beside it (*Delete unit(s)*). Both act on the workspace, not on an open unit; the open unit is deleted by the card
*Actions* (see [Actions](unit-properties.html#actions)).

## A new unit {#new}

For developers, the plus opens the dialogue *New unit* straight away. For admins, it opens a menu with *New unit*,
*New from an existing unit* and *Import unit(s)*; for commenters, it is grey.

![New unit](new-unit.png "The dialogue New unit.")

- **Key** is required: 3 to 20 characters, a letter first, then letters without umlauts, digits, `_` and `-`. It must
  not be taken in the workspace yet, not even in other upper and lower case. Otherwise "Invalid length, invalid
  characters or already taken" stands in red, and *Save* stays grey.
- **Name** is free, up to 100 characters.
- **Group** puts the unit into one of the unit groups. For admins and admins of the workspace group, a plus stands
  beside it (*Create a new group*) that turns it into the field *New group*; the cross *Cancel - back to the selection*
  leads back to the list. Where there is no group yet, the field stands there for them right away, and for everyone else
  the line *Group* is missing. A name that is already taken, also in other upper and lower case, puts the unit into that
  group. A new group is also written into the settings of the workspace (see [Unit groups](unit-groups.html)).

*Save* creates the unit: "Unit added". It gets the default modules of the workspace and opens being edited straight
away (see [Edit lock](unit-lock.html#new-unit)). Where a unit with unsaved changes is open before, the studio asks
first (see [Saving, discarding, leaving](save.html#other-functions)).

## New from an existing unit {#from-existing}

For admins: a new unit is created as a copy of an existing one, from another workspace as well.

1. The first dialogue shows the *Workspace* at the top, as "workspace group: workspace". Every workspace in which one
   has a role can be selected. Below it, a unit is selected, then *Continue*.
2. The second dialogue *New from an existing unit* names the original ("Copy of …") and is built like *New unit*. The
   key of the original is filled in; in the same workspace it is taken and has to be changed.

Taken over are the content, the coding scheme, metadata and items, the modules, *Description/notes* and, where still
present, the deprecated fields *Transcript* and *Copyright/sources*. The metadata follow the profiles of the target.
Not taken over are comments, supplementary material and status; the default modules of the workspace do not apply
here.

## Importing {#import}

For admins: *Import unit(s)* opens the file selection of the browser. Several files can be selected at once:

- a ZIP file as the [export](export.html) creates it, with one or many units;
- or the files of a unit one by one: the unit XML (or JSON) together with the files it refers to, such as the content
  (`.voud`) and the coding scheme (`.vocs`).

While uploading, the studio shows the progress in per cent. Then the list is loaded anew. A message appears only when
there is something to report.

## The report after the import {#import-report}

The report *Import units - result* names, per file or unit, what did not go as expected:

| Message | Meaning |
|---|---|
| "Unit already exists in the workspace" | The key is taken; the unit was not created. |
| "Key longer than 20 characters, unit was not created" | |
| "Name longer than 100 characters, shortened to 100 characters" | |
| "Not recognised as unit XML", "Not recognised as unit JSON index" | The file describes no unit; nothing was created from it. |
| "Referenced file not found in the upload" | A file the unit XML refers to was missing from the selection. |
| "File could not be read" | A file the unit refers to could not be read; the unit was created without it. |
| "No valid coding scheme, unit was created without a scheme" | |
| "File was ignored" | No unit refers to the file. |
| "File was ignored; only a system administrator can install Verona modules" | A player or editor in the package is not installed. Where it is missing in the studio, the [technical validation](unit-check.html#modules) shows this at the unit. |
| "Resource package is not installed in the studio; only a system administrator can install it" | |
| "Zip file could not be extracted" | The ZIP file could not be opened. |
| "Entry could not be extracted" | An entry of the ZIP file is damaged; the other entries were imported. |
| "A value (such as an item ID) is longer than allowed, unit created incompletely" | |
| "An error occurred while saving, unit created incompletely" | Part of the unit could not be saved. |
| "Not done: an error occurred while saving" | The unit could not be created; a second import can try again. |

"Unit created incompletely" means: the unit is there, but part of it is missing. If the upload itself fails, no report
appears, but a box with a red border at the top of the page (see [Messages at the top of the page](account.html#errors)).

## Deleting {#delete}

The wastebasket is active for admins only. It opens the selection dialogue *Delete unit(s)*; the open unit is
preselected. Units someone else is editing cannot be selected. After *Delete*, the studio asks once more: "Delete the
unit?" or "Delete … units?".

Deleted is deleted: there is no wastebasket to restore from, and the comments and supplementary material of the unit are
gone with it. It disappears from every review as well. Whoever only wants a unit out of the way moves it into another
workspace (see [Moving, copying, submitting](move-copy-submit.html)).

## Selecting units {#select}

Deleting, moving, copying, submitting, returning, export, print preview, the report *Metadata*, unit groups and
reviews select the units in the same list.

![Selecting units](select-units.png "The selection in the dialogue Delete unit(s), with a search.")

- The columns *Key*, *Name* and *Group* sort by a click on their heading.
- *Search units* filters by key, name and group.
- Above the list stands how many are selected: "Please select units.", "One unit selected" or "… units selected".
- The tick in the header selects or deselects all entries, also those the search hides at the moment. With the switch
  *The tick in the header only affects the entries shown*, it affects only those shown.
- Selected units the search hides stay selected and are dealt with as well, deleted along with the others, for instance.
  The counter then says "…, … of them hidden"; *deselect hidden ones* takes them out.
- When deleting, moving, submitting and returning, a lock stands in front of a unit someone else is editing; its hint
  names who. It cannot be selected there.

## Feedback {#feedback}

After a function on several units, the studio reports at the bottom edge:

- **Success**, such as "Unit(s) deleted".
- **Error**, such as "Could not delete unit(s)", when the request failed as a whole.
- **In part:** a report with "incomplete" in its title, such as *Delete units - incomplete*, names the units that were
  not dealt with, each with its key and the reason, such as "Being edited in another session, not done". All other
  units were dealt with. After it is closed, the list is loaded anew.
