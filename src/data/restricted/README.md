# Restricted data

Put data here whose redistribution rights are **not yet confirmed**. `metro.config.js` swaps
every file in this folder for `../restricted-stub.json` unless the build sets
`BATEEKH_INCLUDE_RESTRICTED_DATA=1`, so it can't ship by accident.

Currently empty. The Tech for Palestine list and the Open Food Facts extract moved to
`../licensed/` on 2026-12-17 after the owner confirmed permission (see docs/SOURCES.md).
