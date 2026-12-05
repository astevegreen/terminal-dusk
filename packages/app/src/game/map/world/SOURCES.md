# Where the world map comes from (L3, #479)

The real-geography map is made from two free sources. `pnpm --filter @terminal-dusk/app map:build` turns them into
the two files committed here.

| File here                           | Made from                                                                                                                                                                                                                                                                                                                                                                      | Licence                                                    |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| `blueMarble.webp`                   | NASA Blue Marble Next Generation, July 2004, with sea floor: `world.topo.bathy.200407.3x5400x2700.jpg`                                                                                                                                                                                                                                                                         | Public domain (NASA). Credit asked: NASA Earth Observatory |
| `sharp/blueMarble-<col>-<row>.webp` | The same picture, cut to the same box into a 4 by 2 grid of tiles, at up to 3 pixels to the map unit (#878). From NASA's `world.topo.bathy.200407.3x21600x10800.jpg` when it is saved in `map-sources/` (8.6 pixels to the unit: the 1.5 times limit holds at the deepest zoom on every screen); otherwise from the 5400 wide picture above, at its own 2.1 pixels to the unit | Public domain (NASA)                                       |
| `worldArt.json`                     | Natural Earth 1:50m Admin 0 countries: `ne_50m_admin_0_countries.geojson`                                                                                                                                                                                                                                                                                                      | Public domain (Natural Earth)                              |

Downloads:

- Pictures: NASA's July 2004 Blue Marble with topography and bathymetry, image record 73751. Visible Earth's pages
  now send you to NASA's Earth Observatory homepage, but the files still download from NASA's image server:
  https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73751/world.topo.bathy.200407.3x5400x2700.jpg and
  https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73751/world.topo.bathy.200407.3x21600x10800.jpg (27 MB;
  the committed sharp tiles were built from it on 5 Dec 2026).
- Countries: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
  (the newest file, not a numbered release: the committed `worldArt.json` was built from the copy downloaded on 29 Oct 2026)

## The credit

The map's toolbar shows "Blue Marble imagery: NASA Earth Observatory" while the drawn map is open. NASA asks for
the credit. Its logo is not used: NASA does not allow the logo to suggest it endorses a product.

## What the build does

- **Crop** (`crop.json`): 125°W to 155°E and 72°N to 46°S, 7 map units to the degree, so the map is 1960 by 826
  units. The picture is cut to the same box (pixels 825 to 5025 across and 270 to 2040 down), scaled to 2800 by 1180,
  and saved as WebP at the best quality that fits in 500 KB.
- **Borders**: UN-recognised, as the owner decided. Kosovo is drawn inside Serbia, Somaliland inside Somalia,
  Northern Cyprus inside Cyprus, and Crimea inside Ukraine. A border is an edge two countries share, so no coast is
  drawn over the picture.
- **Shapes**: one per game country, for its region's tint. Natural Earth's default file draws Crimea as a piece of
  Russia; the build gives that piece to Ukraine (so no border cuts it off) and uses its outline as the game's Crimea.
  (A file that draws Crimea inside Ukraine gets Ukraine's land between 32°E and 37°E, south of 46.15°N, instead.) France's is only its European land. Points are kept to a tenth of a map unit (#878: whole units stair-stepped at the deepest zoom), and specks under 2 square
  units are dropped.

## Rebuilding

1. Save the downloads in `packages/app/map-sources/` (the 21600 pixel picture too, or the sharp tiles come out blurrier
   and `sharpZoom.e2e.ts` fails) (git ignores that folder; `map-sources/` at the top of the
   repository works too).
2. Run `pnpm --filter @terminal-dusk/app map:build`.
3. Run the app's tests: `worldArt.test.ts` checks every game country has a shape around its place, and that both
   files are within their size budgets.
