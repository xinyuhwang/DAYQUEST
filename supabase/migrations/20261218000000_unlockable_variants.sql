-- Unlockable theme variants (DESIGN.md §11.3).
--
-- Variants unlock by level and are recorded in user_unlocks by the server, so a
-- reversal that lowers the level never takes one away. Choosing a variant goes
-- through the server too, which checks it's unlocked: users can no longer
-- update theme or theme_variants directly. Profiles are now fully server-owned.
--
-- unlocks_seen_at: when the user last opened Settings. Unlocks newer than it
-- show a dot on the Settings link and a "New" tag in Settings.

alter table public.profiles add column unlocks_seen_at timestamptz;

revoke update (theme, theme_variants) on public.profiles from authenticated;
