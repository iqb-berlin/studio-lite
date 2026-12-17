# Printing

The studio prints units through a print page of its own. It opens in a new tab and shows each selected unit with
properties, metadata, comments, coding and preview, depending on the print options. The page is printed with the print
function of the browser, with Ctrl+P for instance; each unit begins on a new page. All roles may print.

## Several units {#units}

*Print preview* under *More functions* opens the dialogue *Create a print preview of units*: on the left the selection
of units (see [Selecting units](add-delete.html#select)), with the open one preselected, on the right the *Print
options*. *Create* opens the print page. The saved state is printed (see [Saving, discarding,
leaving](save.html#other-functions)).

![Create a print preview of units](print-units.png "The dialogue Create a print preview of units.")

## One unit from the preview {#preview}

In the bar below the preview of a unit, *Print* opens the *Print options* on their own; *Print* in them opens the
print page with this unit (see [Editor, preview and coding](modules.html#preview)). Where something in the unit is
unsaved, "Save the changes to the unit first" appears instead.

A review can be printed in the same way, from its management (see [Exporting and printing](reviews.html#export)).

## The print options {#options}

| Option | Prints | Default |
|---|---|---|
| *Print in landscape* | the pages in landscape | no |
| *Print properties* | status, group, *Description/notes*, *Transcript*, the modules and the last changes | yes |
| *Print metadata* | the metadata of the unit and its items | yes |
| *Print comments* | the comments, with the linked items | yes |
| *Print coding* | per variable the codes, rules and instructions for manual coding | yes |
| *Print the preview (player)* | the unit as the player shows it | yes |
| *Embed element IDs in the preview (player)* | the IDs of the elements in the preview | yes |
| *Determine the height of the preview (player) automatically* | each preview as high as its content | yes |
| *Height of the preview* | a fixed height in pixels for all previews | 1000 |

The last three options depend on *Print the preview (player)* and are grey without it. *Height of the preview* applies
only when the height is not determined automatically. Name and key always stand above the unit.

## The print page {#page}

The print page shows the units one below the other. The header of the studio does not appear in the print.

![Print page](print-page.png "The beginning of a unit on the print page, with properties, metadata and coding.")

- Below each preview, *Change the height of the preview* changes the height for this unit, when the automatic height
  is too tight, for instance. The field does not appear in the print.
- Where a unit has no player, no preview is printed.
- Replies stand indented, with an arrow, below the comment they answer. Hidden comments are printed as well: *Hide*
  works only in the tab *Comments*.
- Without comments, metadata or coding, "No comments", "No metadata" or "No coding" stands there.
