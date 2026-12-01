--liquibase formatted sql logicalFilePath:studio-lite.changelog-23.0.0.sql

-- Named for the next major release, as the changelogs before it were. Should the release that ships
-- it carry another version, rename the file to it: logicalFilePath keeps the changesets' identity in
-- DATABASECHANGELOG, so a database that ran them already does not take them for new ones.

-- A comment is signed "last name, first name" (#2134): up to 100 + 2 + 100 characters, as the
-- columns "last_changed_*_user" of "unit" have held since 8.0.0. "user_name" held 100, so someone
-- whose two names came to more than 98 characters together could no longer comment at all.
-- The rollback cuts longer names to fit again.

-- changeset jojohoch:1
ALTER TABLE "public"."unit_comment"
  ALTER COLUMN "user_name" TYPE VARCHAR(202);
-- rollback ALTER TABLE "public"."unit_comment" ALTER COLUMN "user_name" TYPE VARCHAR(100) USING LEFT("user_name", 100);

-- changeset jojohoch:2
-- A session id names one session of one account (#2151). The browser may now choose the id of the
-- session a login opens, while the cleanup and the status of a session find its tokens by the id
-- alone; two accounts must therefore never hold the same one. Until now the server chose every id at
-- random, so no two rows share one. Should two do so all the same, the older goes, its tokens with
-- it through the cascade, rather than the constraint failing the update.
-- The comment stands below the changeset line: above it, Liquibase would count it to the changeset
-- before, whose check sum would change for every database that has run it. Roll this changeset back
-- only together with the API: the API from 23.0.0 on relies on the constraint to keep ids apart.
DELETE FROM "public"."user_session" AS "older"
  USING "public"."user_session" AS "newer"
  WHERE "older"."session_id" = "newer"."session_id" AND "older"."id" < "newer"."id";
ALTER TABLE "public"."user_session"
  ADD CONSTRAINT "uq_user_session_session_id" UNIQUE ("session_id");
-- rollback ALTER TABLE "public"."user_session" DROP CONSTRAINT "uq_user_session_session_id";

-- changeset jojohoch:3
-- What a unit needs beside its player and editor -- a resource package such as GeoGebra, a widget, a
-- service -- as the editor reports it with the definition (#1602): one list for playing, one for
-- editing. They belong to the definition and are kept beside its format. Until now the studio kept
-- neither, so every unit starts with two empty lists.
ALTER TABLE "public"."unit_definition"
  ADD COLUMN "dependencies_to_play" JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN "dependencies_to_edit" JSONB NOT NULL DEFAULT '[]'::jsonb;
-- rollback ALTER TABLE "public"."unit_definition" DROP COLUMN "dependencies_to_play", DROP COLUMN "dependencies_to_edit";

-- changeset jojohoch:4
-- Several versions of a resource package side by side (#1358): every package now carries the name it
-- stands in for, the one units give (`GeoGebra`), beside the name it is installed under
-- (`GeoGebra-5.0.791`). Until now a package stood in for its own name only, so every package keeps
-- doing so.
ALTER TABLE "public"."resource_package" ADD COLUMN "package_name" VARCHAR(100);
UPDATE "public"."resource_package" SET "package_name" = COALESCE("name", '');
ALTER TABLE "public"."resource_package" ALTER COLUMN "package_name" SET NOT NULL;
-- rollback ALTER TABLE "public"."resource_package" DROP COLUMN "package_name";

-- changeset jojohoch:5
-- A date of the last change of a coding scheme or definition the unit does not have (#2261). Copies
-- set it to the day of the copy until 2025, and imports took it from files that name a date without
-- the file. Shown beside "no coding scheme", it described nothing, and every export carried it on.
-- "No scheme" is an empty one, as for the export; "no definition" is no definition row with content.
-- Only the date and its user are emptied, no content. The rollback cannot bring them back.
UPDATE "public"."unit"
  SET "last_changed_scheme" = NULL, "last_changed_scheme_user" = NULL
  WHERE ("scheme" IS NULL OR "scheme" = '')
    AND ("last_changed_scheme" IS NOT NULL OR "last_changed_scheme_user" IS NOT NULL);
UPDATE "public"."unit" AS "u"
  SET "last_changed_definition" = NULL, "last_changed_definition_user" = NULL
  WHERE ("u"."last_changed_definition" IS NOT NULL OR "u"."last_changed_definition_user" IS NOT NULL)
    AND NOT EXISTS (
      SELECT 1 FROM "public"."unit_definition" AS "d"
        WHERE "d"."unit_id" = "u"."id" AND octet_length("d"."data") > 0
    );
-- rollback SELECT 1;
