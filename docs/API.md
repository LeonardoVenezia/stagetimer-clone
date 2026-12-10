# Timedstage API

Control and read a room from scripts, Bitfocus Companion, vMix or anything that can send HTTP.
Base URL: your server, for example `https://timedstage.onrender.com`. Below it is `$BASE`.
All bodies and answers are JSON. Times are in milliseconds since 1970 unless a name says otherwise.

## The two keys of a room

Find both in the control panel, section "API".

| Key | Can do | Send as |
| --- | --- | --- |
| **Read key** | Read the room and the current timer. Nothing else. | `Authorization: Bearer <read key>` |
| **Control key** (the `key=` in your control link) | Everything, including start and stop. | `Authorization: Bearer <control key>` |

A read key cannot start, stop, edit or delete anything. Use it for dashboards and displays. Keep the control key private. "Rotate read key" in the panel replaces the read key at any time.

```bash
BASE=http://localhost:3000
ROOM=your_room_id        # the id in /r/<id>/control
READ=your_read_key
CTL=your_control_key
```

## Read the room

`GET $BASE/api/v1/rooms/$ROOM`  with the read key or the control key.

```bash
curl -s -H "Authorization: Bearer $READ" "$BASE/api/v1/rooms/$ROOM"
```

Answer `200`:

```json
{
  "room": { "id": "ab12cd34", "name": "Gala", "timers": [ { "id": "9f2c1a", "title": "Opening", "speaker": "", "duration": 300, "mode": "countdown", "linked": false, "heading": false } ],
            "run": { "timerId": "9f2c1a", "running": true, "startedAt": 1765300000000, "elapsedBase": 0 },
            "message": { "text": "", "color": "white", "flash": false, "visible": false },
            "startAt": null, "style": {}, "version": 7 },
  "now": 1765300012345,
  "current": { "timerId": "9f2c1a", "title": "Opening", "speaker": "", "running": true, "phase": "normal", "remainingMs": 287655 }
}
```

`current` is the timer on the stage right now, computed by the server. `phase` is `normal`, `yellow`, `red`, `overtime`, `clock` or `idle`. `remainingMs` is negative when over time. `current` is `null` when nothing was started. `duration` is in seconds.

Without a token you get the public stage screen view of a room that has no passwords. A room with passwords answers `401` to that.

## Run the show

`POST $BASE/api/v1/rooms/$ROOM/actions`  with the control key. The body is one action. Answer `200` is `{"ok":true,"room":{...}}`.

```bash
# start (or resume) the current timer; with "id" it starts that talk
curl -s -X POST -H "Authorization: Bearer $CTL" -d '{"type":"start"}' "$BASE/api/v1/rooms/$ROOM/actions"
# pause
curl -s -X POST -H "Authorization: Bearer $CTL" -d '{"type":"pause"}' "$BASE/api/v1/rooms/$ROOM/actions"
# next talk
curl -s -X POST -H "Authorization: Bearer $CTL" -d '{"type":"next"}' "$BASE/api/v1/rooms/$ROOM/actions"
# message on the stage screen (color: white, green, yellow, red)
curl -s -X POST -H "Authorization: Bearer $CTL" -d '{"type":"message","text":"2 minutes left","color":"yellow","flash":false,"visible":true}' "$BASE/api/v1/rooms/$ROOM/actions"
```

| `type` | Other fields | What it does |
| --- | --- | --- |
| `start` | `id` (optional talk id) | Start or resume. |
| `pause` | | Pause the running timer. |
| `reset` | | Restart the current talk from the beginning, paused. |
| `next`, `prev` | | Go to the next or previous talk (section headings are skipped) and run it. |
| `adjust` | `seconds` (number, may be negative) | Add or remove time on the current talk. |
| `message` | `text`, `color`, `flash`, `visible` | Show a message on the stage screen. |
| `hideMessage` | | Hide the message. |
| `addTimer` | `timer`: `{title, speaker, duration (seconds), mode, linked}` | Add a talk at the end. |
| `updateTimer` | `id`, any of `title`, `speaker`, `duration`, `mode` (`countdown`, `countup`, `clock`), `wrapYellow`, `wrapRed`, `linked` | Edit a talk. |
| `deleteTimer` | `id` | Delete a talk or section. |
| `move` | `id`, `dir` (`-1` up, `1` down) | Move a talk. |
| `addHeading` | `title` | Add a section heading. |
| `importTimers` | `timers`: `[{title, speaker, duration}]` | Add many talks. |
| `rename` | `name` | Rename the event. |
| `setStart` | `time` (`"09:00"`, empty to clear) | Planned start of the event. |
| `schedule` | `id`, `at` (ms since 1970, `null` clears) | Start a talk at a clock time. |
| `setStyle` | any of `theme` (`dark`, `light`, `green`), `font` (`sans`, `mono`, `serif`), `size` (10 to 40), `title` (true or false) | Look of the stage screen. |
| `questionStatus` | `id`, `status` (`pending`, `shown`, `dismissed`) | Moderate a question; `shown` puts it on stage. |
| `setViewPassword` | `view` (`output`, `agenda`, `ask`), `password` (4 to 100 characters, empty removes) | Password for a screen. |
| `resetViewers` | | Ask for the passwords again on every device. |
| `rotateReadKey` | | Replace the read key. |

## Errors

Every error is JSON with an `error` text.

| Status | When | Example |
| --- | --- | --- |
| `400` | Unknown action, missing or wrong field | `{"error":"unknown action"}` |
| `401` | No token, a wrong token, or a read key used for an action | `{"error":"invalid token","code":"unauthorized"}` or `{"error":"this token is read-only","code":"unauthorized"}` |
| `403` | Questions list called without the control key | `{"error":"bad key","code":"forbidden"}` |
| `404` | The room does not exist (it may have been deleted) | `{"error":"not found"}` |

```bash
# a read key cannot start the timer
curl -s -i -X POST -H "Authorization: Bearer $READ" -d '{"type":"start"}' "$BASE/api/v1/rooms/$ROOM/actions"
# HTTP/1.1 401 ... {"error":"this token is read-only","code":"unauthorized"}
```

## Audience questions

`POST $BASE/api/rooms/$ROOM/ask` needs no key (it is what the public question page uses). Body `{"text":"...","name":"optional"}`. One question per 5 seconds per IP: `429` `{"code":"rate"}`.

```bash
curl -s -X POST -d '{"text":"Will the slides be shared?","name":"Ana"}' "$BASE/api/rooms/$ROOM/ask"
```

`GET $BASE/api/rooms/$ROOM/questions` with the **control key** returns `{"name":"...","questions":[{"id","text","name","at","status"}]}`.

```bash
curl -s -H "Authorization: Bearer $CTL" "$BASE/api/rooms/$ROOM/questions"
```

## Live updates

`GET $BASE/api/rooms/$ROOM/events?key=<read key>` is a Server-Sent Events stream. Each message is `data: {"room":{...},"now":...}` and arrives on every change. Use the `now` field to correct your clock against the server's.

## Limits

Bodies up to 100 KB. Up to 200 talks per `importTimers`. Questions up to 280 characters.
