# Technical validation

The card *Technical validation* stands on the right of the tab *Properties*. It checks the whole unit: whether its
modules are there, whether it has content and a coding scheme, whether the studio has everything it needs, and whether
the testcenter accepts it as it is. What is checked is the current state, including changes that have not been saved
yet. *More about this* in the head of the card opens this chapter.

![Technical validation](unit-check.png "The technical validation of a new unit that still lacks modules and content.")

## Error, warning, hint {#levels}

Every finding has one of three signs. The line below the card's hint says briefly what they ask for; pointing at a sign
with the mouse makes it explain itself.

- **Error** (*fix*, red exclamation mark): the unit does not work like this; saving, preview, export, testcenter or
  coding fail.
- **Warning** (*check*, triangle): the unit runs, but is probably unfinished or not meant like this, or it cannot be
  edited.
- **Hint** (*for information*, i in a circle): nothing in the unit has to be changed. What could not be checked is a hint
  too: not checked does not mean faulty.

The sign in front of a section shows its heaviest finding. A green tick with *OK* means: nothing to report.

## The sections {#sections}

The card has a section per tab, in the order of the tabs: *Properties*, *Metadata*, *Editor*, *Coding*, *Comments*,
*Supplementary material*. The preview has no section of its own; what it needs stands under *Properties* and *Editor*.

If the workspace hides a tab, its section is missing (see [The tabs](workspace.html#tabs)). What preview and export need
all the same is then checked under *Properties*: content and dependencies without the editor, doubled IDs without the
coding.

Under *Properties*, *Editor* and *Coding* it says when that part was last saved and by whom, for instance "Definition
last changed: … – Mara Klein". If a tab is hidden, its line stands under *Properties*.

## Modules {#modules}

Under *Properties* it says whether the three modules are assigned and installed (see
[Verona modules](unit-properties.html#modules)).

- A missing player, or one that is not installed, is an error: without it the unit cannot be played.
- A missing editor or schemer is a warning: the unit runs but cannot be edited or coded. A unit with nothing to code
  needs no schemer.
- "This unit uses … An update to … is recommended." is a hint: a newer version of the module is installed. The unit
  keeps running with its version.
- If the player says it cannot read the format of the content, this stands under *Editor* as an error.

## Key {#key}

- **Error:** the key is missing, longer than 20 characters, already taken in the workspace, or not a valid ID in the XML
  export; the testcenter then does not accept the unit.
- **Hint:** the key is shorter than 3 characters or differs from the intended format. The testcenter accepts it.

What is intended is described in [Key](unit-properties.html#key).

## Content, size, dependencies {#content}

Under *Editor* stands what belongs to the content of the unit:

- *The unit has no content yet.* is a warning.
- **Size of the unit**, for instance "Size of the unit: … (large)", unsaved changes included. From which size on a unit
  counts as large is set by the system administration (see [Settings of the
  administration](admin-settings.html#unit-validation)). The size is no finding: a large unit runs all the same.
- **Dependencies for playing and for editing:** resource packages, widgets, files and services the content says it
  needs, each with what the studio has of it. Something missing for playing is an error, something missing for editing a
  warning. Packages and widgets are installed by the system administration (see
  [Modules, widgets and resource packages](admin-modules.html)).

## Coding scheme {#coding}

Under *Coding* stands what is noticeable about the coding scheme:

- *The unit has no coding scheme yet.* is a warning.
- *Nothing to code* means: the unit only has elements without a response, such as texts and images. Then no coding
  scheme is needed.
- *The coding scheme could not be checked* means: it is not in the format the schemer expects. Whether it opens is shown
  by the tab *Coding*.
- Further findings name a variable and what is to be done about it, for instance "A source of "sum" is missing …".
  What makes the coding fail is an error, otherwise a warning. If the cause lies with an element, such as two elements
  with the same ID, the finding stands under *Editor*.

If the coding is hidden, the card does not check the coding scheme; it is not edited there either.

## Doubled variable IDs {#variable-ids}

"In the export, two variables have the same ID." is an error: from version 19 onwards the testcenter does not accept
such a unit. Below it stands what the ID stands for, for instance an element in the editor and a derived variable in the
coding.

The section *Fix manually* under *Coding* describes the ways, depending on the kind of doubling; mostly the name of the
derived variable stays, and the element gets a new internal ID. The studio renames nothing by itself. The doubling can be
fixed only in the tabs *Editor* and *Coding*; if both are hidden, the card says so.

## Metadata, comments, supplementary material {#info}

- Under *Metadata* stands which metadata profiles apply to the unit and its items (see
  [Metadata and items](metadata.html#profiles)).
- Under *Comments* and *Supplementary material* it only says whether there are any. This is always a hint.
