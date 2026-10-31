# Vegetable Atlas

A responsive, multi-page educational Vegetable Atlas built with Node.js, Express and EJS. It contains a searchable catalogue, vegetable group collections, crop detail pages, comparison tools, seasonal planting guidance, horticulture pages, a glossary, and a learning library covering plant biology, vegetable chemistry, nutrition, growing, soil, pests, harvest and sustainability.

## Run on Windows

1. Install Node.js 20 or newer.
2. Extract the ZIP into a normal writable folder.
3. Double-click `START-WEBSITE.bat`.
4. On first launch, the script installs the Express and EJS dependencies.
5. Open `http://localhost:3000` in a browser.

To stop the site, close the terminal window running `npm start`.

## Run from PowerShell

```powershell
Set-Location -LiteralPath "C:\path\to\about_vegetables"
npm install
npm start
```

The default port is 3000. You can set another port with `$env:PORT=3001` before running `npm start`.

## Catalogue structure

The catalogue contains more than 1,500 entries divided into clearly labelled types:

- **Crop profiles** — core vegetable crops with botanical identity, broad origin notes, food context and growing guidance.
- **Named cultivar entries** — curated cultivar names linked to a parent crop profile. Cultivar-level details may vary and are not a substitute for a breeder or seed supplier record.
- **Crop-form guides** — educational profiles about crop-specific forms, use, growing or harvest traits. These are not presented as separately verified botanical species or as registered cultivar names.

This is a broad learning reference, not a taxonomic database or a promise that every named cultivar has an independently verified registration. For locally actionable planting advice, confirm recommendations with regional horticultural or agricultural extension resources.

## Useful commands

```powershell
npm run check
python scripts/build-catalogue.py
```

`npm run check` validates JavaScript syntax, the JSON datasets, unique slugs and links, guide coverage, template syntax, stylesheet structure, and core page wiring. The catalogue rebuild script only combines the source catalogues and updates counts; it intentionally preserves educational guides and their image assignments.

## Images and internet access

Most photographs are served from public image URLs, so internet access is required to load them. The website code and educational data are local. The launcher installs Node.js packages on the first run, which also requires internet access.

## Project structure

- `server.js` — Express routes and page data
- `views/` — EJS page templates and shared layout
- `public/css/` — base styles, responsive rules, vegetable theme and motion effects
- `public/js/site.js` — interactions, search suggestions and motion helpers
- `data/` — vegetable catalogue, groups, guide content, glossary and image assignments
- `scripts/` — catalogue rebuild and project validation
