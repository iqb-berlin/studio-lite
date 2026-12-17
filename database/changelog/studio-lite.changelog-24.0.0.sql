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

-- changeset nanoyan:2 splitStatements:false
-- A text field typed into and emptied again was stored as an entry with an empty text (#2495), and a
-- time field set back to 0:00 as an entry with the value 0 (#2496): the form reported every field that
-- was not null. The form and the import of units leave such fields out now; this takes out those stored
-- before, from the profiles of units and items and from the older JSON on the unit, by the same rule as
-- `withoutEmptyEntries` in libs/shared-code:
-- - a text, a list of objects with a string value and no id, loses its blank texts and goes when none is
--   left: of a text in several languages the languages it was written in stay. A language nobody wrote in
--   comes from the form without a value and counts as blank;
-- - a time goes when its raw value is "0", in { raw, asText } or as the older plain string, and every one
--   of its texts (asText, or valueAsText beside the plain string) reads 00:00. A number field writes 0 as
--   "0" and stays, and so does a plain "0" without texts, which does not say what it is;
-- - a simple value whose raw value is empty goes: a number emptied again, a switch stored without a value.
--   An emptied number may also be stored as "NaN": the form read the empty value back as that;
-- - where nothing else is left in a profile but switches at "no", they go too: every switch starts at "no",
--   and the form reported it whatever was touched. Once a field of the profile holds a value, a switch at
--   "yes" included, every switch stays.
-- The order of the other entries stays, and so do the times of the last change: nobody changed what the
-- metadata say. JSON of another shape stays as it is. The rule is written once, in functions of this
-- session only (pg_temp), which the changeset drops again.
-- The rollback leaves the metadata as they are: what was taken out held nothing.
-- never NULL: an object without a value is no text, and a NULL would pass for one below
CREATE FUNCTION pg_temp."studio_is_text"("item" jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(jsonb_typeof("item") = 'object' AND NOT "item" ? 'id' AND (
    jsonb_typeof("item"->'value') = 'string'
    OR "item" ? 'lang' AND COALESCE(jsonb_typeof("item"->'value'), 'null') = 'null'), false)
$$;
-- the raw value of a simple value: in { raw, asText }, or the older plain string itself
CREATE FUNCTION pg_temp."studio_raw"("value" jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN jsonb_typeof("value") = 'object' THEN "value"->'raw' ELSE "value" END
$$;
-- the texts of a simple value: its asText, or the valueAsText of the entry beside an older plain string,
-- which the studio's own form wrote as one object until 18.0.0
CREATE FUNCTION pg_temp."studio_texts"("entry" jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN jsonb_typeof("texts") = 'object' THEN jsonb_build_array("texts") ELSE "texts" END
  FROM (
    SELECT CASE WHEN jsonb_typeof("entry"->'value') = 'object'
      THEN COALESCE(NULLIF("entry"->'value'->'asText', 'null'::jsonb), "entry"->'valueAsText')
      ELSE "entry"->'valueAsText' END AS "texts"
  ) AS "stored"
$$;
-- the entry without what holds nothing, or NULL when nothing is left
CREATE FUNCTION pg_temp."studio_answer"("entry" jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN jsonb_typeof("entry") IS DISTINCT FROM 'object' THEN "entry"
    WHEN "entry"->'value' = '[]'::jsonb THEN NULL
    WHEN jsonb_typeof("entry"->'value') = 'array' AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements("entry"->'value') AS "texts"("text")
      WHERE NOT pg_temp."studio_is_text"("text"))
      THEN (
        SELECT CASE WHEN count(*) = 0 THEN NULL
          ELSE jsonb_set("entry", '{value}', jsonb_agg("text" ORDER BY "at")) END
        FROM jsonb_array_elements("entry"->'value') WITH ORDINALITY AS "texts"("text", "at")
        WHERE "text"->>'value' ~ '[^[:space:]]')
    WHEN pg_temp."studio_raw"("entry"->'value') IN ('""'::jsonb, '"NaN"'::jsonb) THEN NULL
    WHEN pg_temp."studio_raw"("entry"->'value') = '"0"'::jsonb
      AND jsonb_typeof(pg_temp."studio_texts"("entry")) = 'array'
      AND jsonb_array_length(pg_temp."studio_texts"("entry")) > 0
      AND NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(pg_temp."studio_texts"("entry")) AS "texts"("text")
        WHERE NOT COALESCE(pg_temp."studio_is_text"("text") AND jsonb_typeof("text"->'value') = 'string'
          AND "text"->>'value' ~ '^0+:0+$', false))
      THEN NULL
    ELSE "entry" END
$$;
CREATE FUNCTION pg_temp."studio_without_empty_entries"("entries" jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements("answers") AS "kept"("entry")
      WHERE NOT COALESCE(jsonb_typeof("entry") = 'object'
        AND pg_temp."studio_raw"("entry"->'value') = '"false"'::jsonb, false))
    THEN '[]'::jsonb ELSE "answers" END
  FROM (
    SELECT COALESCE(jsonb_agg("answer" ORDER BY "position") FILTER (WHERE "answer" IS NOT NULL), '[]'::jsonb)
      AS "answers"
    FROM (
      SELECT "position", pg_temp."studio_answer"("entry") AS "answer"
      FROM jsonb_array_elements("entries") WITH ORDINALITY AS "list"("entry", "position")
    ) AS "checked"
  ) AS "kept"
$$;
CREATE FUNCTION pg_temp."studio_profiles_without_empty_entries"("profiles" jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(jsonb_agg(
    CASE WHEN jsonb_typeof("profile") = 'object' AND jsonb_typeof("profile"->'entries') = 'array'
      THEN jsonb_set("profile", '{entries}', pg_temp."studio_without_empty_entries"("profile"->'entries'))
      ELSE "profile" END
    ORDER BY "position"), '[]'::jsonb)
  FROM jsonb_array_elements("profiles") WITH ORDINALITY AS "list"("profile", "position")
$$;
CREATE FUNCTION pg_temp."studio_metadata_without_empty_entries"("metadata" jsonb) RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $$
  SELECT "metadata"
    || CASE WHEN jsonb_typeof("metadata"->'profiles') = 'array'
      THEN jsonb_build_object('profiles', pg_temp."studio_profiles_without_empty_entries"("metadata"->'profiles'))
      ELSE '{}'::jsonb END
    || CASE WHEN jsonb_typeof("metadata"->'items') = 'array' THEN jsonb_build_object('items', (
      SELECT COALESCE(jsonb_agg(
        CASE WHEN jsonb_typeof("item") = 'object' AND jsonb_typeof("item"->'profiles') = 'array'
          THEN jsonb_set("item", '{profiles}', pg_temp."studio_profiles_without_empty_entries"("item"->'profiles'))
          ELSE "item" END
        ORDER BY "position"), '[]'::jsonb)
      FROM jsonb_array_elements("metadata"->'items') WITH ORDINALITY AS "list"("item", "position")))
      ELSE '{}'::jsonb END
$$;
UPDATE "public"."unit_metadata"
  SET "entries" = pg_temp."studio_without_empty_entries"("entries")
  WHERE jsonb_typeof("entries") = 'array' AND "entries" <> pg_temp."studio_without_empty_entries"("entries");
UPDATE "public"."unit_item_metadata"
  SET "entries" = pg_temp."studio_without_empty_entries"("entries")
  WHERE jsonb_typeof("entries") = 'array' AND "entries" <> pg_temp."studio_without_empty_entries"("entries");
UPDATE "public"."unit"
  SET "metadata" = pg_temp."studio_metadata_without_empty_entries"("metadata")
  WHERE jsonb_typeof("metadata") = 'object'
    AND "metadata" <> pg_temp."studio_metadata_without_empty_entries"("metadata");
DROP FUNCTION pg_temp."studio_metadata_without_empty_entries"(jsonb);
DROP FUNCTION pg_temp."studio_profiles_without_empty_entries"(jsonb);
DROP FUNCTION pg_temp."studio_without_empty_entries"(jsonb);
DROP FUNCTION pg_temp."studio_answer"(jsonb);
DROP FUNCTION pg_temp."studio_texts"(jsonb);
DROP FUNCTION pg_temp."studio_raw"(jsonb);
DROP FUNCTION pg_temp."studio_is_text"(jsonb);
-- rollback SELECT 1;

-- changeset nanoyan:3
-- A profile nothing was filled in, or whose entries the changesets before took out, was stored as a row
-- without entries (#2495, #2496). The form and the import leave such a profile out now, so that a unit
-- or item where nothing was filled in holds no profile, as one never opened does; this deletes the rows
-- stored before, of units and of items, and takes such profiles out of the older JSON on the unit.
-- Profiles of another shape stay as they are, and so does the order of the others.
-- The rollback leaves the metadata as they are: what was deleted held nothing.
DELETE FROM "public"."unit_metadata" WHERE "entries" = '[]'::jsonb;
DELETE FROM "public"."unit_item_metadata" WHERE "entries" = '[]'::jsonb;
UPDATE "public"."unit"
  SET "metadata" = jsonb_set("metadata", '{profiles}', (
    SELECT COALESCE(jsonb_agg("profile" ORDER BY "position"), '[]'::jsonb)
    FROM jsonb_array_elements("metadata"->'profiles') WITH ORDINALITY AS "list"("profile", "position")
    WHERE "profile"->'entries' IS DISTINCT FROM '[]'::jsonb))
  WHERE jsonb_typeof("metadata"->'profiles') = 'array'
    AND EXISTS (
      SELECT 1 FROM jsonb_array_elements("metadata"->'profiles') AS "list"("profile")
      WHERE "profile"->'entries' = '[]'::jsonb);
UPDATE "public"."unit"
  SET "metadata" = jsonb_set("metadata", '{items}', (
    SELECT jsonb_agg(CASE WHEN jsonb_typeof("item"->'profiles') = 'array'
      THEN jsonb_set("item", '{profiles}', (
        SELECT COALESCE(jsonb_agg("profile" ORDER BY "at"), '[]'::jsonb)
        FROM jsonb_array_elements("item"->'profiles') WITH ORDINALITY AS "profiles"("profile", "at")
        WHERE "profile"->'entries' IS DISTINCT FROM '[]'::jsonb))
      ELSE "item" END ORDER BY "position")
    FROM jsonb_array_elements("metadata"->'items') WITH ORDINALITY AS "list"("item", "position")))
  WHERE jsonb_typeof("metadata"->'items') = 'array'
    AND EXISTS (
      SELECT 1 FROM jsonb_array_elements("metadata"->'items') AS "list"("item"),
        jsonb_array_elements(CASE WHEN jsonb_typeof("item"->'profiles') = 'array'
          THEN "item"->'profiles' ELSE '[]'::jsonb END) AS "profiles"("profile")
      WHERE "profile"->'entries' = '[]'::jsonb);
-- rollback SELECT 1;

-- changeset nanoyan:4 splitStatements:false
-- `valueAsText` stood beside the value of a stored entry, though the schema metadata-values@3.x has the text in
-- the value itself (#2484): the API adds the field when reading, and the studio sent it back. The API stores it
-- no more; this takes it out of the profiles of units and items, by the same rule as `withOwnText` in
-- apps/api/src/app/utils/metadata-own-text.ts:
-- - beside { raw, asText }, beside the terms of a vocabulary and the texts of a text field it goes;
-- - where a simple value, { raw } or the older plain string, has no text of its own, the text moves into it, as
--   { raw, asText }: it may be the only one there is. Blank languages do not move along;
-- - an entry of another shape stays as it is.
-- The older JSON on the unit stays as it is too: it is read with the field and moves into the tables, by the same
-- rule, when its unit is saved. The order of the entries and the times of the last change stay. The rule is
-- written in functions of this session only (pg_temp), which the changeset drops again.
-- The rollback leaves the metadata as they are: the studio reads both shapes.
CREATE FUNCTION pg_temp."studio_written_texts"("stored" jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_agg("text" ORDER BY "at")
  FROM jsonb_array_elements(CASE jsonb_typeof("stored")
    WHEN 'array' THEN "stored" WHEN 'object' THEN jsonb_build_array("stored") ELSE '[]'::jsonb END)
    WITH ORDINALITY AS "texts"("text", "at")
  WHERE jsonb_typeof("text") = 'object' AND COALESCE("text"->>'value', '') <> ''
$$;
-- a term or a text, which carry their own text; never NULL
CREATE FUNCTION pg_temp."studio_is_term_or_text"("item" jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(jsonb_typeof("item") = 'object'
    AND ("item" ? 'id' OR "item" ? 'lang' OR COALESCE(jsonb_typeof("item"->'value') = 'string', false)), false)
$$;
CREATE FUNCTION pg_temp."studio_with_own_text"("entry" jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN jsonb_typeof("entry") IS DISTINCT FROM 'object' OR NOT "entry" ? 'valueAsText' THEN "entry"
    WHEN jsonb_typeof("entry"->'value') = 'array' THEN
      CASE WHEN EXISTS (
        SELECT 1 FROM jsonb_array_elements("entry"->'value') AS "list"("item")
        WHERE NOT pg_temp."studio_is_term_or_text"("item"))
        THEN "entry" ELSE "entry" - 'valueAsText' END
    WHEN jsonb_typeof("entry"->'value') = 'string'
      OR jsonb_typeof("entry"->'value') = 'object' AND jsonb_typeof("entry"->'value'->'raw') = 'string' THEN
      CASE WHEN pg_temp."studio_written_texts"("entry"->'valueAsText') IS NULL
          OR pg_temp."studio_written_texts"("entry"->'value'->'asText') IS NOT NULL
        THEN "entry" - 'valueAsText'
        ELSE ("entry" - 'valueAsText') || jsonb_build_object('value',
          CASE WHEN jsonb_typeof("entry"->'value') = 'string'
            THEN jsonb_build_object('raw', "entry"->'value') ELSE "entry"->'value' END
          || jsonb_build_object('asText', pg_temp."studio_written_texts"("entry"->'valueAsText'))) END
    ELSE "entry" END
$$;
CREATE FUNCTION pg_temp."studio_entries_with_own_text"("entries" jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(jsonb_agg(pg_temp."studio_with_own_text"("entry") ORDER BY "position"), '[]'::jsonb)
  FROM jsonb_array_elements("entries") WITH ORDINALITY AS "list"("entry", "position")
$$;
UPDATE "public"."unit_metadata"
  SET "entries" = pg_temp."studio_entries_with_own_text"("entries")
  WHERE jsonb_typeof("entries") = 'array' AND "entries" <> pg_temp."studio_entries_with_own_text"("entries");
UPDATE "public"."unit_item_metadata"
  SET "entries" = pg_temp."studio_entries_with_own_text"("entries")
  WHERE jsonb_typeof("entries") = 'array' AND "entries" <> pg_temp."studio_entries_with_own_text"("entries");
DROP FUNCTION pg_temp."studio_entries_with_own_text"(jsonb);
DROP FUNCTION pg_temp."studio_with_own_text"(jsonb);
DROP FUNCTION pg_temp."studio_is_term_or_text"(jsonb);
DROP FUNCTION pg_temp."studio_written_texts"(jsonb);
-- rollback SELECT 1;

-- changeset jojohoch:5
-- The address of a module's help (#2526), in which {version} stands for the module's version and {lang} for the
-- language of the interface. Installing the same key again keeps it; a new key takes it from the highest version
-- of the same module.
ALTER TABLE "public"."verona_module"
  ADD COLUMN "help_url" TEXT;
-- rollback ALTER TABLE "public"."verona_module" DROP COLUMN "help_url";
