# Modules, widgets and resource packages

What the units need in order to run is installed by the administration: editors, players and schemers under *Modules*,
tools such as a calculator under *Widgets*, files such as GeoGebra that units load under *Resource packages*. What a
module is, is described in [The studio at a glance](overview.html#modules).

## Modules {#modules}

*Modules* lists the installed modules in three tables: *Player (preview)*, *Editor* and *Schemer (coding)*. Above them
stands how many there are of each kind. With *All*, *Player*, *Editor* and *Schemer*, only one of the tables is shown;
this clears every selection.

![Modules](admin-modules.png "The installed modules, separated by kind.")

The columns are *Name*, *ID*, *Model*, *Version*, *API version* (the version of the Verona specification),
*Date/time*, *Size* and *Help*. A click on the name downloads the module as a file.

- **Uploading:** the symbol with the cloud (*Upload/update module(s)*) takes one or more files. Every minor version of
  a module is an entry of its own; a newer patch version replaces the older one of the same minor version. What is not
  taken stands with its reason in the list of files (see [Messages when uploading](#upload-messages)).
- **Deleting:** the ticks in front of the rows select modules; *Delete selected* deletes them after a question.
- **Help:** once all files are processed, *Address of the help* asks for the address of the help of every module
  uploaded, with a field for each. The field holds the address the module already has or takes over from the highest
  installed version of the same module, else one the studio knows (so far those of the aspect editor and player
  and of the IQB Schemer), else nothing.
  *Check* opens the address for the version of the module and the language of the interface in a new tab. *Save* keeps
  the addresses, *Cancel* leaves everything as it is. Later, the pencil in the column *Help* changes the address. It
  appears in the help window under *Module* (see [Studio help](index.html#module-help)). In the address, `{version}` is
  replaced by the version of the module and `{lang}` by the language of the interface. Only `https:` addresses are
  possible. An emptied field removes the address.

## Which version a unit gets {#versions}

A unit names its modules with their version. If exactly this version is not installed, but a later minor version of the
same module is, such as 2.6 instead of 2.5, the studio works with that one and says so in the properties of the unit
(see [Properties and actions](unit-properties.html#modules)). Which modules a new unit is created with is set by each
workspace in its settings (see [Workspace settings](workspace-settings.html#modules)). There is no default for the whole
studio for modules.

If a module is deleted that units or workspaces use, their settings show a hint afterwards. The technical validation
names the units whose modules are missing (see [Technical validation](unit-check.html#modules)).

## Widgets {#widgets}

Widgets are tools a unit can open while it is being worked on, for instance a calculator, a periodic table or a
molecule editor. *Widgets* lists them in a table for each kind. They are uploaded, downloaded, deleted and given the
address of their help like modules; the tab takes no files other than widgets.

If a widget a unit needs is missing, the technical validation reports "widget, not installed", and the preview says so
(see [Editor, preview and coding](modules.html#widgets)).

## Resource packages {#packages}

A resource package is a zip file named `….itcr.zip` that units load, for instance GeoGebra. Units name a resource
package only by its **package name**, not by its file name. *Resource packages* lists the installed ones with *File*,
*Package name*, *Default* and *Uploaded on*.

![Resource packages](admin-packages.png "An installed resource package, the default for its package name.")

- **Uploading:** the symbol with the cloud (*Upload/update resource package*) opens *Upload resource package*. The
  package name is suggested from the file name and can be changed: 1 to 100 characters, without "/". The first
  resource package of a package name becomes its default. What is not taken stands with its reason in the list of files
  (see [Messages when uploading](#upload-messages)).
- **Replacing:** if the file has the same name as an installed resource package, the button is called *Overwrite*; the
  dialogue names the workspace groups that get the resource package in its new form at once.
- **Changing the package name:** the pencil beside the package name changes it. While the resource package is in use,
  as the default or selected by a workspace group, this is locked, and the dialogue says what has to be changed first.
- **Default:** a filled star marks the default of a package name. A click on the empty star of another resource package
  makes it the default after a question. Every workspace group that follows the default gets it at once; groups with a
  fixed version keep theirs (see [Settings of the workspace group](group-settings.html#packages)).
- **Downloading:** a click on the file name.
- **Deleting:** set ticks, then *Delete selected*. If a selected resource package is in use, nothing is deleted.

Above the table stands how many resource packages are selected and, with a filtered table, how many of them are
hidden; *deselect hidden ones* deselects those. The switch "The tick in the header only affects the entries shown" sets
whether the tick in the head of the table selects and deselects only the resource packages shown or all of them.

## Messages when uploading {#upload-messages}

What is not taken when uploading modules, widgets and resource packages stands with its reason in the list of files:

| Message | Meaning |
|---|---|
| "Not installed: the newer version … is already installed." | A newer patch version of the same minor version is installed. |
| "Not installed: the file is not a Verona module." | |
| "Not installed: the file is not a module of the kind this page manages." | A widget was uploaded under *Modules*, or a player, editor or schemer under *Widgets*. |
| "Not installed: the file name does not end with ".itcr.zip"." | |
| "Not installed: this file name is not allowed for a resource package." | The file name begins with a dot, for instance. |
| "Not installed: the file was not recognised as a zip file.", "Not installed: the file is not a readable zip archive." | |
| "Not installed: a resource package of this name has been installed in the meantime." | While the dialogue was open, a resource package with the same file name was installed. |
| "Error: the server reports a problem with the database, or the file is too large." | |
