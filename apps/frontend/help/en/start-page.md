# Home page

The home page is the starting point: here one logs in, and from here workspaces and reviews are opened. The logo in the
header leads back here from everywhere.

## Layout {#layout}

What the home page shows depends on the login:

- **Not logged in:** the login and, on the right, the information about the studio (see
  [Logging in, session and account](account.html#login)).
- **Logged in:** *Select workspace* and, on the right, the information about the studio.
- **Logged in, with reviews:** *Select workspace* and, on the right, *Start review*. The information about the studio is
  then left out; the legal notice and the privacy policy are shown by the i in the header.
- **Logged in through the link of a review:** only *Start review* and the information about the studio.

![Home page](start-page.png "The home page of a person with two workspace groups and a review.")

The logo, the colours, the name of the studio and the text in the information are set by the administration. They
therefore look somewhat different in every studio.

## Opening a workspace {#workspaces}

Under *Select workspace* stand the workspaces in which one has a role, in one card per workspace group, in alphabetical
order. A click on the name opens the workspace (see [The workspace](workspace.html)). Which role one has in it is not
shown on the home page (see [Roles and rights](roles.html#own-role)).

Without such a workspace, it says "No workspaces were found for this login." A role is given by the admins of the
workspace group.

After returning from a workspace, the page scrolls to the workspace just left if it would otherwise be out of sight.

## The workspace group administration {#group-admin}

Admins of a workspace group see a cogwheel (*Workspace group administration*) in the head of its card. It opens the
administration of the group (see [Workspace group administration: layout and rights](group-admin.html)). A
workspace group in which they have no workspace themselves is still listed for them,
with its name and the cogwheel only.

System administrators see every workspace group with the cogwheel, but only the workspaces in which they have a role.

## A notice of the administration {#warning}

The administration can set a notice for everyone, an announced maintenance for instance. It stands with a bell at the
top of the login and of *Select workspace*, in the language of the interface. If an end is set for the notice, it
disappears by itself afterwards (see [Settings of the administration](admin-settings.html#warning)).

## Information about the studio {#app-info}

The box on the right bears the name of the studio and an introductory text. Below stand the version of the studio and
the login: "Not logged in", "Logged in for a review" or "Logged in as" with the name. For accounts of the administration,
it also says "Permission to change user rights and workspaces". The button *Legal notice/privacy* shows the legal notice
and the privacy policy.

## Reviews {#reviews}

Under *Start review* stand the reviews of the workspaces in which one has a role, per workspace group. Reviews without
units do not appear. A click on the name opens the review.

- The icon in the head of a group switches between *List view* (only the names) and *Detail view* (with the workspace
  and the date of change as well). The hint at the icon names the view it switches to. The choice holds until the page
  is left.
- With more than one review, the detail view can be sorted by its column headers.
- A star with the hint *New* marks a review that was changed in the last three days. Whether one has looked at it
  already makes no difference.

Whoever is logged in through the link of a review sees only that one review, without the name of the workspace group.
The button *Log out* stands next to it. How a review is looked through is described in
[Looking through a review](review.html).

## Snowfall {#snowfall}

The administration can let snow fall on the home page. It can only be switched off there (see
[Settings of the administration](admin-settings.html#effects)). If the operating system is
set to reduce motion, no snow falls.
