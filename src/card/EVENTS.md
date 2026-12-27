# Card events (trendyshop.app/card)

Every celebration is one entry in `events.json`. Nothing else needs changing.

- `id`, `code`: a name and one letter of its own. **Never change or reuse a letter**: old links use it.
- `show`: `false` takes the event off the page. Cards already sent still open, so hide an event instead of deleting it.
- `from`, `day`, `to`: month-day. It is offered from `from` to `to`, nearest `day` first. No dates: shown when nothing else is in season.
- `scene`: `sky` (fireworks over the lake) or `tree` (the snowy tree).
- `year`: `true` writes the year under the greeting.
- `voice`: optional, the end of a file called `pip-<voice>.mp3`, in Trendy Pip's own voice.
- `name`, `greeting`: in en, my, zh, th, ko and ja.

A link can ask for one event: `/card/?event=christmas`.
