# New Year 2027 greeting

An animated greeting page: a balloon, a letter, a moonlit rose garden, a flower heart, four flower portraits, a year recap video and a bouquet. Plain HTML, CSS and JavaScript, with nothing to install or build.

## Put it online with GitHub Pages

1. Create a repository and upload everything in this folder. `index.html` must sit at the top level, not inside another folder.
2. Open **Settings**, then **Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then save.
4. After a minute or two the page is at `https://<username>.github.io/<repository>/`.

A free GitHub account needs a public repository for Pages, so the photos, letter and video can be seen by anyone who finds the repository. The page asks search engines not to list it, but that does not make it private.

## Run it on your computer

Browsers limit pages opened by double-click, so start a small server in this folder:

```
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Page content, including the letter |
| `css/styles.css` | Layout, colours and transitions |
| `js/flora.js` | Roses, leaves, petals and butterflies |
| `js/balloons.js` | Background garden, balloon bursts and petal sweeps |
| `js/garden.js` | Garden, flower heart and portraits |
| `js/finale.js` | Video, download button and bouquet |
| `js/app.js` | Moves between the scenes |
| `js/audio.js` | Background song and sound effects |
| `js/portrait-data.js` | Flower positions for the four photos |
| `js/bouquet-data.js` | Rose names and positions in the bouquet |
| `assets/` | Photos, song, video and rose artwork |

File names are case-sensitive on GitHub Pages, so keep them exactly as they are.
