# Sermon Studio — instructions for AI coding assistants

This folder turns a sermon manuscript into animated slide clips for a church's screen.

1. Run `npm run doctor`. It says whether the folder is ready and what the next step is.
2. If the church has not been set up, follow `docs/START-HERE.md` from the top: install check, questions to ask the church, test pattern on the real screen, the sample message, then the weekly steps.
3. The full working rules are in `CLAUDE.md`. Read it before changing or creating any deck or scene. It applies to every assistant, not only Claude.

Rules that are never broken:

- Scripture is shown word for word as it is in the manuscript. Never shorten it, never fetch it from the internet. Split long passages across slides.
- Keep the preacher's wording. Only spacing and curly quotation marks may change without asking.
- Never work around the text-size check. If text does not fit, split it.
- Nothing that costs money, and no new installs, without a clear yes from the person.
- `local-events/` and `public/local/` are private. Do not copy them anywhere.
