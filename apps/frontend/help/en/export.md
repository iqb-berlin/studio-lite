# Export for the testcenter

*Export* under *More functions* downloads units as one ZIP file. The file can be uploaded to the testcenter, imported
into another studio (see [Importing](add-delete.html#import)) or kept. All roles may export. The saved state is
exported (see [Saving, discarding, leaving](save.html#other-functions)).

## Layout {#layout}

The dialogue *Download unit(s) as a file* has two halves: on the left the selection of units (see [Selecting
units](add-delete.html#select)), with the open one preselected; on the right what goes into the file.

![Export](export.png "The dialogue Download unit(s) as a file.")

On the right, one below the other, stand:

- *Export format* and *Additional files*;
- *Testtaker settings*: logins for the testcenter;
- *Booklet settings*: the booklet, active only when logins are generated.

*Download* starts the export. The studio shows the progress and saves the file under a name such as
"2026-12-16 studio unit download.zip", with the date of the day. The export goes on even when a unit is opened
meanwhile.

## Format and additional files {#files}

- **Export format:** *XML* is the format the testcenter reads. *JSON (experimental)* is a newer format that the studio
  itself imports again. The booklet and the testtakers file (see [Logins](#logins)) stay XML even then.
- **Additional files:** one file each for metadata and items (together in XML, separate in JSON), the coding scheme,
  the comments and the supplementary material. A box becomes active and ticked as soon as a selected unit has something
  for it; the tick can be removed. Where none has anything, it is grey, and below it stands, for instance, "None of the
  selected units has comments". With the comments stands "Note: votes (thumbs up/down) are not included in the export."
- **Add player** adds the players of the units. A unit without a valid player then cannot be selected: "Only units with
  a valid player can be selected". Where no unit of the workspace has one, the box is grey.
- **Add widgets** adds the widgets the selected units need; otherwise it is grey ("None of the selected units needs a
  widget").

## Logins {#logins}

Under *Testtaker settings* → *Generate logins*, the number of logins the testcenter gets per mode is entered:

- *Logins for review* (`run-review`): for looking through;
- *Logins for monitors* (`monitor-group`): for observing the group;
- *Logins for testing* (`run-hot-return`): for the test itself.

As soon as a number is greater than zero, a testtakers file and a booklet go into the ZIP file. The studio generates
the login names and passwords. *Without password (login name only)* leaves out the passwords; the login names become
longer instead.

Below stand the *Label of the group in the testtakers file (optional)*, preset to "Gruppe 1", and the *Visibility of the
booklet for monitors*, which can only be selected with logins for monitors. Offered are *visible*, *collapsed* and
*hidden*, as the testcenter names them; without an entry, what the testcenter intends applies. Without *Add player*,
"The export contains no players. They must already be present in the testcenter." stands there.

## Booklet and procedure {#booklet}

The *Booklet settings* apply to the booklet created with the logins:

- The **ID** is required and may only contain A–Z, a–z, digits, `_` and `-`; it is also the name of the booklet and
  testtakers file. The default is `booklet1`. Where it is empty or invalid, *Download* stays grey.
- The **display name** is free.
- Below follow the parameters of the testcenter for the procedure, such as *How the pages of a unit are shown* or
  *Buttons for navigating between units*. Each shows its default ("Default: …"); what stays empty is left to the
  testcenter.

## Problems before export {#problems}

Before the file is created, the studio checks the selected units. Where it finds something, *Problems before export*
appears with the units concerned, depending on the case:

- Two variables have the same ID. In XML, the testcenter does not accept such units from version 19 onwards; in JSON,
  programs that match variables by their ID may confuse the two.
- The schemer rejects the coding scheme, or it cannot be read; checked only when the coding scheme goes along.
- In the XML format: the key is not a valid ID in the XML.

The other units are not affected. *Export anyway* downloads everything, *Cancel* leads back to the export dialogue.
The [technical validation](unit-check.html) shows the same findings at each unit, with the way to fix them. Where the
check could not run, this stands at the bottom of the export dialogue.

What did not work in the export itself stands in the ZIP file in `_export-report.json`.
