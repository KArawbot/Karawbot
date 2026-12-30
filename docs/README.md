# KArawBOT website

Plain HTML, CSS and JavaScript with no build step.

- `index.html`: all page text
- `js/site.js`: values, industries, project steps, contact address (`CONTACT_EMAIL`), navigation demo
- `js/main.js`: the flight that one scroll starts (`FLY` sets its length in seconds)
- `js/space.js`, `js/city.js`: Milky Way and Earth, Bengaluru building
- `js/cover.js`: layers and position of the poster artwork on the cover
- `img/`: pictures and maps

A page opened by double-clicking shows the still poster, because browsers block 3D there. For the full site run a small local server in this folder:
`npx serve` or `python -m http.server 8000`, then open the address it prints.

Text marked "sample" or "concept" on the page is placeholder copy to confirm before launch.
Imagery credits are in the page footer and must stay there (Sentinel-2 cloudless, CC BY 4.0).
