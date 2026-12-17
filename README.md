# itsfizys

A static personal site with five tabs: home, music, projects, journal, and more.

----------------------------------------------------------------

## Overview

This site is built with plain HTML, CSS, and JavaScript. There is no build step. All editable content lives in `config.js`. The site reads from `window.SITE_CONFIG` and renders each tab in the browser.

Live data comes from two sources:

- Discord status and profile data come from the Lanyard API.
- Music comes from a Spotify album embed.

----------------------------------------------------------------

## Features

- Home page with live Discord username, avatar, name, and status.
- Home card that shows the current activity or "no activity".
- Music tab with one Spotify embed that contains exactly five songs.
- Projects tab with a carousel for Hedwig and AeroXDevs.
- Journal tab with article pages that open in the browser.
- More tab with setup, contact, and commissions.
- Central config file for all text, links, images, and content.

----------------------------------------------------------------

## Project structure

```
index.html
styles.css
app.js
config.js
vercel.json
assets/
  avatar.png
  icon.png
  banners/
    hedwig.jpg
    aeroxdevs.jpg
  blog/
    hedwig.jpg
    aerox.jpg
  icons/
  screenshots/
    home.png
    music.png
    projects.png
    journal.png
    more.png
```

----------------------------------------------------------------

## Configuration

Edit `config.js` to change any content. The file exports `window.SITE_CONFIG`. Common fields:

- `site.title` and `site.description`
- `profile.name`, `profile.handle`, `profile.avatar`, `profile.status`
- `projects.items`
- `journal.posts`
- `more.contact.socials`
- `music.embedId`

After editing, reload the page.

----------------------------------------------------------------

## Lanyard

The home page fetches live Discord data from:

```
https://api.lanyard.rest/v1/users/1124248109472550993
```

The user id is set in `app.js`. The page updates the username, avatar, name, and status. If there is no current activity, the home card shows "no activity".

----------------------------------------------------------------

## Music

The music tab uses one Spotify embed. The album id is:

```
64uUQtKfndQguejYmA40lL
```

The embed URL is:

```
https://open.spotify.com/embed/album/64uUQtKfndQguejYmA40lL?utm_source=generator&theme=0
```

The album contains exactly five songs. There is no "spotify playlist" pill.

----------------------------------------------------------------

## Projects

The projects tab shows two items:

- Hedwig: a premium all-in-one Discord bot.
- AeroXDevs: a developer community.

Each item has a title, description, image, and link.

----------------------------------------------------------------

## Journal

Journal cards open readable article pages. Each post uses a `content` array. Each item in the array becomes one paragraph. The first paragraph is styled as a lead.

----------------------------------------------------------------

## Screenshots

### Home

![Home page](assets/screenshots/home.png)

### Music

![Music page](assets/screenshots/music.png)

### Projects

![Projects page](assets/screenshots/projects.png)

### Journal

![Journal page](assets/screenshots/journal-v2.png)

### More

![More page](assets/screenshots/more.png)

----------------------------------------------------------------

## Hosting on Vercel

1. Push this folder to a Git repository.
2. Import the repository in Vercel.
3. Vercel detects a static site. No build command is needed.
4. Deploy.

The included `vercel.json` sets clean URLs and disables trailing slashes.

----------------------------------------------------------------

## Local preview

Run a static server in the project folder:

```
python3 -m http.server 3000
```

Then open `http://localhost:3000`.

----------------------------------------------------------------

## Credits

Made by itsfizys.

Inspired by adoomi.dev.

- GitHub: https://github.com/itsfizys
- YouTube: https://youtube.com/@aeroxdevs
- Email: aeroxdevs@gmail.com
- Discord: @itsfizys

----------------------------------------------------------------

## License

All rights reserved.