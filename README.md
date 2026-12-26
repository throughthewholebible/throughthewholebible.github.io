# Through The Whole Bible app, version 1

A free web app. It needs no server, no database and no paid service: any host that serves plain files will do.

## What is where

| Folder or file | What it holds |
|---|---|
| `plans/` | The reading plans, one file for each plan, and `index.json`, the list of them |
| `content/site.json` | Contacts, copyright, about, links to WhatsApp, Telegram and the blog |
| `bible/kjv/` | The King James Version, one file for each book, 01 Genesis to 66 Revelation. `_word_` marks the translators’ italics |
| `audio/kjv.json` | For each timed chapter: the recording’s file name, the second at which each verse begins, and where the chapter ends |
| `sound/kjv/` | The recordings the player uses, whole and unchanged. Read by Dan Wagner, produced by Audio Scriptures International, who allow free copying on two conditions: charge no more than the cost of copying, and copy the recording complete with its message. They are not saved on phones |
| `source/` | The spreadsheet each plan is made from, with its special days and season colours |
| `index.html`, `css/`, `js/` | The app itself. No plan text is in here |
| `sw.js` | Keeps the app on the phone for use without internet |
| `art/` | The logo as a drawing, and the script that makes the icons |
| `manifest.json`, `icons/` | Name and icon for the home screen and the Play Store |
| `tools/` | Two small programs: `make_plan.py` and `build.py` |

## To change something

1. Change the file.
2. Run `python3 tools/build.py`. This step matters: without it, phones that already have the app keep the old version.
3. Upload the whole folder again.

Phones collect the new version the next time they open the app online, and show it the time after that.
Days already marked as read are saved by date, so an update never disturbs them. Highlights and notes are saved by verse, and are just as safe.

## To add 2028

1. Save the 2028 plan as `source/2028.xlsx`, with the same three sheets and columns as 2027.
2. Copy `source/2027.json` to `source/2028.json`. Change the year, the hashtag, the season dates and any new special days.
3. Run `python3 tools/make_plan.py 2028`, then `python3 tools/build.py`. (Needs `pip install openpyxl` once.)
4. Upload. The app moves from 2027 to 2028 by itself on 1 January.

## To publish free of charge

GitHub Pages: make a free account, create a public repository, upload everything in this folder, and turn on
Settings > Pages. If the account is called `throughthewholebible` and the repository
`throughthewholebible.github.io`, the address is `https://throughthewholebible.github.io/`.
Choose the address with care: readers' ticks belong to it, and a new address starts them from zero.

## Play Store, later

1. Publish the web app first. The Play Store app opens that same address, so one update serves both.
2. Make the Android package at https://www.pwabuilder.com (free) from the web address.
3. PWABuilder gives a file called `assetlinks.json`. Upload it to `.well-known/assetlinks.json` at the root of the
   address. The `.nojekyll` file must stay, or GitHub Pages hides that folder.
4. Google charges a one-time registration fee of US$25, and a new personal account must first run a closed test
   with at least 12 testers for 14 days in a row.
5. For the privacy policy, give the app's address followed by `#privacy`.

## Fonts

STIX Two Text, Inter and Atkinson Hyperlegible Next, all under the SIL Open Font License, included in `fonts/`.
