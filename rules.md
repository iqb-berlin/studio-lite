# Project Rules & Best Practices

## General Frontend Rules

### Internationalization (i18n)
- **Rule**: Every user-facing text in the frontend MUST be managed through translation keys, in `assets/i18n/de.json` and in every other language file (`en.json`). A new text goes into all of them; `translation-files.spec.ts` fails otherwise and names the missing keys. Terms and style rules are in `TRANSLATION.md`.
- **Rationale**: Hardcoded strings are strictly forbidden as they prevent proper localization and make the codebase harder to maintain.
- **Preferred Solution**: Use the `translate` pipe in templates or the `TranslateService` in components to retrieve localized strings.
- **Exception**: The names of the languages in the language menu stand in `UI_LANGUAGES` (`libs/shared-code`), each in its own language. They are not translated: whoever is looking for their language has to recognise it whatever language the page is in (#2175).

### Help: A Chapter Changes with What It Describes
- **Rule**: A change to behaviour or to the interface that a chapter of the help describes (`apps/frontend/help/<language>/*.md`) changes the chapter in the same pull request, in every language. A screenshot that shows what changed is taken anew with `npm run help-screenshots`, which runs the scenes in `apps/frontend-e2e/src/e2e/ui/help/` against a running API and puts the screenshots into `apps/frontend/help/img/`.
- **Rule**: A chapter explains in the passive voice what a person sees and what happens ("*Bearbeiten* locks the unit"), not in commands ("Click …"). The interface elements are named as `de.json`/`en.json` name them; English follows `TRANSLATION.md`.
- **Rule**: Examples and screenshots use invented people, workspaces and units only, and every screenshot comes from a scene: one taken by hand differs in size and data from the rest and cannot be taken again.
- **Rule**: Every heading below the title carries a fixed id at its end, the same in every language: `## Eine Aufgabe öffnet zum Lesen {#read-only}`. The studio opens a chapter at a section by it; a renamed id breaks those links. `help-files.spec.ts` checks that every language has the same chapters, sections and screenshots.
- **Rationale**: The help is read where the studio is used. A chapter that describes yesterday's interface misleads more than no chapter: its readers do what it says and wonder why the studio does something else.

## TypeScript & Angular

### Performance: Template Bindings
- **Rule**: Avoid binding functions or getters directly in Angular templates (e.g., `[checked]="isRouteHidden('editor')"`). 
- **Important**: This also applies to array methods like `[].includes()` or `[].some()` and the creation of object/array literals within the template (e.g., `[class.x]="['a', 'b'].includes(v)"`).
- **Rationale**: Direct function calls in templates are executed on every change detection cycle, which can severely impact performance.
- **Preferred Solution (Pipes)**: Use **Pure Pipes** for data transformation in templates (e.g., `[navTabs]="navTabs | filterHiddenTabs:hiddenRoutes"`).
  - Pure pipes are only re-evaluated when their input references change, providing built-in memoization.

### State: Signals
- **Rule**: New state in the frontend is held in signals (`signal`, `computed`, handed out read-only with `asReadonly()`). Events and HTTP requests stay observables; where RxJS code needs a signal as a stream, `toObservable` bridges it.
- **Rationale**: Angular is moving to signals and the studio will follow; what is written in signals now need not be rebuilt later. A signal also always has a current value, so a reader that comes late still gets it, while an event sent before anyone subscribed is lost (#1290).
- **Note**: Reading a signal in a template (`[disabled]="!unitStores.changed()"`) is not a function call in the sense of *Performance: Template Bindings*: Angular tracks the read, and a `computed` is evaluated again only when what it depends on changes.

### Subscription Management
- **Rule**: Use the `ngUnsubscribe` + `takeUntil` pattern for all subscriptions in Angular components.
- **Rationale**: This ensures that subscriptions are automatically cleaned up when a component is destroyed, preventing memory leaks and unexpected behavior from asynchronous callbacks.
- **Preferred Solution**:
  - Define `private ngUnsubscribe = new Subject<void>();` as a class property.
  - Use `.pipe(takeUntil(this.ngUnsubscribe))` consistently before calling `.subscribe()`.
  - Implement `OnDestroy` and emit a value to `ngUnsubscribe` in `ngOnDestroy()`:
    ```typescript
    ngOnDestroy(): void {
      this.ngUnsubscribe.next();
      this.ngUnsubscribe.complete();
    }
    ```

### Dialog Results: Only the Confirming Button Confirms
- **Rule**: Act on a dialog's result only when it is what its confirming button returns: `result === true` for `ConfirmDialogComponent`, the returned data (an object, a form) for a dialog that hands data back. `result !== false` on its own is not such a test.
- **Rationale**: A `MatDialog` closed by Esc, by a click beside it or by navigation returns `undefined`, and `undefined !== false`. Written that way, a dismissed confirmation discarded unsaved work and deleted reviews and modules, and dismissed data dialogs ran on with `undefined` (#1844). The pattern had been fixed once before (79842c1c4) and came back with new dialogs.

### Sorting: One Comparison for Text
- **Rule**: Text a person reads — names, keys, item ids — is sorted with `compareText` or `byText` from `@studio-lite/shared-code`, in the frontend and in the API alike. Not with `<`, a `.sort()` without a comparison, `localeCompare`, or an `order` on a text column of a database query.
- **Rule**: A Material table gets a `TextSortTableDataSource`, not a `MatTableDataSource` — ESLint rejects `new MatTableDataSource` in the frontend. A column that shows something other than it holds — a link, a number that arrives as text — says what it sorts by in a `sortingDataAccessor`.
- **Rationale**: Sorted by character code, every upper-case name stands before the lower-case ones, umlauts stand behind z and `Unit10` before `Unit2`. And several tables show the order the API sent until a column header is clicked: if the two sides compare differently, the rows move on that click (#1872).

### Unit Testing: Asynchronous Tests
- **Rule**: Prefer `fakeAsync` and `tick()` over `async/await` with `setTimeout` or manual `wait()` helpers for testing asynchronous logic.
- **Rationale**: 
  - `fakeAsync` allows for synchronous-like control over virtual time, making tests significantly faster by not actually waiting for real time to pass.
  - It prevents "Exceeded timeout" errors in CI environments, which are often caused by slow execution or high resource contention.
  - Manual `wait()` functions (using `setTimeout`) make tests non-deterministic and hard to maintain.
- **Implementation**:
    ```typescript
    it('should handle async logic', fakeAsync(() => {
      component.doSomethingAsync();
      tick(200); // Advance virtual time by 200ms
      fixture.detectChanges();
      expect(component.result).toBe(true);
    }));
    ```

### Modern Angular Control Flow
- **Rule**: Use the built-in control flow syntax (`@if`, `@for`, `@switch`) instead of structural directives like `*ngIf`, `*ngFor`, or `*ngSwitch`.
- **Rationale**: The new control flow is more efficient, type-safe, and reduces the need for `CommonModule`.

### No $any() in Templates
- **Rule**: Avoid using `$any()` in templates to bypass type checking.
- **Rationale**: `$any()` is the template equivalent of `any` in TypeScript and defeats the purpose of type-safe templates.
- **Preferred Solution**: Use a custom `cast` pipe or a dedicated getter in the component to provide typed access to complex structures (like `FormGroup` within a `FormArray`).
### Unit Testing Policy
- **Rule**: A unit test checks behaviour that can be wrong: a decision (a branch, a calculation, a mapping), an error path, an authorisation, or a bug that has already happened. It is written from what a caller can observe — what is returned, emitted, rendered or sent — not from the lines of the implementation. What the code only copies from its own source, such as a fixed URL or a constant, is no behaviour of its own.
- **Rule**: A change to business logic or a security flow comes with a test that fails without the change: a unit test, or an e2e test where only the running API shows the change (a query, a URL). A fixed bug gets a test that names its issue (`#1844`).
- **Rule**: A new class or function with behaviour of its own (directive, pipe, service, guard, controller, a class in `classes/`, a function in `utils/`) gets a `.spec.ts` that tests that behaviour; where nothing could be wrong, there is no spec. A component always has its spec, as it has its `.scss` (see *Component Structure*); without behaviour of its own, `it('should create')` is its only test.
- **Not this**:
  - A test that only checks that the instance exists (`should create`, `should be created`, `should be defined`) beside other tests: each of them creates the instance anyway.
  - A test without an assertion.
  - A test that restates the implementation: the controller passes its arguments to the service and returns its answer; the backend method requests the URL written in it and answers `false` on an error, as every backend method does; the mocked repository returns X and so does the service. It breaks with every refactoring and cannot see whether the URL matches the API or the query the database — only the e2e tests in `apps/frontend-e2e` run against the real ones.
  - Constants and framework wiring: the length of a list held in a field, that an injected service is defined, that `ngOnInit` defers its work with `setTimeout`.
  - The same call with the same assertions in a second test.
- **Still this**:
  - The guards of a controller method (`Reflect.getMetadata('__guards__', …)`): they are its authorisation, and no other unit test sees them.
  - A method that passes something on but assembles it first (query parameters, a body built from several values, an answer it reshapes) is tested for the assembly.
  - That a caller reaches for code moved out of it (see *Responsibility*): one test per seam.
- **Note**: Coverage shows what no test reaches; whether that needs a test, this rule decides. A test written only to reach a line is the test it excludes.
- **Mocking**: Use `createMock<T>()` from `@golevelup/ts-jest` for NestJS tests to ensure type-safe mocking.
- **Rationale**: A test that restates the code doubles the cost of every change to it and catches nothing. A spec demanded for every class and a test for every public member produced such tests by the hundreds (#1939).

### End-to-End Tests
- **Rule**: An e2e test checks a path through the interface and the running API — what no unit test can see. What a unit test or a spec in `e2e/api` already checks, it does not check again.
- **Rule**: Test data comes from the API commands in `support/` (`cy.*API`, `createTestBaseAPI`). Only what the spec checks goes through the interface; a spec that is about the coding report does not click its user, group and workspace into being.
- **Rule**: A UI spec does not test the API itself: status codes, permissions and error cases belong in `e2e/api`. It asserts that its setup succeeded, so that a failure shows where it happened, and it may read back through the API what the interface saved.
- **Rule**: Specs in `e2e/ui` import nothing from `e2e/api`, nor the other way round. What both need lives in `support/`.
- **Rule**: A spec does not reset the database at its end. The hook in `support/e2e.ts` resets it and empties the storage before every spec, so that a spec that fails before its end takes no other with it (#2028). The reset leaves the Verona modules, as well as settings and metadata profiles; a spec removes the modules it installed. The reset writes the vocabularies the test profiles name from `fixtures/metadata-vocabularies.json`, so that no spec waits for their hosts (#2428).
- **Note**: Creating users, groups and workspaces and uploading modules through the interface stays checked once, in the admin and group-admin specs.
- **Rationale**: Cypress recommends specs that run in isolation and state that is set up programmatically, not through the interface ([best practices](https://docs.cypress.io/app/core-concepts/best-practices#Organizing-Tests-Logging-In-Controlling-State)). A test base clicked through the admin screens cost half a minute per spec, and to save it, fourteen files came to share one spec and its data (#1967).


### Type Safety: Avoid `any`
- **Rule**: Do NOT use the `any` type.
- **Rationale**: `any` disables TypeScript's type checking, leading to runtime errors and making the codebase harder to maintain.
- **Solution**: 
  - Use specific DTOs or interfaces from `@studio-lite-lib/api-dto`.
  - Use structural typing (e.g., `{ id: number; name: string }`) when a full interface isn't available.
  - Use `unknown` with type guards if the type is truly dynamic.
  - In unit tests, use `createMock<T>()` from `@golevelup/ts-jest` to create properly typed mocks (e.g., `createMock<Workspace>({ groupId: 2 })`). This is the preferred approach over object literals with `as any` or `as unknown as Type`.
- **Rule**: NEVER use `// @ts-ignore` or `// @ts-nocheck`.
  - **Rationale**: These suppressions hide potential bugs and architecture flaws instead of fixing them.
  - **Solution**: Adjust types, interfaces, or mock data to satisfy the compiler properly.

### Avoid Loops in Favor of Array Iterations
- **Rule**: Avoid standard loops (`for`, `for...of`, `for...in`, `while`) in favor of functional array iteration methods (e.g., `forEach`, `map`, `filter`, `some`, `every`, `reduce`).
- **Rationale**: Functional array methods are less error-prone, promote immutability, and improve readability. Standard loops trigger the linter rule `no-restricted-syntax`.
- **Preferred Solution**:
  - Use `forEach` for simple iterations without early termination.
  - Use `some` or `every` if you need to terminate early (equivalent to `break` or `continue` respectively).
  - Use `map`, `filter`, `reduce` for data transformation.

### Component Structure
- **Rule**: Every Angular component MUST reside in its own dedicated directory.
- **Rule**: Every component MUST be split into four separate files:
    - `[component-name].component.ts` (Logic/Class)
    - `[component-name].component.html` (Template)
    - `[component-name].component.scss` (Styles)
    - `[component-name].component.spec.ts` (Unit Tests)
- **Rule**: The `.scss` and the `.spec.ts` exist even when there is nothing to style or to test: the stylesheet stays empty, and the spec holds `it('should create')` alone (see *Unit Testing Policy*).
- **Rule**: These component directories MUST be located within the `components` subdirectory of their respective Angular module.
- **Rationale**: This ensures a clean separation of concerns, consistent project structure, and improved maintainability.

### Responsibility: Work That Is Not the Class's Job
- **Rule**: A service, component or directive holds the work its name promises. A body that answers a different question — an algorithm, a file format, a set of domain rules — becomes a class or function of its own beside it and is called by name. What stays behind is the seam: the few lines that decide when the other one is asked and what is done with its answer.
- **Marks** (any one is enough):
  - The body needs nothing from the class it sits in: no `this`, no injected dependency, no field, no template, no host element.
  - You can say what it does without naming its host's job.
  - Private members exist only to serve one public method — they are that unit's insides, and only private to the wrong class.
- **Not this**: a helper of a few lines that reads the state around it. The rule is aimed at the body that grew until it needs explaining, not at "one method per class".
- **Preferred Solution**:
  - Computation without dependencies → a class or function in `utils/` (both the frontend and the API have one).
  - Needs injection or holds shared state → its own service.
  - A value computed for a template → a **pure pipe** (see *Performance: Template Bindings*).
  - Each of them gets its own `.spec.ts` (see *Unit Testing Policy*), and the caller keeps a test that it actually reaches for it.
- **Rationale**: A class that answers two questions can only be tested through both, and its two halves rarely change at the same time — every change to one of them re-reads a class it has no business in.

### Splitting a Component: Child, Directive, Base Class
- **Rule**: Foreign work leaves first (see above). What remains is view work, and it is split in this order — cheapest and most reversible first, inheritance last:
  1. **Too much view → a child component.** The plainest case is the body of a `@for`: what the loop renders per entry already is one thing with a name, its data already arrives as one value per pass (its inputs) and its events already have to travel upwards (its outputs). `CommentsComponent` renders one `<studio-lite-comment>` per root comment, and `CommentComponent` renders its replies with itself, one level down; it decides nothing — delete, reply, vote, hide all go back up to the component that owns the discussion.
  2. **Behaviour at the host element → an applied directive**, with a selector: `ScrollCommentIntoViewDirective`, `ScrollIntoViewDirective`, `TrackIframeActivityDirective`. The mark is that it hangs on an element rather than on the data flow, and that a second element should be able to have it by writing an attribute — without touching that element's class, which is exactly what a base class would demand.
  3. **A shared role → an abstract base class**, written `@Directive()` **without a selector**, and only for "is a" — never merely to share code. Everything the base holds must be something every subclass needs; where only some of them need it, add a step rather than a member: `VeronaModuleDirective` → `UnitDefinitionDirective` → `PreviewDirective`, inherited by `UnitPreviewComponent`, `UnitPlayerComponent` and `UnitPrintPlayerComponent`.
- **Not this**: length alone. A loop body of one element with two bindings stays where it is, and a child that holds nothing but a stretch of markup, with nothing crossing the boundary but the parent's own fields, spreads one view over two places without separating anything. A child costs four files (see *Component Structure*) and an entry in the parent's `imports`.
- **Note**: one base here, `CheckForChangesDirective`, still carries a selector that no template uses and that could not do anything anyway, since an abstract class is never instantiated. Do not copy that — a base class gets no selector.
- **Rationale**: The reflex is a helper class, and it leaves untouched what is usually too big about a component: its view. Inheritance is last because it is the one split that cannot be undone in a single file.

### Deprecations
- **Rule**: Do NOT use `NoopAnimationsModule` or `BrowserAnimationsModule`.
  - **Rationale**: They are deprecated in this project and can be removed from component tests without replacement.
- **Rule**: Do NOT use `HttpClientTestingModule`.
  - **Rationale**: Use `provideHttpClient()` and `provideHttpClientTesting()` instead.

### Line Length
- **Rule**: Lines must not exceed 120 characters (`max-len`).
- **Rationale**: Enforced by ESLint; JetBrains and CI both flag violations.
- **Preferred Solution**: When a function call exceeds 120 characters, place **each argument on its own line** — grouping multiple arguments per line violates `function-call-argument-newline` (all-or-nothing rule). For imports, use the multiline form:
  ```typescript
  import {
    TokenA, TokenB, TokenC
  } from 'some-module';
  ```

### CSS & Styling
- **Rule**: Avoid using element or attribute selectors (e.g., `button[mat-stroked-button]`, `mat-icon`) in SCSS files.
- **Preferred Solution**: Use explicit, descriptive classes (e.g., `.add-url-button`, `.button-icon`) to target elements.
- **Rationale**: Explicit classes are less fragile when the underlying library (e.g., Angular Material) changes its internal tag or attribute structure.

## NestJS & Backend

### ORM Usage: TypeORM
- **Rule**: Prefer TypeORM's built-in Repository methods (e.g., `find`, `save`, `queryBuilder`) over raw SQL queries.
- **Rationale**: Using the ORM's abstraction layer ensures better type safety, prevents SQL injection, and makes the code more readable and maintainable. Raw SQL should ONLY be used for extremely complex queries where the ORM reaches its limits.
- **Implementation**: Ensure that entities have proper relations (e.g., `@ManyToOne`, `@OneToMany`) defined to use the `relations` option in repository methods.

### Controllers and Services: Where the Work Goes
- **Rule**: A controller takes the request, applies its guards and calls a service. The business logic belongs in the service, not in the controller.
- **Rule**: A task that is not the service's own subject — producing a file format, parsing an import, a question two callers have to answer identically — becomes a class in `classes/` or a function in `utils/`, and the service or controller calls it by name. This is the backend half of *Responsibility: Work That Is Not the Class's Job*.
- **Examples**:
  - `UnitDownloadClass` and `DownloadWorkspacesClass` build what is downloaded; the controllers hand them the data and return the result.
  - `UnitImportData` and `UnitImportJsonData` read the import formats for `WorkspaceImportService`.
  - `findOrphanedSessionIds` in `utils/` is asked by both `AuthService` (which deletes them for one user when an administrator asks) and `SessionCleanupService` (which deletes them all every hour), so the two cannot drift into asking it in different words.
- **Rationale**: The services here run to a thousand lines and more, and what can be named on its own is what leaves without a fight. Once out, it is testable without the service's dependencies — and a second caller can have it.

## Workflow: Pull Requests and Tickets

Branches, the pipeline and the board columns are described in the README under *How work flows through this repository*. Read it before creating a branch, opening a pull request or moving a card on the board. The rules below begin with the two steps before any of that, the plan and the review, then repeat the two points most easily got wrong and add what the README leaves open.

### Before the Work: A Plan
- **Rule**: Every ticket starts with a plan, agreed with the person you are working for before anything is changed — a small ticket as well, whose plan is then three lines. Work out the plan in Claude Code's plan mode (Shift+Tab), which edits nothing until the plan is approved.
- **Rule**: The plan states decisions, not a list of options:
  - **what is asked for**, checked against the architecture: the Verona editor authors a unit, the player plays it, the studio hosts both and stores what they hand back. A finding that belongs to a Verona module is not work for this repository.
  - **the cause, with evidence** — reproduced or measured, not assumed.
  - **whether the fix is reachable**: who calls the code, and whether something later overwrites what it does.
  - **the scope**, and what is left out and becomes an issue of its own.
  - **the tests**, including whether an end-to-end test of its own is possible — that decides the column after the merge (see *Board 18*).
  - **the places at risk**: a database changeset, e2e selectors (no compiler sees Cypress), what frontend and API share in `libs/`.
- **Rule**: The plan goes into the conversation, not into the ticket; the ticket gets the result. Approving the plan is what moves the card to *In progress*. A plan that ends in a question, or in not building it, moves no card.
  - **Rationale**: A misunderstanding caught in a plan costs one message; caught in review it costs a pull request and a pipeline run. A session does not know what earlier sessions decided or rejected — without a plan, the first time a person sees what it is about to do is the finished pull request.

### Before the Commit: A Review
- **Rule**: Finish the change and verify it (tests, lint, typecheck), but do not commit it yet. Run `/code-review` on it first; only then commit, push and open the pull request.
  - **Rationale**: A review before the pull request can still turn the change around — a regression, or a fix that compiles, passes every suite and does nothing. After the pull request every such round costs a pipeline run.
- **Rule**: `/code-review` without a target reviews the uncommitted diff (`git diff HEAD`). Once the change is committed that diff is empty and the review finds nothing; then name the scope explicitly (`/code-review origin/develop..HEAD`, or the pull request number).
- **Rule**: After the review, check `git status`. Review agents can leave files of their own in the working tree; they do not belong in the commit.

### Commit Messages
- **Rule**: The subject line names the change in the imperative, at most 72 characters, with the issue as `(#1629)`.
- **Rule**: The body says only what the diff cannot: why the change was needed, a decision the code does not make obvious, a change in behaviour someone will look for later. As a guide, no more than five lines; more only for a behaviour change that needs it.
  - **Rationale**: A commit message is read in `git log` and `git blame`, months later, by someone asking why the code is the way it is. Every further paragraph makes that answer harder to find.
- **Rule**: Leave out how the change came about (drafts, review rounds, what was tried first, where it sits in a series), test results (they belong in the pull request) and a retelling of the diff. Why the code is built the way it is belongs in a code comment, where it survives the next refactoring.

### Pull Requests
- **Rule**: Never write `Closes #…`, `Fixes #…` or `Resolves #…` in a commit message or pull request text. Reference the issue as `(#1629)`.
  - **Rationale**: GitHub closes the ticket on merge, and the board moves it to *Done* past *zu testen* and *Zu veröffentlichen*.
- **Rule**: Force-push only with `--force-with-lease`, never with `--force`.
  - **Rationale**: `--force` silently overwrites whatever someone else pushed to the branch in the meantime.
- **Rule**: A pull request stays within the goal of its issue. What turns up on the way and belongs elsewhere — in review as well — becomes an issue of its own, not a commit on the branch.
  - **Rationale**: Every extra topic lengthens the review, and every further round costs a pipeline run of about 25 minutes.

### Board 18
- **Rule**: A ticket goes on the board of its own repository, even when it comes out of work on another one: studio-lite on [board 18](https://github.com/orgs/iqb-berlin/projects/18), verona-modules-aspect on [board 13](https://github.com/orgs/iqb-berlin/projects/13).
- **Rule**: `gh issue create` alone leaves a studio-lite ticket invisible — add it to board 18 as well (`gh project item-add 18 --owner iqb-berlin --url <issue-url>`). A new card goes to *Neue Tickets*; *Priority* and *Aufwand* stay empty, the team estimates them.
- **Rule**: Move a card to *In progress* once the plan is approved, and only while working towards a pull request. The column tells colleagues that something is being built; looking into a ticket, or an analysis that ends in a question, is not that yet.
- **Rule**: After the merge the test decides the column. With an end-to-end test of its own the change goes to *Zu veröffentlichen*, without one to *zu testen*, where someone else builds the test.
  - "Of its own" means a test that checks exactly this change and would fail without it. An existing spec that keeps passing does not count.
  - **Exception**: Upgrades, CI and dependency changes without behaviour of their own (Angular, NestJS, ESLint, the release gate) go to *Zu veröffentlichen*; the whole suite is their test.
  - **Exception**: No end-to-end test of its own when it would catch nothing new: unit tests fail without the change, and either a named existing spec exercises exactly the changed path, or the path can only be reached with a faked server response, such as a failed load. A test with a faked response checks only what the unit tests already check, provided they cover every step from the response to what the user sees. The "Stand" comment names the unit tests and the spec, or the faked response the path would need.
- **Rule**: *In review* means released and awaiting validation by the reporters, not code-reviewed. A ticket stays open through all of these columns; do not close it by hand.

### Tickets
- **Rule**: In a ticket written by someone else, leave their text as it is and keep exactly **one** comment headed "Stand", edited whenever something new is known. In a ticket of your own the description is the current state: edit it rather than append to it.
  - **Rationale**: A ticket is read for where things stand, not as a log of how anyone got there.
- **Rule**: Keep comments short: the result, its consequence, one reference (a file, a commit, a pull request). Approaches that were dropped stay out of the ticket.
- **Rule**: A question goes to the person you are working for, not into the ticket.
  - **Rationale**: A question in a ticket makes work for everyone who reads it and is outdated the next day.
