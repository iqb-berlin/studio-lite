# Supplementary material

The tab *Supplementary material* holds what belongs to a unit without being part of it: explanations, competence
descriptions, sources, links to material. It is ordered by categories. New workspaces hide the tab; it is shown again in
the settings of the workspace (see [Showing and hiding tabs](workspace-settings.html#tabs)).

![Supplementary material](rich-notes.png "Supplementary material under two of three categories; the third is still empty.")

## Categories {#categories}

The categories are set by the system administration for everyone (see
[Settings of the administration](admin-settings.html#rich-note-tags)). The admins of a workspace group can set
categories of their own in its settings, which then apply to all workspaces of the group (see
[Settings of the workspace group](group-settings.html#rich-note-tags)). The categories form a tree:

- The top categories are always shown, even without supplementary material. This shows what a unit is meant to be
  described by.
- Subcategories appear only if something stands under them.
- Supplementary material whose category no longer exists is not lost: it stands under *Supplementary material without a
  category*, with the hint *Former category:* and its old name.

## Adding supplementary material {#add}

The plus at a category opens the dialogue *Add supplementary material*:

- **Category:** preselected is the one the plus stood at; offered are the categories under the same top category.
- **Supplementary material:** the text, with a toolbar for formatting, colours, lists and images; images have the same
  limits as in comments (see [Writing a comment](comments.html#write)). Pasted lines like "a)", "b)" become a list. Here
  too, *Link to item* links the material to items of the unit. Lists have two buttons, *List (bulleted)* and *List
  (numbered)*. The arrow beside each selects the kind of marker: dot, circle or square, or digits, letters, Roman
  numerals and Greek letters.
- **Links:** *Add link* adds a link, with *URL*, *Type*, *Label* and *Description*. Seven kinds are offered as type, from
  *Competence description* to *Example unit (practice)*. *Remove link* takes it out again.

*Add* is grey while there is neither text nor item nor link, and while a link lacks its *URL* or *Label*. The
supplementary material is saved as soon as the dialogue closes with *Add*; it does not need *Save* in the bar.

## Changing and deleting {#edit}

The pencil at a piece of supplementary material opens *Edit supplementary material*, with the same fields; *Save* closes
it. The bin deletes after the question "Delete this supplementary material?". This too takes effect at once.

## Who changes supplementary material {#who}

Every role can read it. Adding, changing and deleting:

- **Developers and admins** after *Edit*, like the other tabs (see [Edit lock](unit-lock.html)).
- **Admins of the workspace group** also without a role of their own that edits, as long as nobody else is editing the
  unit (see [What the lock protects](unit-lock.html#protected-free)).

## When the supplementary material does not load {#not-loaded}

"The supplementary material could not be loaded." means: the server's answer did not arrive. Errors when saving and
deleting are reported likewise. Opening the unit again or reloading the page usually helps.
