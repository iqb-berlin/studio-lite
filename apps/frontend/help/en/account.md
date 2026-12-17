# Logging in, session and account

This chapter explains how to log in and out, how long a session lasts, what the messages at the top of the page mean and
what can be changed in one's own account.

## Logging in {#login}

One logs in on the home page in the box *Login*, with the login name and the password. *Log in* becomes active as soon
as both fields are filled in. Enter in the name field moves on to the password field.

![Login](login.png "The box Login on the home page.")

If the login fails, "Login failed" appears briefly, without a reason. Mostly the name or the password is misspelt.

In a studio without any account, the box is called "Create the first user account". Whoever logs in there creates the
first account with it, with the rights of the administration (see
[The first account](admin-users.html#first-account)).

## Forgotten password {#forgotten-password}

The login has no way to reset a forgotten password or to request an account. A new password is set by the
administration (see [Changing account data](admin-users.html#edit)).

## Logging in through a link {#direct-link}

A link to a workspace or a unit leads to the home page without a login. After the login, the target of the link opens.

A link with only a name after `#/` fills in the login name already. Then only the password field is visible, with the
hint "You opened this application through a direct link. You still need to enter a password." The links of reviews come
like this, for instance; their password is passed on by those who created them. Whoever is logged in already sees their
own home page instead of the question and has to log out first.

## The session {#session}

The narrow bar below the header shows how long the session still lasts:

- **Active:** every input with the mouse, the keyboard or a finger extends the session by 30 minutes. The dark part of
  the bar shows what is left of it.
- **Passive:** after 30 minutes without input, the dark part has gone and the lighter bar shrinks. The session then lasts
  up to seven days after the last input; every new input makes it active again.
- **End:** once the lighter bar is empty as well, one is logged out.

Input in other tabs of the same browser counts as well. Whoever is logged in through the link of a review has no bar.

## Logged out automatically {#logged-out}

One is logged out not only with *Log out*, but also

- when the session has run out;
- when the server no longer extends the login;
- when the password was changed, in another browser as well;
- when someone logged out in another tab of the same browser.

Afterwards, the login is shown again. Whatever was not saved is lost.

## Several tabs and browsers {#tabs}

All tabs of a browser share one session and one account. Another browser or a private window has a session of its own.

Logging out in one tab, or logging in with another account, applies to all tabs of the browser. The other tabs reload and
report: "There was a login or logout in another window of this browser. This window has therefore been reloaded; anything
not saved here has been discarded."

A unit is edited in one tab only (see [Edit lock](unit-lock.html#one-browser)).

## Server not reachable {#server-unreachable}

If the server does not answer when the studio opens, the home page shows the box *Server not reachable*: "Your login
cannot be checked at the moment because the server does not answer."

- *Try again* starts the studio anew, on the page that was to be opened.
- *Log out* leads to the login. The session on the server remains.

## Messages at the top of the page {#errors}

If something goes wrong while loading or saving, a box with a red border appears at the top of the page, for instance:

- "General error (is the server reachable?)" or "Error in the network connection": the server cannot be reached.
- "Data/object not found.": something no longer exists, because it was deleted in the meantime, for instance.
- "You do not have permission for this action.": the role is not enough for it (see
  [Roles and rights](roles.html#no-access)).
- "Please log in for this action." or "Login expired. Please log in again.": the login is no longer valid. The button
  *Log in* logs out without asking; after the new login, one returns to where one was.

Identical messages stand there only once. The hint shown when the mouse points at a message gives the technical message.
The ✕ (*Hide error message*) closes the box.

## Please reload the application {#reload}

After an update of the studio, the server no longer accepts requests of the old version and reports "Please reload the
application.". Reloading in the browser fetches the new version. Whatever was not saved before is lost.

## Language {#language}

The language icon in the header (*Select language*) opens the list of languages; the selected one bears a tick. On a
change, the page reloads in the new language and with its date format. If a unit is unsaved, the studio asks first.

Texts of the administration, such as the legal notice or the introduction, appear in the selected language if the
administration has entered them for it, otherwise in German.

## The menu of the account {#user-menu}

The account icon in the header (*Profile*) opens the menu of one's own account. At the top stand the name, for accounts
of the administration the note on their rights, and the version of the studio. Below: *Change password*, *Change my
data* and *Log out*.

![Menu of the account](user-menu.png "The menu of the account.")

## Changing the password {#password}

*Change password* asks for the old password and twice for the new one. The password must be at least three characters
long and must not contain spaces. *Save* becomes active as soon as everything is right.

![Change password](change-password.png "The dialogue Change password.")

A new password ends all sessions of the account, in every browser: "New password saved. Please log in again." If the
change fails, it only says "Could not change password."; mostly the old password was wrong.

## Changing one's own data {#my-data}

*Change my data* opens the dialogue of the same name: last name, first name, email address and a note. The login name
cannot be changed.

- Others in the shared workspaces see the email address only with the tick at "I agree that my email address is visible
  to others in my workspaces."
- The note stands in the list *Users* of the workspaces, in the column *Note/description*.

## Logging out {#logout}

*Log out* in the menu of the account asks "Do you want to log out?". Logging out applies to all tabs of the browser. In
other browsers one stays logged in; there the session ends only with a logout of its own, when it runs out or with a new
password.
