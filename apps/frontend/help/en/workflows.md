# Workflows

Some work leads through several chapters and sometimes through several hands. Such workflows stand here step by
step; what a step asks for in detail is said in the linked chapter. The words are explained in
[Glossary](glossary.html).

## From a new unit to the testcenter {#unit-to-testcenter}

1. In the workspace, a new unit is created with the plus below the list. It gets the default modules and is in editing
   straight away (see [A new unit](add-delete.html#new)).
2. In the *Editor* tab, the content is designed and kept with *Save* (see [Editor](modules.html#editor) and
   [Saving](save.html#save)).
3. The coding scheme is made in the *Coding* tab. In the *Preview*, the unit is played through; *Check coding* shows how
   one's own responses would be coded (see [Coding](modules.html#coding) and [Preview](modules.html#preview)).
4. Metadata and items are entered in the *Metadata* tab, as far as the workspace provides a profile (see
   [Metadata and items](metadata.html)).
5. The technical validation in the *Properties* shows what is still missing. Errors are fixed, warnings checked (see
   [Technical validation](unit-check.html)). The status of the unit can make the progress visible to everybody (see
   [Properties and actions](unit-properties.html#settings)).
6. For an assessment, the unit goes into a review (see [below](#review)); finished units go into the drop box (see
   [below](#hand-over)).
7. For the testcenter, the units are exported, with players, logins and booklet if wanted (see
   [Export for the testcenter](export.html)).

## Having units assessed {#review}

1. Admins of the workspace open the dialogue *Manage reviews* under *More functions* with *Reviews* and add a review
   (see [Adding](reviews.html#add)).
2. The units are ticked; units ticked later come at the end of the review (see [The units](reviews.html#units)).
3. A name and a password are entered, along with what those looking through it see and whether they can comment; then
   it is saved (see [Name, password and what is shown](reviews.html#settings)).
4. Whoever has a role in the workspace finds the review on the home page. All others are sent the link, and the
   password separately (see [Sharing](reviews.html#share)).
5. Those looking through it move from unit to unit and comment (see [Looking through a review](review.html)).
6. Their comments stand with the units in the *Comments* tab (see [Comments from a review](comments.html#review)).

## Handing units to another team {#hand-over}

1. The admins of the workspace group set a drop box for the workspace (see
   [The drop box](group-workspaces.html#drop-box)).
2. In the workspace, the units are sent to the drop box with *Submit*. Any role is enough for that (see
   [Submitting](move-copy-submit.html#submit)).
3. In the drop box, the other team works on the units, with its roles there.
4. With *Return*, each unit goes back to the workspace it came from (see [Returning](move-copy-submit.html#return)).

Units are copied into workspaces in which one is an admin; they are moved when one is an admin in both (see
[Moving, copying, submitting, returning](move-copy-submit.html)).

## Setting up a workspace {#new-workspace}

1. The admins of the workspace group create the workspace in the workspace group administration. It is empty, and
   nobody has a role there (see [Creating a workspace](group-workspaces.html#add)).
2. They give the roles, per person or per workspace (see [Giving roles](group-admin.html#roles) and
   [Who works in the workspace](group-workspaces.html#roles)).
3. In the workspace settings, they set the modules for new units, the metadata profiles and the tabs that are shown
   (see [Workspace settings](workspace-settings.html)).
4. If needed, they select a drop box (see [The drop box](group-workspaces.html#drop-box)).

## Setting up a new studio {#new-studio}

1. The first login creates the first account, with the rights of the administration (see
   [The first account](admin-users.html#first-account)).
2. The administration uploads the modules, and widgets and resource packages if needed (see
   [Modules, widgets and resource packages](admin-modules.html)).
3. In the settings, it enters the texts of the home page, and if needed an email template, the profile registry and
   the missings profile (see [Settings of the administration](admin-settings.html)).
4. It creates the accounts (see [Creating an account](admin-users.html#add)) and the workspace groups with their admins
   (see [Workspace groups](admin-groups.html#groups) and [Who manages a group](admin-groups.html#admins)).
5. The admins of the workspace groups select the metadata profiles and the states of their group (see
   [Settings of the workspace group](group-settings.html)) and set up the workspaces (see [above](#new-workspace)).

## Taking a person on {#new-person}

1. The administration creates the account. With an email template, *Create and send email* opens a message with the
   login data in one's own email program (see [Creating an account](admin-users.html#add)).
2. The admins of the workspace group give the person roles in the workspaces (see
   [Giving roles](group-admin.html#roles)).
3. The person logs in; their workspaces stand on the home page (see [Logging in](account.html#login) and
   [Home page](start-page.html)).
4. In the menu of the account, they change their password (see [Changing the password](account.html#password)).

## A person leaves the team {#leaving}

- If the account stays for other work, the admins of the workspace group take the person's roles away; without a role,
  they have no access to a workspace (see [Giving roles](group-admin.html#roles)). If they manage a workspace group,
  the administration takes this right away (see [Who manages a workspace group](admin-users.html#group-admins)).
- If the account is no longer needed, the administration deletes it (see
  [Deleting an account](admin-users.html#delete)).
- If the person is still editing a unit, the admins of the workspace group can revoke the editing (see
  [Revoking an editing](group-units.html#revoke)).

## Updating a module {#module-update}

1. The administration uploads the new version. A newer patch version replaces the older one of the same minor version,
   such as 2.5.1 replacing 2.5.0; every other version is added as an entry of its own (see
   [Modules](admin-modules.html#modules)).
2. The admins of the workspace group set the new version for new units in the workspace settings (see
   [Default modules](workspace-settings.html#modules)).
3. Existing units keep their version until another one is selected and saved in their properties (see
   [Verona modules](unit-properties.html#modules)). The technical validation points out newer versions (see
   [Modules](unit-check.html#modules)).
4. If the old version is deleted, units that name it carry on with a later minor version of the same module, such as
   2.6 instead of 2.5. A new major version such as 3.0 does not step in; such units need another module in their
   properties (see [Which version a unit gets](admin-modules.html#versions)).

## Taking units over from another studio {#from-other-studio}

1. In the other studio, the units are exported (see [Export for the testcenter](export.html)).
2. Here, admins of the workspace import the ZIP file (see [Importing](add-delete.html#import)).
3. The report after the import names what was not taken over, such as players in the file: modules are installed only
   by the administration (see [The report after the import](add-delete.html#import-report)).
4. The technical validation shows missing modules and resource packages at each unit (see
   [Technical validation](unit-check.html#modules)).
5. The administration installs what is missing (see [Modules, widgets and resource packages](admin-modules.html)).
