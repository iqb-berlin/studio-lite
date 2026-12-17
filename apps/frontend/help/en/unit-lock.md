# Edit lock

A unit is only ever changed by one person. It opens for reading. *Edit* locks it for one's own editing, and until the
editing ends nobody else can change it. That way nobody overwrites the work of others without noticing.

The essentials in brief:

- Changes are possible only after *Edit*.
- Whoever edits a unit is shown to the others by name. The others can read and comment.
- Work is saved in between. The editing ends with *Stop editing* or when moving to another unit.
- After 30 minutes without input the right to edit ends. The studio never saves unsaved changes by itself; it asks.
- Whoever was away for long may have lost the unit to someone else. Unsaved changes are then lost.

## A unit opens for reading {#read-only}

When a unit is selected in the list, everything can be seen: editor, properties, metadata, preview, coding and
comments. Nothing can be changed yet. Two places show this:

- the band below the header: "The unit … is open for reading only", with the *Edit* button; *More about this* opens
  this help at the section that explains what the band says;
- the bar above the unit list with *Read only* and an *Edit* button as well.

![Band below the header](read-only-band.png "The band below the header after a unit was opened.")

![Bar above the unit list](read-only-bar.png "The bar above the unit list: read only, with the Edit button.")

Whoever may only comment in the workspace gets no *Edit* button.

## With Edit, only one person changes the unit {#editing}

*Edit* locks the unit for one's own editing. The bar above the list then shows *Discard*, *Save* and the lock
*Stop editing*, and the band disappears.

Changes are made as usual: in the editor, in the coding, in the properties or in the metadata. As soon as something is
unsaved, *Save* and *Discard* become active. Saving keeps the unit in editing.

![Bar while editing](editing-bar.png "While editing, after a change: Save and Discard are active, the lock stops the editing.")

*Stop editing* releases the unit. It is then open for reading only again, and others can edit it straight away. If
something is still unsaved, the studio asks first:

- *Save* saves and stops the editing.
- *Discard changes* stops the editing without saving.
- *Cancel* keeps the unit in one's own editing.

The editing also ends by itself: when moving to another unit, when leaving the workspace and when logging out. If
something is still unsaved then, the studio asks first as usual.

## While someone else edits, reading and commenting remain {#held}

While someone else edits a unit, a lock stands before its key in the unit list. The hint at the lock names who has been
editing it since when. When the unit is opened, the band names the person and the time.

![Unit list with a lock](held-list.png "The lock in the unit list: someone else is editing this unit right now.")

If *Edit* is selected all the same, a message names who is editing the unit.

![Message after Edit](held-dialog.png "The message after Edit while someone else is editing the unit.")

Reading, preview, comments, copying, exporting and printing go on as before. The unit can be edited as soon as the
editing there ends. The quickest way is to talk to each other.

