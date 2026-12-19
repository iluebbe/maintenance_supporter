<!--
Thanks for your PR! A few quick checks make review faster.
Delete sections that don't apply.
-->

## Summary

<!-- What does this change and why? Link related issues with #123. -->

## Type of change

- [ ] Bug fix (`fix:` commit, behavior change, no new feature)
- [ ] New feature (`feat:` commit, additive)
- [ ] Refactor (no behavior change)
- [ ] Tests / docs / CI only
- [ ] Translation (panel or config flow strings)

## Testing

- [ ] `pytest tests/` — backend tests pass locally
- [ ] `cd custom_components/maintenance_supporter/frontend-src && npm test` — component tests pass
- [ ] `npm run build` — frontend bundle builds clean
- [ ] Manual browser check (panel + config flow) for UI changes
- [ ] No new logs / warnings on integration setup

## Translations

If you touched panel strings (`frontend-src/locales/*.json`), config-flow strings (`translations/*.json`) or the texts of the notifications and the calendar (`data/*_strings/*.json`):

- [ ] Every language has the new text. CI refuses a key that one language lacks and a value that is still English; `scripts/add_locale_key.py` adds a panel text to all of them at once
- [ ] `pytest tests/test_i18n.py` passes
- [ ] A new language: see *Adding a language* in `CONTRIBUTING.md`. The translated JSON files alone are welcome, say so above

## Notes for reviewer

<!-- Anything subtle, anything you're not sure about, anything you tried but discarded. -->
