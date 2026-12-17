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
*Filter by...* searches all columns. *Download* saves the report as a CSV file ("Coding report.csv"). Where the coding
scheme of a unit is too old or cannot be read, the column *Validation* says so. Where the report does not load, "The
coding report could not be loaded." stands there with *Load again*.

## Codebook {#codebook}

*Codebook* opens *Export codebook*: on the left the selection of units, on the right what goes into the codebook.

- **Selection of variables:** *Only variables with codes*, *Closed-coded variables*, *Manually coded variables*,
  *Derived variables* and *General instructions for each variable*. Pointed at, each option says what it does.
- **Formatting:** *Show score*, *Code labels in capitals* and *Hide item–variable relation*.
- **Export format:** a Word document (DOCX) or JSON.
- **Missings profile:** which codes for missing responses the codebook names.

The open unit is preselected. *Export* downloads the codebook, with the date and the workspace in its name, such as
"2026-12-16 Codebook Fractions.docx". Where something in the open unit is unsaved, "Changes in the workspace must be
saved first." stands there, and *Export* only works after saving.

## From the report to the unit {#open-unit}

In the metadata report and in the coding report, the key is a link. It opens the unit in the workspace, to fill in a
missing entry or fix a problem of the coding, for instance.
