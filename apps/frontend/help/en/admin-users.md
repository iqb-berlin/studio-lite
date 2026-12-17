# Administration: accounts and sessions

The administration sets up the whole studio: accounts, workspace groups and their admins, modules and resource
packages, and the settings. This chapter describes its layout and the tab *Users* with the accounts and their sessions.

## The way in {#open}

Accounts with the rights of the administration see a tool (*Administration*) in the header. It opens the
administration and stays underlined while it is open; a second click leads back to the home page. Who has these rights
is described under [Roles and rights](roles.html#administration).

The administration has nine tabs and opens on *Users*:

- *Users*: the accounts, their sessions and which workspace groups they manage, in this chapter;
- *Workspace groups*, *Workspaces*, *Units* and *Items* (see [Workspace groups and overviews](admin-groups.html));
- *Modules*, *Widgets* and *Resource packages* (see [Modules, widgets and resource packages](admin-modules.html));
- *Settings* (see [Settings of the administration](admin-settings.html)).

The tables can be searched and sorted as in the workspace group administration (see
[Workspace group administration: layout and rights](group-admin.html#tables)). The tables *Workspaces*, *Units* and
*Items* are paged.

## The first account {#first-account}

A studio without any account shows the box "Create the first user account" instead of the login. Whoever logs in there
with a name and a password creates the first account with it, with the rights of the administration, and lands in the
administration. These login details should be noted down: a forgotten password can only be set anew by another account
of the administration.

## The accounts {#users}

*Users* lists every account of the studio with the columns *Sessions*, *Login name*, *Name*, *Admin rights*, *Email*,
*ID*, *Access*, *Note* and a bin. Above it stands how many accounts there are, how many of them are logged in and how
many sessions are active, passive and orphaned. The list is loaded again every 15 seconds while it can be seen; a
selected row stays selected. The reloading counts as input: while the list can be seen, one's own session does not
become passive (see [Logging in, session and account](account.html#session)).

![Accounts in the administration](admin-users.png "An account is selected under Users; the workspace groups it can manage stand on the right.")

Above the table stand three symbols:

- the plus (*Add user*) creates an account ([below](#add));
- the pencil (*Change user data*) changes the selected account ([below](#edit));
- a broken chain link appears when the selected account has orphaned sessions ([below](#orphaned)).

## Sessions {#sessions}

Every login in a browser is a session. The dots under *Sessions* show which ones an account has:

- **Active:** there was work there in the last 30 minutes.
- **Passive:** logged in, but more than 30 minutes without input; after seven days without input the session ends
  (see [Logging in, session and account](account.html#session)).
- **Grey** (*Inactive or offline*): neither an active nor a passive session.

If an account has several sessions of the same kind, their number stands at the dot; the hint on the dot names when
there was last work there. Sorted by this column, active accounts stand at the top.

A click on the dots opens "Sessions of" with the name: for each session its status and its last activity, the newest
at the top. *End* logs this session out, after a question; if there was work there in the last minutes, the question
says that unsaved changes are lost. Which browser or device is behind a session, the list does not show. One's own
session is called "This session" and has no button. In this way a lost device, for instance, can be logged out.

## Orphaned sessions {#orphaned}

An orphaned session has no valid login left and cannot be resumed; it only remains in the database. It has a dot of its
own in the row. A click on it deletes it after a question. The chain link above the table deletes every orphaned
session of the selected account; its other sessions remain.

## Creating an account {#add}

The plus opens *New user* with the fields *Login name*, *Last name*, *First name*, *Email*, *Note*, the tick
*System administrator* and *Password*.

- The login name consists of lower-case letters, including ä, ö, ü and ß, with at least three and at most 50
  characters.
- The password has at least three characters and no spaces. The eye in the field shows it; the button beside it
  (*Generate password*) creates one with eight characters and shows it straight away.
- *Create* stays grey as long as the login name, password or email address do not fit.

If there is an email template (see [Settings of the administration](admin-settings.html#email-template)), *Create and
send email* stands beside it. It creates the account and opens a message to the new person in one's own email
program, with the text of the template; name, login name and password are filled into it. The password thus stands
readable in the message. The studio itself sends nothing.

The roles in workspaces are then given by the admins of the workspace group (see
[Workspace group administration: layout and rights](group-admin.html#roles)).

## Changing account data {#edit}

The pencil opens *Edit user data* for the selected account, with the same fields. The password is called
*New password* here and stays empty if it is not to be changed. A new password ends every session of the account. If it
is set for one's own account, one is logged out oneself and logs in again.

Where there is an email template, *Save and send email* stands here too ([above](#add)). Without a new password, the
place of the password in the message stays empty.

Whether the person shows their email address to others in their workspaces is set by themselves (see
[Logging in, session and account](account.html#my-data)); the dialogue only mentions it.

The tick *System administrator* gives or takes the rights of the administration. For one's own account it is locked:
"You cannot remove your own system administrator rights."

## In which workspaces an account works {#workspaces}

The button under *Access* names in how many workspaces the account has a role. A click opens "Workspaces of" with
workspace group, workspace and role. The roles are not changed here but in the workspace group administration.

## Who manages a workspace group {#group-admins}

When an account is selected, every workspace group stands on the right under "Access rights for", each with a tick. A
tick makes the account an admin of this group; the ticked ones stand at the top. Saving is done with the round button.
Another row discards whatever is not saved.

The same works from the group, under *Workspace groups* (see [Workspace groups and
overviews](admin-groups.html#admins)).

## Deleting an account {#delete}

The bin at the end of a row deletes the account after a question. It is missing in one's own row.
