# Moving, copying, submitting, returning

Units change to another workspace in four ways. All four stand under *More functions* and select the units in the
list that [Selecting units](add-delete.html#select) describes.

| Function | Where to | Who | The unit |
|---|---|---|---|
| *Move* | a workspace in which one is admin | admins | goes, with everything that belongs to it |
| *Copy* | a workspace in which one is admin | all roles | stays; a copy is created in the target |
| *Submit* | the drop box of the workspace | all roles | goes into the drop box |
| *Return* | the workspace it was submitted from | all roles, in the drop box | goes back |

## Moving {#move}

The dialogue *Move unit(s)* shows the *Target workspace* at the top, as "workspace group: workspace". The other
workspaces in which one has the Admin role can be selected. Below it, the units are selected; the open one is
preselected. *Move* stays grey until a target and at least one unit are selected.

Before moving, the open unit is closed; where something in it is unsaved, the studio asks (see [Saving, discarding,
leaving](save.html#other-functions)). Units someone else is editing cannot be selected.

The unit goes with its content, coding scheme, metadata, comments and supplementary material. On the way:

- The **unit group** is dropped; groups apply per workspace.
- The **metadata** follow the profiles of the target.
- What was needed for **returning** is deleted. The dialogue points this out: "When submitted units are moved, the
  information for returning them is deleted."

## What does not go into another workspace group {#other-group}

Each workspace group sets its own statuses. The categories of supplementary material are set by the system
administration, and a workspace group can set its own (see [Categories](rich-notes.html#categories)). Where the target
lies in another workspace group, this applies as well:

- The **status** of the unit is dropped.
- The **supplementary material** stays, with the name of its category. Where the new workspace group does not know the
  category, the name stands there all the same.

## Copying {#copy}

The dialogue *Copy unit(s)* is built as for moving. In addition, there is *Copy the comments of the units*,
preselected; ticked, "Note: votes (thumbs up/down) are not copied." stands below it.

The copy gets the same as a new unit from an existing one (see [New from an existing
unit](add-delete.html#from-existing)), plus the comments if wanted. Status, unit group and supplementary material do
not go with it. The original stays where it is; the open unit stays open, too.

The saved state is copied: what is unsaved in the open unit is missing from the copy.

## The key in the target {#key}

The key must not exist in the target yet, not even in other upper and lower case. Otherwise the unit stays where it
is, and the report names it with "Unit already exists in the workspace".

What went through all the same and what did not, the studio reports as described under
[Feedback](add-delete.html#feedback), in the report *Move units - incomplete*, for instance.

## Submitting {#submit}

A drop box is a workspace of the same workspace group in which units are collected, for a review, for instance. The
admins of the workspace group set it per workspace (*Select drop box*, see
[Workspaces of the group](group-workspaces.html#drop-box)). Without a drop box, *Submit* is grey.

In the dialogue *Submit unit(s)* the units are selected; *Submit* moves them into the drop box: "Unit(s) submitted".
They disappear from the list and go with everything that belongs to them. No role is needed in the drop box itself:
every role of one's own workspace may submit.

## Returning {#return}

In the drop box, the submitted units stand beside the others. *Return* is active there as soon as a submitted unit is
there. The dialogue *Return submitted unit(s)* shows only the units submitted to this drop box. *Return* sends each
one back to the workspace it came from: "Unit(s) returned".

A unit whose submission is no longer known is not returned, because it was created in the drop box or moved there, for
instance: "No submission to this drop box known, unit cannot be returned". Where the submitting workspace now lies in
another workspace group, it says "The submitting workspace is in another workspace group, unit cannot be returned";
then only moving remains.

A triangle in the list shows what is submitted and what is returned (see [Signs in the list](workspace.html#markers)).