Until then, what otherwise applies to commenters applies to everyone at this unit, admins included: editor and coding only
show it, properties and metadata are grey, and comments can be written but not linked to items (*Link to item: unit
being edited*). What else waits for the editing is listed under [What the lock protects and what stays free](#protected).

## One browser edits one unit {#one-browser}

All tabs of a browser belong to one login. So that there are never two versions of the same unit, only one tab edits at
a time, and only one unit.

- If the unit being edited is opened in a second tab, *In another tab* is shown there, and the band says the same. The
  second tab can edit once the editing in the first one has been stopped or the first tab has been closed.
- If another unit is to be edited in the second tab, the studio names the unit that is still being edited in the
  first tab.

A private window has a login of its own and therefore counts as a browser of its own.

## After 30 minutes without input the right to edit ends {#inactive}

If there is no input for 30 minutes in the tab that is editing, the right to edit ends. Typing and clicking count as
input, in the editor as well, and so do mouse movements in the studio outside the editor. Reading alone does not count.
What happens then depends on whether anything is still unsaved.

### Everything saved: the editing ends {#inactive-saved}

The studio releases the unit, shows it read-only again and says so in a message. To go on, *Edit* is selected again.
If someone else has started editing in the meantime, the studio names the person.

### Unsaved changes: the studio asks {#inactive-unsaved}

Nothing is saved by itself. The studio asks, and the question stays until it is answered. Until then the unit stays in
one's own editing, unless someone else takes it over (see the next section).

- *Yes, go on working*: the changes stay and can be saved, and the 30 minutes start again. If someone else has edited
  the unit in the meantime, saving is no longer possible, and the studio says so.
- *No, discard changes*: the unsaved changes are discarded. The unit shows what was last saved and is free again.

![Question after 30 minutes](unsaved-question.png "The question when changes are unsaved. It cannot be dismissed.")

## Whoever is away for long can lose the unit {#taken}

If there is no input in one's studio for 30 minutes, in no tab of the browser, someone else can edit the unit. That is
intended: nobody should block a unit for hours because a laptop lies closed in the office.

If someone else then starts editing, one's own studio notices within a minute. The question from the previous section
disappears, and the band names who is editing now. Unsaved changes are lost, and the unit shows what was saved.

That is why work is saved before leaving one's desk. What is saved is never lost.

## Workspace group admins can revoke editing {#revoke}

Sometimes a unit has to become free although the person editing it cannot be reached. For that, the workspace group
administration shows a lock under *Units* at every unit that is being edited. A click on it asks for confirmation, and
only *Revoke* ends the editing. For the person who was editing, the band "… was revoked" appears within a minute (see
[Units and items of the group](group-units.html#locks)).

![Workspace group administration with a lock](group-admin-locks.png "In the workspace group administration: the lock at a unit that is being edited.")

A unit that is being edited cannot be deleted either. It can be deleted only after the editing has been revoked. That
way the person editing learns that their editing was ended, rather than the unit simply disappearing.

## Notices when the editing is lost {#lost}

The bands "Editing of "…" has ended: … has been editing the unit since … Unsaved changes could not be saved any more."
and "Editing of "…" was revoked. Unsaved changes could not be saved any more." stay, also when another unit or page is
opened. They are closed with the ✕ (*Close notice*); logging out removes them.

If the unit is saved before the studio has noticed the loss, the server refuses to save it. The dialogue *Saving no
longer possible* then appears: "Your changes can no longer be saved. The unit is shown as it is stored." It names who is
editing the unit now; if nobody is, it says "This session no longer holds the lock of the unit." After *OK*, the unit
shows what was saved.

## A new unit is in editing straight away {#new-unit}

A newly created unit opens directly in one's own editing. *Edit* is not needed for that. When moving to the next unit,
the editing ends as usual.

## Nothing is saved in read-only mode {#not-saved}

Some editors and schemers can be operated in read-only mode as well. What is changed there only changes the display;
nothing is saved. The band points this out as soon as something is changed, with a text of its own for each reason:

- "… is open for reading only. Changes will not be saved. To edit it, click "Edit".": the unit is free, but *Edit* was
  not clicked.
- "… is open for reading only: Mara Klein has been editing it since … Changes made here will not be saved."
- "… is being edited in another tab. Changes made here will not be saved."
- "… is read-only. Changes will not be saved.": the own role allows no changes.

When the unit is left afterwards, the band reminds once more: "Changes to "…" were not saved: the unit was open for
reading only." Whoever clicks *Edit* after such a change loses it: the editor starts anew for the editing, with the
saved state. The change is then made again.

## What the lock protects and what stays free {#protected}

### Only whoever edits the unit {#protected-editing}

- Change the content in the editor
- Change the coding
- Change the properties
- Change the metadata of the unit and its items
- Create, change and delete supplementary material

### Only while nobody else is editing {#protected-free}

- Create, change and delete supplementary material, as an admin of the workspace group without a role of their own
  that edits (see [Who changes supplementary material](rich-notes.html#who))
- Assign comments to items
- Move, submit and return the unit
- Delete the unit

When moving, submitting or returning, the studio skips units that are being edited and reports this.

### Everyone, at any time {#protected-never}

- Read the unit and look at it in the preview
- Comment
- Copy and export
- Print

## Frequently asked questions {#faq}

### What can be done when a unit that someone else is editing is needed urgently? {#faq-urgent}

Talking to each other helps quickest: the editing is stopped there, or that person moves to another unit. If the person
cannot be reached, a workspace group admin can revoke the editing. If there was no input in their studio for 30 minutes,
the unit is free anyway.

### Can two units be edited at the same time? {#faq-two-units}

Not in the same browser: one browser always edits one unit. A private window has a login of its own and counts as a
browser of its own.

### Why does a band appear after "Yes, go on working"? {#faq-band-after-yes}

Then someone else edited the unit during the break. The band names who is editing it now, or that the editing was
revoked. The unit shows what was saved, and the unsaved changes can no longer be saved. That way the other person's work
is not overwritten.

### What happens when the tab is closed without stopping the editing? {#faq-tab-closed}

If work goes on in another tab of the studio, the studio releases the unit after one to two minutes. Otherwise it is free
for others as soon as there was no input in the studio for 30 minutes.

### What applies in a studio without HTTPS? {#faq-without-https}

If the address of the studio begins with `http://` instead of `https://`, the browser offers the tabs no way to agree
among themselves. The tabs then do not know exactly which unit another tab is editing. If a tab leaves a unit that
another tab of the same browser is editing, it releases it, and the editing tab can no longer save its changes. In such a
studio, a unit is best opened in one tab only. HTTPS is set up by those who run the studio.

### Does reading count as input? {#faq-reading}

No. What counts is what is typed and clicked, in the editor as well, and the mouse in the studio outside the editor.
Whoever works outside the studio for longer saves beforehand what was changed in the unit.
