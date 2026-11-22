-- The single owner account used while Vektor has no login (design spec, section 7).
-- Keep in sync with OWNER_USER_ID in src/shared/owner.ts.
INSERT INTO "users" ("id") VALUES ('00000000-0000-4000-8000-000000000001') ON CONFLICT DO NOTHING;
