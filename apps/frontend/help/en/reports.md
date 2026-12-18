# Reports

Under *More functions* → *Reports* stand three reports on several units: *Metadata*, *Coding* and *Codebook*. All
roles may create them. They read the saved state (see [Saving, discarding, leaving](save.html#other-functions)).

## Metadata {#metadata}

*Metadata* first opens *Show metadata of units*, a selection of units (see [Selecting
units](add-delete.html#select)). *Show* then opens a table with two tabs:

- **Unit metadata:** one row per unit, one column per field of the unit profile;
- **Items:** one row per item, one column per field of the item profile.

![Metadata report](report-metadata.png "The metadata report with a filter.")

Each column sorts by a click on its heading. Where a metadata profile cannot be loaded at the moment, 'Metadata
profile "…" cannot be loaded at the moment' stands at the top; its columns are missing then. How the profiles come to
the metadata is described in [Metadata and items](metadata.html#profiles).

## Filtering and downloading {#filter}

- **Filter by...** searches all columns for the text entered.
- **Add filter** filters a *Metadata column* by a *Condition*, such as "contains", "is one of", "greater than" or "is
  empty"; *Apply filter* sets it. Each filter then stands as a field above the table, and a click on it changes it.
  Several filters apply together (AND); several values of one column count as OR. For durations, "minutes:seconds" is
  entered, 1:30 for instance.
- *Reset all filters* removes all filters.

Above the table stands how many rows are shown, such as "3 of 12 units". The download is an Excel file: *Download all
selected* downloads all rows of the tab, the other button only the filtered ones, such as "Download 3 filtered
results". The file follows the sorting of the table and is called something like "2026-12-16 unit metadata
report.xlsx".

## Distribution of the metadata {#diagram}

The distribution counts how many units or items of the workspace have which values of their metadata, such as how many
items there are for each content area and level of demand. It is not in the menu *More functions* but in the tabs of the
workspace: *Overview* above the list of units opens them, and under *Reports* → *Metadata*, *Distribution* changes
from the table to the distribution.

![Distribution of the metadata](report-diagram.png "Items by level of demand and educational standard, as bubbles.")

At first, all units are selected; *Choose units* narrows them down. What the distribution shows is set above it:

- **Units** or **Items:** what is counted.
- **X axis** and **Y axis:** one field of the metadata profile each, for items also the fields of their unit. *No
  field* on the Y axis shows one field alone. *Swap axes* exchanges the two.
- **Single terms:** A vocabulary with several levels first appears by its areas, such as the content areas; with the
  tick, the terms below them stand one by one.
- **The chart type**, as icons:

| Chart type | What it shows |
|---|---|
| *Bubbles* | how many units or items have the same two values; the more there are, the larger the bubble |
| *Points* | each unit or item as a point of its own, for numbers and durations exactly in its place |
| *Bars* | how many there are for each value; a second field divides the bars into colours |
| *Pie (one field only)* | the share of each value in percent |

A click on a bubble, a bar or a part of the pie lists the units behind it, each as a link. A click on a point opens its
unit.

- "no value" stands for units or items where the field is empty. Among the points they are missing where the field is a
  number or a duration; above the distribution stands how many there are.
- Where a field has several values, the unit or item counts for each of them. This, too, stands above the distribution.
- Bars and pie put rare values together under "Others" where there are too few colours for all.

The settings stand in the address: passed on as a link, it shows the same distribution. They are also kept on the way
to a unit and back. The choice of units is not one of them: it starts with all units each time.

*Refresh unit list* beside *Overview* loads the metadata again, such as when others have changed them meanwhile or where
"The metadata could not be loaded." stands.

## Coding {#coding}

*Coding* opens the *Coding report* on all units of the workspace, without a selection first. It has one row per
variable:

| Column | Content |
|---|---|
| *Unit* | key and name, as a link to the unit |
| *Variable* and *Variable type* | the variable and whether it is a base variable or derived |
| *Item* | the item the variable belongs to |
| *Validation* | "No problems" or the number of problems with *Error* or *Warning*; a click expands them |
| *Coding type* and *Coder training effort* | how coding is done and how much training the coding needs |

At first, only variables coded by rules are shown; the switch *Only variables coded by rules* shows all of them.
*Filter by...* searches all columns. A click on a column heading sorts by that column; *Validation* sorts errors before
warnings before rows without problems. Where no row is there, it says "The coding report has no entries." or, where the
filter or the switch hides them all, "No entries match the current display settings."

Unfolded, the column *Validation* names each problem with its kind, such as "Source missing", "Invalid regular
expression" or "Without codes and not derived", where needed with "Code: …"; the ⓘ beside it shows the technical type.
What causes the problems is described in the [technical validation](unit-check.html#coding).

A unit without a coding scheme is in the report only if it has something to code and the tab *Coding* is not hidden. Its
row then says under *Validation* "Create the coding scheme with schemer version 1.5 or later."; the same stands for a
scheme that is too old. Where the scheme cannot be read, it says "The coding scheme cannot be evaluated".

*Download* saves the rows shown, that is after the filter and the switch, as a CSV file ("Coding report.csv"), with the
additional column *Validation details*. Where no row is shown, the button is grey. Where the report does not load, "The
coding report could not be loaded." stands there with *Load again*.

## Codebook {#codebook}

*Codebook* opens *Export codebook*: on the left the selection of units, on the right what goes into the codebook.

- **Selection of variables:** *Only variables with codes*, *Closed-coded variables*, *Manually coded variables*,
  *Derived variables* and *General instructions for each variable*. Pointed at, each option says what it does.
- **Increased coder training effort:** all variables, only those with or only those without increased coder training
  effort.
- **Formatting:** *Show score*, *Code labels in capitals* and *Hide item–variable relation*.
- **Export format:** a Word document (DOCX) or JSON.
- **Missings profile:** which codes for missing responses the codebook names.

The open unit is preselected. *Export* downloads the codebook, with the date and the workspace in its name, such as
"2026-12-16 Codebook Fractions.docx". Where something in the open unit is unsaved, "Changes in the workspace must be
saved first." stands there, and *Export* only works after saving.

## From the report to the unit {#open-unit}

In the metadata report and in the coding report, the key is a link. It opens the unit in the workspace, to fill in a
missing entry or fix a problem of the coding, for instance.
