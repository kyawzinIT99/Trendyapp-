# Card events (trendyshop.app/card)

The owner adds, edits, hides and removes celebrations on the owner page, tab "Card events". Those changes are kept by the `trendy-card-events` server and laid over the three built-in ones in `events.json`, which are what the page uses if the server cannot be reached.

What an event holds:

- `id`, `code`: a name and one letter of its own. **Never change or reuse a letter**: old links use it.
- `show`: `false` takes the event off the page. Cards already sent still open, so hide an event instead of deleting it.
- `from`, `day`, `to`: month-day. It is offered from `from` to `to`, nearest `day` first. No dates: shown when nothing else is in season.
- `scene`: `sky` (fireworks over the lake) or `tree` (the snowy tree).
- `year`: `true` writes the year under the greeting.
- `voice`: optional, the end of a file called `pip-<voice>.mp3`, in Trendy Pip's own voice.
- `name`, `greeting`: in en, my, zh, th, ko and ja.

A link can ask for one event: `/card/?event=christmas`.
