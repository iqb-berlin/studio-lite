# Editor, preview and coding

The unit's Verona modules work in three tabs: in the *Editor* its content is made, the *Preview* plays it with the
player, and in *Coding* its coding scheme is made with the schemer. How to work in a module is described by the module's
own help. This chapter describes what the studio does around the modules.

## The help of the modules {#module-help}

The help window shows the help of the modules as well: *Module* below its title bar switches to it. Preselected is
the module the settings of the workspace provide for the selected tab: on *Preview* the player, on *Coding* the schemer,
otherwise the editor (see [Help on the modules](index.html#module-help)).

## Editor {#editor}

The tab *Editor* shows the editor selected in the properties (see [Verona modules](unit-properties.html#modules)).

- **Editing:** the content is changed only after *Edit*; until then the editor only shows it. When editing begins or
  ends, the editor loads anew (see [Edit lock](unit-lock.html)).
- **Saving:** what is changed in the editor is saved by *Save* in the bar, together with the other tabs. Until then it is
  unsaved, but already visible in the preview and the technical validation.
- **Activity:** input in the editor counts as activity. After 30 minutes without input, the editing ends (see
  [Edit lock](unit-lock.html#inactive)).

If no editor appears, the tab says why:

- "No valid editor assigned. Please go to "Properties".": no editor is selected in the properties, or it is not
  installed.
- "The editor "…" could not be loaded.": the editor is entered but could not be loaded.
- "Could not load the unit definition": the content did not arrive from the server.

## Preview {#preview}

The *Preview* plays the unit with the player as test takers see it, in its current state, unsaved changes included.
Responses are not saved. If the player stays the same when another unit is opened, it is only handed the new unit; if
that one needs a different player, the player loads anew. If the player asks for another page, the preview goes there
and reports "Player sends PageNavigationRequest: "…"". If it asks for another unit, the preview only reports "Player
sends UnitNavigationRequest: "…"" and stays with this unit.

Below the player is a bar of icons; what they do is said by the hint shown when pointing at them with the mouse.

![Preview](preview-bar.png "The bar below the preview.")

- **P, R, F:** what the player reports. *P* is the presentation progress: whether everything was seen or heard. *R* is
  the progress of the required responses. *F* says whether the player has the focus. The colour shows *Complete*,
  *Partial* or *None*.
- **Check required fields** (warning triangle) asks the player to react as if test takers wanted to leave the unit with
  required responses missing. What happens then is up to the player. Older players do not know this; then the button
  is grey.
- **Check coding** codes the responses given so far with the current coding scheme, an unsaved one too, and shows the
  *Coding result* per variable. Without responses the variables appear without a value. If the unit has no coding
  scheme, the dialogue only shows the response data; without responses and scheme it says "Create the coding scheme
  first.". In the dialogue, *Filter by...* narrows the variables down. *Only variables with codes* hides the others,
  *Show raw responses* shows the same data as JSON, and a third switch shows the values after fragmentation; where that
  switch is grey, a hint beside it says why. If the coding scheme is written in a newer format than the studio knows,
  "This unit uses coding scheme format … This version of the studio supports format … The coding result may therefore
  differ." stands at the bottom.
- **Print** opens the *Print options* and then the print view in a new tab. With unsaved changes it says "Save the
  changes to the unit first" instead. The options are described in [Printing](print.html#options).
- **Page display** sets how the player shows several pages: *Page by page*, *Buttons* (default), *Scrolling* or *Snap
  scrolling*. The setting applies to all units until the page is reloaded.
- **Pages:** if the unit has more than one page, the page selection ‹ 1 2 3 › is shown (*Select page*).
- At the end of the bar stands the name of the player.

## Widgets and runtime errors {#widgets}

- **Widgets:** if the player calls a tool, a widget, it opens above the preview. The result goes back to the player only
  through the button in the widget; the ✕ closes it without a result. If there is no matching widget, the studio says
  so. Widgets are installed by the system administration (see
  [Modules, widgets and resource packages](admin-modules.html#widgets)).
- **Runtime errors:** if the player reports an error, the dialogue *Player runtime error* appears with *Error code* and
  *Session ID*. For known codes, such as an image that does not load, it also states the cause and what to do. Several
  errors are collected in one dialogue.

## When the preview stays empty {#preview-problems}

- "No valid player assigned. Please go to "Properties".": no player is selected in the properties, or it is not
  installed.
- "The player "…" could not be loaded.": the player is entered but could not be loaded.
- "The player "…" states that it does not read the format "…" of this unit.": the content comes from an editor whose
  format the player says it does not know. Below it stands which installed players read it; the player is changed in the
  properties.
- "To be played, this unit needs resource packages that are not installed in the studio: …", and likewise for widgets
  and files: the unit may then be shown incorrectly. Packages and widgets are installed by the system administration
  (see [Modules, widgets and resource packages](admin-modules.html#packages)).

## Coding {#coding}

In the tab *Coding* the schemer works. It sets how responses become codes and scores.

- It sees the variables of the current content, unsaved ones from the editor too.
- It is changed only after *Edit* and saved with *Save*, as in the editor.
- If no schemer appears, the messages "No valid editor for the coding scheme assigned." and "The editor for the coding
  scheme "…" could not be loaded." say so; "Could not load the coding scheme" means the coding scheme did not arrive from
  the server.

What is noticeable about the coding scheme is shown by the technical validation (see
[Coding scheme](unit-check.html#coding)).
