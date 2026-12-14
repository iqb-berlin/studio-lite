--liquibase formatted sql logicalFilePath:studio-lite.changelog-24.0.0.sql

-- Named for the next major release, as the changelogs before it were. Should the release that ships
-- it carry another version, rename the file to it: logicalFilePath keeps the changesets' identity in
-- DATABASECHANGELOG, so a database that ran them already does not take them for new ones.

-- changeset jojohoch:1
-- Two units of a workspace must not share a key, in any spelling (#2335): the studio compares keys
-- without case and without blanks, tabs and line breaks around them (TRIM alone takes only blanks),
-- but nothing in the database kept them apart, and copying, importing, moving, submitting, returning
-- and two requests at once let a second one in. Before the index of the next changeset can stand,
-- every unit of such a pair is renamed, in the order of its id: "(a)", "(b)" ... is added to its key,
-- trimmed and cut to fit the 20 characters of the column.
-- A key with brackets is no xs:ID, so the unit check shows it as an error and the export to the
-- testcenter lists it: whoever knows the workspace decides which unit gets the old key back.
-- The rollback leaves the keys as they are; the old one stands in front of the brackets.
-- The comment stands below the changeset line: above it, Liquibase would count it to the changeset
-- before, whose check sum would change for every database that has run it.
UPDATE "public"."unit" AS "unit"
  SET "key" = LTRIM(RTRIM(LEFT(BTRIM("renamed"."key", E' \t\n\r'), 19 - LENGTH("renamed"."suffix")), E' \t\n\r') || ' ' || "renamed"."suffix")
  FROM (
    SELECT "id", "key",
      '(' || CASE WHEN "position" <= 26 THEN CHR(96 + "position"::INTEGER) ELSE "position"::TEXT END || ')' AS "suffix"
    FROM (
      SELECT "id", "key",
        ROW_NUMBER() OVER (PARTITION BY "workspace_id", UPPER(BTRIM("key", E' \t\n\r')) ORDER BY "id") AS "position",
        COUNT(*) OVER (PARTITION BY "workspace_id", UPPER(BTRIM("key", E' \t\n\r'))) AS "units"
      FROM "public"."unit"
      WHERE "key" IS NOT NULL
    ) AS "numbered"
    WHERE "units" > 1
  ) AS "renamed"
  WHERE "unit"."id" = "renamed"."id";
-- rollback SELECT 1;

-- changeset jojohoch:2
-- preconditions onFail:CONTINUE
-- precondition-sql-check expectedResult:0 SELECT COUNT(*) FROM (SELECT 1 FROM "public"."unit" WHERE "key" IS NOT NULL GROUP BY "workspace_id", UPPER(BTRIM("key", E' \t\n\r')) HAVING COUNT(*) > 1) AS "pairs"
-- The keys of a workspace kept apart as the studio compares them (#2335); the same key in two
-- workspaces stays allowed. The API takes a violation of this index for a key the workspace has:
-- two requests at once cannot both write one any more. The precondition only guards the case that
-- the renaming above made a new pair, beside "M1" and "m1" a unit "M1 (a)", say: then the index
-- waits, the studio starts without it, and the next update tries again once the pair is resolved.
CREATE UNIQUE INDEX "uq_unit_workspace_key" ON "public"."unit" ("workspace_id", UPPER(BTRIM("key", E' \t\n\r')));
-- rollback DROP INDEX "public"."uq_unit_workspace_key";

-- changeset jojohoch:3
-- The name of a note's tag, kept for a group that does not know the tag (#2359): an imported note
-- brings the name its source gave it, and a note whose unit or workspace moves into another group
-- takes the name from the group it leaves. Where the group knows the tag, its own name counts.
ALTER TABLE "public"."unit_rich_note"
  ADD COLUMN "tag_label" TEXT;
-- rollback ALTER TABLE "public"."unit_rich_note" DROP COLUMN "tag_label";

-- changeset jojohoch:4
-- Who is editing a unit (#2383): one row per unit, held by one session. The session that holds the row may
-- write, and keeps it until it gives it back or another session takes it; another session may take it only
-- once the holder has been inactive for longer than the active phase of a session (ACTIVE_THRESHOLD_MS).
-- A row goes with its unit and with its session, so a logout or the hourly cleanup releases it.
CREATE TABLE "public"."unit_lock"
(
  "unit_id" INTEGER NOT NULL PRIMARY KEY
    REFERENCES "public"."unit"
      ON DELETE CASCADE,
  "user_id" INTEGER NOT NULL,
  "session_id" VARCHAR(255) NOT NULL,
  "acquired_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CONSTRAINT "fk_unit_lock_user_session"
    FOREIGN KEY ("user_id", "session_id")
    REFERENCES "public"."user_session" ("user_id", "session_id")
    ON DELETE CASCADE
);
-- Without it, every deleted session would read the whole table to find its rows.
CREATE INDEX "idx_unit_lock_user_session" ON "public"."unit_lock" ("user_id", "session_id");
-- rollback DROP TABLE "public"."unit_lock";

-- changeset nanoyan:1
-- A vocabulary field nobody chose anything in was stored as an entry with the value [] (#2483): the form
-- gives the field an empty list to start with and reported every field that was not null. The form and
-- the import of units leave such fields out now; this takes out those stored before, from the profiles
-- of units and items and from the older JSON on the unit. An entry goes only when its own value is
-- exactly []: a concept with an empty annotation is a choice. The order of the other entries stays, and
-- so do the times of the last change: nobody changed what the metadata say. JSON of another shape stays
-- as it is.
-- The rollback leaves the metadata as they are: the entries taken out held nothing.
UPDATE "public"."unit_metadata"
  SET "entries" = (
    SELECT COALESCE(jsonb_agg("entry" ORDER BY "position"), '[]'::jsonb)
    FROM jsonb_array_elements("entries") WITH ORDINALITY AS "list"("entry", "position")
    WHERE "entry"->'value' IS DISTINCT FROM '[]'::jsonb)
  WHERE jsonb_typeof("entries") = 'array'
    AND jsonb_path_exists("entries", '$[*] ? (@.value.type() == "array" && @.value.size() == 0)');
UPDATE "public"."unit_item_metadata"
  SET "entries" = (
    SELECT COALESCE(jsonb_agg("entry" ORDER BY "position"), '[]'::jsonb)
    FROM jsonb_array_elements("entries") WITH ORDINALITY AS "list"("entry", "position")
    WHERE "entry"->'value' IS DISTINCT FROM '[]'::jsonb)
  WHERE jsonb_typeof("entries") = 'array'
    AND jsonb_path_exists("entries", '$[*] ? (@.value.type() == "array" && @.value.size() == 0)');
-- The older JSON: { profiles: [{ entries }], items: [{ profiles: [{ entries }] }] }. jsonb_path_exists
-- runs in lax mode and passes over what is not a list or an object, so only objects that hold such an
-- entry are rebuilt, and in them only lists of objects.
UPDATE "public"."unit" AS "u"
  SET "metadata" = "u"."metadata"
    || CASE WHEN jsonb_typeof("u"."metadata"->'profiles') = 'array' THEN jsonb_build_object('profiles', (
      SELECT COALESCE(jsonb_agg(
        CASE WHEN jsonb_typeof("profile") = 'object' AND jsonb_typeof("profile"->'entries') = 'array'
          THEN "profile" || jsonb_build_object('entries', (
            SELECT COALESCE(jsonb_agg("entry" ORDER BY "position"), '[]'::jsonb)
            FROM jsonb_array_elements("profile"->'entries') WITH ORDINALITY AS "list"("entry", "position")
            WHERE "entry"->'value' IS DISTINCT FROM '[]'::jsonb))
          ELSE "profile" END
        ORDER BY "profile_position"), '[]'::jsonb)
      FROM jsonb_array_elements("u"."metadata"->'profiles')
        WITH ORDINALITY AS "profiles"("profile", "profile_position")))
      ELSE '{}'::jsonb END
    || CASE WHEN jsonb_typeof("u"."metadata"->'items') = 'array' THEN jsonb_build_object('items', (
      SELECT COALESCE(jsonb_agg(
        CASE WHEN jsonb_typeof("item") = 'object' AND jsonb_typeof("item"->'profiles') = 'array'
          THEN "item" || jsonb_build_object('profiles', (
            SELECT COALESCE(jsonb_agg(
              CASE WHEN jsonb_typeof("profile") = 'object' AND jsonb_typeof("profile"->'entries') = 'array'
                THEN "profile" || jsonb_build_object('entries', (
                  SELECT COALESCE(jsonb_agg("entry" ORDER BY "position"), '[]'::jsonb)
                  FROM jsonb_array_elements("profile"->'entries') WITH ORDINALITY AS "list"("entry", "position")
                  WHERE "entry"->'value' IS DISTINCT FROM '[]'::jsonb))
                ELSE "profile" END
              ORDER BY "profile_position"), '[]'::jsonb)
            FROM jsonb_array_elements("item"->'profiles') WITH ORDINALITY AS "profiles"("profile", "profile_position")))
          ELSE "item" END
        ORDER BY "item_position"), '[]'::jsonb)
      FROM jsonb_array_elements("u"."metadata"->'items') WITH ORDINALITY AS "items"("item", "item_position")))
      ELSE '{}'::jsonb END
  WHERE jsonb_typeof("u"."metadata") = 'object' AND (
    jsonb_path_exists("u"."metadata", '$.profiles[*].entries[*] ? (@.value.type() == "array" && @.value.size() == 0)')
    OR jsonb_path_exists("u"."metadata",
      '$.items[*].profiles[*].entries[*] ? (@.value.type() == "array" && @.value.size() == 0)'));
-- rollback SELECT 1;
