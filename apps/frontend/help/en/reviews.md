# Creating and sharing reviews

A review puts units of a workspace together so that others look through them and comment on them: with a studio
account, or through a link with a password, without an account. The comments end up at the units in the tab
*Comments* (see [Comments from a review](comments.html#review)).

Reviews are managed under *More functions* with *Reviews*. The entry is there only for admins of the workspace (see
[Roles and rights](roles.html)).

## The dialogue {#dialog}

The dialogue *Manage reviews* has two sides:

- **On the left** stand the reviews of the workspace with *Name*, *Created* and *Changed*. A click on a column header
  sorts, and the field *Search reviews* above filters by name. Below lie six buttons: add, delete, start, export,
  print and copy the link.
- **On the right** stands "Please select a review or create a new one" at first. Once a review is selected, its units
  and its settings stand there, with *Save* and *Discard* below.

![Manage reviews](reviews.png "A review with two units, a password and comments.")

*Close* is grey as long as changes are not saved. Where the dialogue is left another way, with Esc for instance, a
question comes first.

## Adding {#add}

*Add review* (the plus) opens *New review* with the field *Name of the review*. *Save* creates it and selects it at
once; an empty name creates nothing. Where the review selected so far has unsaved changes, a question first asks whether
they are discarded.

## The units {#units}

The units are ticked in the list beside the reviews; above it stands how many are selected. The list works like every
selection of units in the studio, with a search and a tick in its header (see [The selection of
units](add-delete.html#select)).

An order of one's own cannot be set. Units ticked anew go to the end of the review.

## Name, password and what is shown {#settings}

The area *Review settings* holds:

- *Name*: without it, *Save* stays grey.
- *Password*: it stands there in plain text. As long as it has one to three characters, "External access only with a
  password (at least 4 characters)" appears. A changed password ends every login through the link half an hour after
  saving at the latest (see [When the login ends](review.html#logged-out)).
- Four ticks, all off in a new review. They apply to everyone who looks through the review, with an account as well.

| Tick | What the review shows in addition |
|---|---|
| *Show metadata* | to the right of the unit, the description, the metadata and the last changes |
| *Show coding* | to the right of the unit, the coding |
| *Comments allowed* | the button *Comment* |
| *Show comments already given* | the comments of others, to the right of the unit and in the dialogue for commenting |

Where none of the ticks *Show metadata*, *Show coding* and *Show comments already given* is set, there is no area for
additional information to the right of the unit.

## Display {#display}

The area *Booklet settings* is folded up. Its six selection fields set how the units are shown in the review: the
buttons for moving between pages and between units, *How the pages of a unit are shown*, the *Arrow design*, the
header and a line with the title of the unit.

An empty field leaves the default in force. In the review this means: a header without text and no line with the title.
The hint "Default:" below a field names the value that applies in the testcenter. When the review is exported, the
values are preset in the settings of the booklet and can still be changed there.

## Saving {#save}

Changes take effect only with *Save*; "Review saved" then appears. *Discard* restores the saved state. Where another
review is selected or a new one added with unsaved changes, a question comes first.

## Sharing {#share}

- *Start review* opens the saved state in a new tab. Without saved units the button is grey.
- *Copy link to clipboard* copies the link for people without a studio account. The button is grey until a review with
  at least one unit and a password of at least four characters is saved. "Link copied to clipboard" then appears.

The link leads to the login in which only the password is missing. The password is passed on separately from the
link. Whoever comes through the link sees only this one review. Where comments are allowed, they comment under a name
they type in themselves.

Whoever has a role in the workspace needs neither link nor password: the review stands on the home page under *Start
review* as soon as it has a unit (see [Home page](start-page.html#reviews)). What looking through it is like is
described in [Looking through a review](review.html).

## Exporting and printing {#export}

- *Export review* opens the export with the units of the review, all selected (see [Export for the
  testcenter](export.html)). The settings of the booklet are filled in from the display of the review. Where the
  dialogue *Manage reviews* is closed before the download has finished, it stops.
- *Print review* opens the *Print options*. *Print* in them opens the print page with all units of the review (see
  [Printing](print.html)).

Both buttons are grey as long as the review has no saved unit.

## Deleting {#delete}

*Delete review* asks "The review currently selected will be deleted"; *Delete* confirms. Unsaved changes to it are
dropped without a question of their own. The comments from the review stay at the units.
