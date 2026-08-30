# env-redact-cli

Small helper for sharing environment dumps and JSON payloads without leaking
credentials. It masks values whose keys look sensitive and leaves the rest of
the file alone so diffs stay readable.

## Why

Cron jobs and deploy scripts tend to log their environment when something
fails. Pasted into a ticket, that output carries tokens.

## Behaviour

- Keys are matched case-insensitively against: token, secret, password, passwd, api_key, apikey, credential, private_key, authorization.
- `--keys TOKEN,SECRET` forces additional exact key names.
- `--pattern <regex>` adds a custom case-insensitive pattern.
- `.env` files keep comments, blank lines, `export` prefixes and quote style.
- JSON input is walked recursively; arrays and nested objects are preserved.
- `--keep N` leaves the first N characters of each masked value visible.
- Empty values are left untouched and are not counted.

## Usage

```sh
node --experimental-strip-types src/cli.ts .env --keys TOKEN,SECRET
node --experimental-strip-types src/cli.ts dump.json --mask '[redacted]' --keep 2
```

Sample:

```text
$ node --experimental-strip-types src/cli.ts .env --keys GITHUB_TOKEN
DATABASE_URL=postgres://local
GITHUB_TOKEN=***
redacted 1 value(s)
```

Use `--write` to update the file in place instead of printing to stdout.

## Caveats

- Regex matching is heuristic; a key named `note` will pass through.
- Values are masked, not removed, so byte length changes and quoting is kept.
- The JSON path reserialises with two-space indentation.
- No network access, no external packages.

## Tests

```sh
node --test --experimental-strip-types tests/
```
