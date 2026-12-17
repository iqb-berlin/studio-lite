# Properties and actions

The tab *Properties* shows what makes up a unit apart from its content: key, name, status, group and the Verona modules
it is edited, played and coded with. Below it are the *Actions* for the unit as a whole, and beside it the *Technical
validation*.

![Properties](unit-properties.png "The tab Properties of a unit being edited: the properties and the actions on the left, the technical validation on the right.")

## Layout {#layout}

- **On the left** is the card *Unit properties* with the sections *Settings* and *Verona modules*. If the unit still has
  entries from older versions of the studio, the section *Outdated* follows. At first only *Settings* is unfolded; a
  click on the title of a section unfolds or folds it.
- **Below it** is the card *Actions* (see [Actions](#actions)).
- **On the right** is the *Technical validation*. It checks the whole unit, across all tabs (see
  [Technical validation](unit-check.html)).

Every role can read the properties. They are changed only after *Edit*; until then the fields are grey (see
[Edit lock](unit-lock.html)). *Save* in the bar saves them, together with the changes in the other tabs (see
[Saving, discarding, leaving](save.html)).

## Key {#key}

The key identifies the unit: it stands in the list under it, and the testcenter knows it by it. It is unique in the
workspace; upper and lower case do not count.

What is intended is 3 to 20 characters, beginning with a letter, followed by letters without umlauts, digits, `_` and
`-`. A key that differs from this can be saved all the same, as older units often have such keys; the technical
validation points it out. A changed key is not saved if it is empty, longer than 20 characters or already taken in the
workspace. The field then says "Invalid length, invalid characters or already taken", and *Save* stays grey.

## Name, status, group, description {#settings}

- **Name:** the title of the unit, at most 100 characters. It stands beside the key in the list.
- **Status:** how far the unit has got. Which states there are and what colour they have is set by the admins of the
  workspace group (see [Settings of the workspace group](group-settings.html#states)). The colour appears as a square in
  the list (see [Signs in the list](workspace.html#markers)). The empty entry means: no status.
- **Group:** the unit group the unit stands in in the list, selected from the groups of the workspace. For admins and
  admins of the workspace group, a plus stands beside it (*Create a new group*) that asks for the name of a new group.
  The group is saved at once and is then offered to everyone; it is assigned to the unit only after *Save*. A name that
  is already taken, also in other upper and lower case, selects that group.
- **Description/notes:** free text about the unit, such as what it is meant for. This is not the supplementary
  material, which has a tab of its own (see [Supplementary material](rich-notes.html)).

## Verona modules {#modules}

Every unit names three modules: the *Editor* its content is made in, the *Player (preview)* that plays it, in the studio
and in the testcenter, and the *Schemer (coding)* its coding scheme is made in (see
[Editor, preview and coding](modules.html)).

- Offered are the modules installed in the studio, of each module its newest versions. Older ones are offered by the
  entry *Show all versions*. If no module of a kind is installed, it says, for instance, "No module of type "Player
  (preview)" is available in this system."
- *(default)* after an entry marks the module the [settings of the workspace](workspace-settings.html#modules) intend
  for new units.
- If the settings allow stable modules only, beta versions are missing from the list. The module the unit already has
  can always be selected.
- If the unit's module is not installed but a later minor version of the same module is, such as 2.6 instead of 2.5, the
  studio works with that one and says so: "The module with the ID … is not available in this system. … is used instead."
  The original module stays entered at the unit until another one is selected and saved.
- If there is no such version, it says, for instance, "Player (preview) is not valid"; if nothing is entered at all,
  "… is not defined". Without a player the preview stays empty, and the testcenter cannot play the unit.

Whether a player can play the unit is said by the preview (see
[When the preview stays empty](modules.html#preview-problems)).

## Outdated {#deprecated}

Older versions of the studio had fields for a *Transcript* and for *Copyright/sources*. If a unit still has text there,
the section *Outdated* shows it, for reading only. Admins can remove it with *Delete* while they edit the unit; it is gone
after *Save*.

## Actions {#actions}

The card *Actions* acts on the open unit as a whole. It carries icons only; what they do is said by the hint shown when
pointing at them with the mouse. Until the list of units has loaded, they are grey.

![Actions](unit-actions.png "The card Actions as the Admin role sees it.")

- **Submit unit** submits the unit to the drop box the admins of the workspace group have set for the workspace; below
  it stands "Drop box: …" or "No drop box defined". After the question the unit leaves the workspace.
- **Return unit** returns a submitted unit in the drop box to its workspace; below it stands "Submitted from: …". The
  button is active only for a unit that was submitted and has not been returned yet.
- **Copy unit** creates a copy in another workspace. The dialogue asks for the target workspace, listed as "workspace
  group: workspace"; *Copy the comments as well* is preselected, votes are not copied. The saved state is copied, without
  unsaved changes. The unit stays open.
- **Move unit** brings the unit into another workspace, with the same dialogue. For a submitted unit, the information
  where it is returned to is lost.
- **Delete unit** deletes the unit after a question. This cannot be undone. A unit someone else is editing is not
  deleted.

Which buttons appear depends on the role: Submit and Return from Commenter upwards, Delete for admins only. Copy appears
for everyone who has the Admin role in another workspace, as that is the only place units are copied to; Move needs the
Admin role here as well. Several units at once are submitted, copied and moved under *More functions* (see
[Moving, copying, submitting, returning](move-copy-submit.html)).

## When the properties do not load {#not-loaded}

If the tab says "The properties of the unit could not be loaded.", the server's answer did not arrive. The unit cannot be
changed here then. Opening the unit again or reloading the page usually helps.
