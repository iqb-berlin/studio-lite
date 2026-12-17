# Saving, discarding, leaving

Changes to a unit are saved only with *Save*. The studio never saves by itself. This chapter explains how changes are
saved and discarded and what happens to unsaved changes when the unit is left.

## Saving {#save}

While a unit is being edited, the bar above the list shows *Discard*, *Save* and the lock *Stop editing* (see
[Edit lock](unit-lock.html#editing)).

![Bar while editing](editing-bar.png "The bar above the list of units after something was changed.")

*Save* saves everything together: the properties, the metadata, the content from the editor and the coding scheme.
Afterwards, "Changes to the unit data saved" appears briefly, and the unit stays in editing. *Save* is grey while nothing
has changed, while saving and when the key was refused, because another unit bears it already, for instance.

There is no keyboard shortcut for saving.

## Discarding {#discard}

*Discard* takes back all unsaved changes, after a question:

![Discard changes](discard-question.png "The question after Discard.")

Esc or a click beside the dialogue keeps the changes.

## Leaving a unit with unsaved changes {#leave}

If something is unsaved, the studio asks before the unit is left: when another unit is opened, when the workspace is
left, on Back in the browser and on *Stop editing*.

![Question on leaving](leave-question.png "The question on changing to another unit.")

- *Save* saves and goes on.
- *Discard changes* goes on without saving.
- *Cancel*, Esc or a click beside the dialogue stays with the unit.

If a field is filled in incorrectly, "Form fields are filled in incorrectly" stands in red instead of the question. If
the key was refused, *Save* is grey.

When the page is reloaded or the tab is closed, the studio does not ask; unsaved changes are lost then. It asks before
the language is changed (see [Logging in, session and account](account.html#language)), and after 30 minutes without
input (see [Edit lock](unit-lock.html#inactive)).

## Unsaved changes and other functions {#other-functions}

Some functions below the list close the open unit first and ask as above: adding or deleting units, *Unit groups*,
*Move*, *Submit* and *Return*, and *Settings* when a metadata profile is changed there. With *Cancel*, the function
is not carried out.

Others leave the unit open and work with the saved state: *Copy*, *Export*, *Print preview* and the reports *Metadata*
and *Coding*. Whatever is changed only in the open unit is missing there. Two places say so themselves:

- The *Codebook* can only be exported once everything is saved.
- When the open unit is copied, it says "The saved state is copied. Unsaved changes are not included."

So it is worth saving before such a function.
