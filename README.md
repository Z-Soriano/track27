# Track27

A single-person weekly goal tracker for desktop and mobile browsers. Requires Node.js 24 or later. There are no runtime dependencies or build steps.

## Start

Run `npm start` in this folder and visit [Track27](http://localhost:3270). Use `npm.cmd start` if PowerShell restricts npm scripts. The server runs until you stop it with Ctrl+C. Run `npm test` for the automated tests.

Select **Demo data → Start tracking** to clear the samples and keep your goals. The first sync, timer start or evidence upload also clears the samples. Tap a card to see its evidence and recording options. Use the three dots to edit or archive it. A custom goal requires photo proof.

Weeks start Monday in the server’s time zone. Set `TZ` to change the zone before recording activities. Pick a date or use the arrows to review past weeks. Each goal contributes equally to weekly progress. Going above a target adds no extra percentage. Editing or archiving affects the current and future weeks. Earlier weeks keep their goals. Archiving hides current entries, and adding a replacement creates a new goal.

## Adjust weekly targets

On the current dashboard, select **Edit targets** above the goal cards. Enter a number or use the minus and plus buttons, then select **Save targets**. Exercise and GitHub adjust by one, study by half an hour and steps by 1,000. You can type any positive whole number up to 10,000,000 or enter study hours with up to two decimal places. Changes recalculate the cards and chart for this week and carry forward. Earlier weeks and recorded activities stay intact.

## Progress over time

The dashboard compares exercise, study, GitHub and steps in their goal colors. Daily shows running totals within the selected week. Choose 4, 8 or 12 weeks to compare weekly totals ending with the selected week. Hover, tap or use the arrow keys on the chart to inspect the actual values and targets.

Each point uses the target that applied that week. The chart can go above 100%. Gaps indicate weeks when a goal was inactive. Zero means no activity has been recorded for an active goal. Sync missing records before comparing weeks.

## Share progress

Select **Share** and **Copy link** to share a read-only dashboard with today’s totals, this week’s goals and the progress chart. Anyone with the link can open it. **Turn off sharing** disables the existing link. Opening **Share** again creates a new one.

Local links work on this computer. To share with someone on another device, use a reachable HTTPS address with `PUBLIC_ORIGIN` and `TRACK_PASSWORD` as described below.

## Connect accounts

Copy `.env.example` to `.env`, fill in only the services you want, then restart the server and open **Connections**. Keep these credentials out of chat, shared folders and version control.

- **Strava** — Register a [personal API application](https://www.strava.com/settings/api). For local use, set the callback domain to `localhost` and open the site using that hostname. Set `STRAVA_CLIENT_ID` and `STRAVA_CLIENT_SECRET`. Choose **Connect** and approve read access. Track27 requests activity access including private activities. Only recorded, non-manual activities with a positive duration count. Each one counts as one workout, including walks. The day comes from the start time in the tracker’s time zone. See [Strava authorization](https://developers.strava.com/docs/authentication/) and [activity endpoints](https://developers.strava.com/docs/reference/#api-Activities-getLoggedInAthleteActivities).
- **GitHub** — Set `GITHUB_TOKEN` to a [personal access token](https://github.com/settings/personal-access-tokens/new) for your account. Start with public read access and no write privileges. Choose **Connect**. This reads daily contribution calendar totals for the authenticated account using GitHub GraphQL. Coverage depends on what GitHub counts and the token can see. Dates follow the calendar reported by GitHub.

The app refreshes connected sources when opened. Use **Sync** to refresh the selected week, including past weeks with an active goal. Repeated syncs replace the provider's records for that week. To fill missed weeks, open each week and sync. There is no scheduled background job. Disconnecting retains imported activities. To revoke access, remove the app or token with the provider and remove any unused credentials from your environment.

## Other evidence

- **Study** — Start a focus timer and save it after 1 minute to 12 hours. The server measures whole minutes and credits the session to its start day. Closing the browser does not stop the clock. A timer measures elapsed time, not attention. You can also attach a photo of your work.
- **Steps** — Use a screenshot for a daily total or import a CSV with one row per day, starting on or after the first week of your goal. Repeat imports replace matching daily totals. Remove a conflicting screenshot before importing. This does not connect directly to a device health app.

```csv
date,steps
2026-12-21,9230
2026-12-22,11057
```

Photos and CSV totals are self-reported. Images are resized and saved as JPEG. The tracker rejects the same stored image twice. It does not interpret the image contents. Select any activity to inspect the evidence.

## Storage and mobile access

This is a single-user server. By default it listens only on this computer at `127.0.0.1:3270`. Anyone with access to the local site has access to the same tracker. Data, including images and Strava tokens, is stored unencrypted in `data/track.sqlite`. Keep it private. This project is in OneDrive. To avoid syncing personal data, use a folder outside of OneDrive for the database and credentials. Set `TRACK_DB` to an absolute file path in an existing private directory and supply credentials through environment variables instead of a synced `.env` file. Back up the database with the server stopped.

For phone access to the same data, use a private HTTPS reverse proxy on the computer running Track27. Keep Node bound to loopback. Set `PUBLIC_ORIGIN` to the full HTTPS address without a trailing slash and `TRACK_PASSWORD` to a strong unique password of at least 16 characters. Restart Track27. The proxy must preserve the original Host and Authorization headers and forward requests to `127.0.0.1:3270`. Use the HTTPS address on both devices with username `track27`. For Strava, register the new hostname as the callback domain. The public origin setting replaces the localhost address. The app is not designed for public multi-user hosting.

