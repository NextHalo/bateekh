# Restricted data

Files here have **unconfirmed redistribution rights**. They are left out of app bundles by
`metro.config.js` unless the build sets `BATEEKH_INCLUDE_RESTRICTED_DATA=1`.
When excluded, each file is replaced by `../restricted-stub.json` and the app shows the
coverage gap instead of pretending the data is there.

| File | Source | Status |
|---|---|---|
| `boycott.tfp.json` | Tech for Palestine boycott dataset (commit pinned in docs/SOURCES.md) | No licence file in the repository. Ask the maintainers before shipping. |
| `ingredients.off.json` | Open Food Facts taxonomies, origin properties only (`tools/build_dictionary.py`) | Repository is AGPL-3.0; database is stated as ODbL. Confirm the taxonomy licence before shipping. |
