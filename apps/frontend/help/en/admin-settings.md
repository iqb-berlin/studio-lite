# Settings of the administration

*Settings* in the administration holds what applies to the whole studio: texts and appearance, the email template for
new accounts, details for the export and the metadata, categories for supplementary material and the size limits of
the technical validation.

## Saving {#save}

The settings stand on cards. Every card has its own button *Save*, which becomes active as soon as something on the
card has changed. If a card could not be loaded, a hint stands in it instead of the fields.

Texts, logo, colours and the general categories for supplementary material take effect only when the page is loaded
again; the cards say so after saving.

## Texts {#texts}

The card *Texts* has a tab for each language of the interface. An empty field in a language other than German shows
the German text.

![Texts](admin-settings.png "The card Texts with a warning on the home page.")

- **Name of the application:** stands in the header and in the box on the right of the home page.
- **HTML content for the home page:** the text in this box (see [Home page](start-page.html#app-info)). It is entered
  as HTML, without a preview.
- **HTML content for the legal notice/privacy page:** what *Legal notice/privacy* shows, also as HTML.

## Warning on the home page {#warning}

The *Warning on the home page* is a hint for everybody, for instance about maintenance. It stands with a bell in the
login and in *Select workspace* (see [Home page](start-page.html#warning)). An empty field shows no hint.

With *Show warning until*, a date and an *Hour* from 0 to 23, the hint disappears by itself afterwards. This time
applies to every language. If it lies in the past, the card says so. Without a date, the hint stays until its text is
deleted.

## Email template {#email-template}

The card *Email template for creating new users* has an *Email subject* and an *Email body* for each language. In the
text, `{{firstname}}`, `{{lastname}}`, `{{user}}` and `{{password}}` are replaced by the first name, last name, login
name and password of the new account. If there is a template, creating an account offers *Create and send email* (see
[Administration: accounts and sessions](admin-users.html#add)). The message comes in the language in which the
administration is being used; if there is no template for it, in German.

## Logo and colours {#logo}

*Upload logo* replaces the logo in the header with a picture of one's own, as PNG, JPEG, GIF, WebP or SVG. A preview
shows it. The bin (*Reset logo*) brings back the logo of the studio. The picture may be at most 20 MB large and at most
15200 pixels high and 25600 pixels wide. Otherwise it is not taken, and "File too large ( > 20 MB)", "Size not
permitted (maximum: 15200*25600px)" or, for another kind of file, "Permitted file types: png, jpeg, gif, webp, svg+xml"
appears.

*Background colour of the application* and *Background colour of secondary boxes* take a colour as written in CSS, for
instance `#e6f2f2`. The input is not checked.

## Animations and effects {#effects}

*Snow falling on the home page* lets snow fall on the home page (see [Home page](start-page.html#snowfall)).

## Parameters for the unit export {#unit-export}

Three addresses of schema files: *XSD path for Unit.xml*, *XSD path for Booklet.xml* and *XSD path for Testtaker.xml*.
They are written into the XML files the export for the testcenter creates (see
[Export for the testcenter](export.html)).

## Profile registry {#profiles-registry}

*URL of the CSV file* is the address of the list from which the studio knows its metadata profiles; the default is
`https://w3id.org/iqb/metadata-registry`. The workspace groups select their profiles from this list (see
[Settings of the workspace group](group-settings.html#profiles)). Without an address, there are no profiles to select.

## Missings profile {#missings}

*Coding: missings profiles* takes the missings profile as JSON in the field *IQB standard*: which codes stand for
missing responses. The codebook names them (see [Reports](reports.html#codebook)). If the field is not valid JSON,
"Not a valid JSON format" appears, and nothing is saved.

## Categories for supplementary material {#rich-note-tags}

Here stand the addresses of the vocabularies by whose categories supplementary material is arranged (see
[Supplementary material](rich-notes.html#categories)). They apply to every workspace group that names none of its own
(see [Settings of the workspace group](group-settings.html#rich-note-tags)).

## Unit validation {#unit-validation}

Under *Size of the units* stand three limits in kilobytes: *Medium from (KB)*, *Large from (KB)* and
*Very large from (KB)*, by default 200, 1024 and 5120. Below them, a unit counts as small. Each limit is a whole number
above 0 and greater than the one before; otherwise *Save* stays grey. The technical validation names the size of a
unit with this level (see [Technical validation](unit-check.html#content)).
