# Development version

## Changed

- Embedded in another page, the viewer and the preview leave out the site's navbar and the mouse wheel scrolls the page instead of zooming the map.
- The home page shows an interactive map of its one-line example instead of a picture. Over an embedded demo, the mouse wheel scrolls the page instead of zooming the map.
- **Empezar de nuevo** no longer asks for confirmation before discarding a composition.
- The code in **Tu mapa** keeps a single copy button per block, the one chulapa2 provides, and it no longer covers the code.
- On phones, the viewer and the preview fold the map credits into one line with a button to unfold them, and the viewer's bottom bar calls the address search **Buscar**, as the codigospostales viewer does.
- **Empezar de nuevo** shows the same icon in the viewer's toolbar and in the phone sheets.
- On phones, the preview counts its backgrounds and transparencies with the viewer's wording.
- The viewer and the preview fit the screen with chulapa2's `fill_viewport` option instead of their own full-height CSS.
- On phones, the preview's **¡Copiado!** tooltip shows above the **Código** sheet instead of behind it, and closing the sheet no longer leaves it in the corner of the screen.
- The preview calls its reset **Empezar de nuevo**, as the viewer does. On phones it moves from the bottom bar to the **Código** sheet, leaving three sections in the bar. The preview's list opens on the active layer, and its panel title no longer repeats the site name.
- The map viewer opens fitted to the Peninsula and the Balearic Islands, so Spain fills the screen on phones and computers. On computers the toolbar button reads **Añadir capas**, the layer panel's help is one line, and each catalog group shows its organization and layer count under its name.
- On phones, the layer preview starts with the map unobstructed. The bottom bar opens separate panels for basemap minimaps, overlay minimaps and code, and can reset the view. Each panel has a close button. Chulapa2 provides one native copy button per code block.
- On computers, the viewer's toolbar shares the navbar's container, so its title and buttons line up with the navbar.
- On phones, a bottom bar opens **Fondos**, **Transparencias**, **Tu mapa** and the address search, like an installed app. It replaces the toolbar and the sheet's tabs; **Empezar de nuevo** moves to **Tu mapa**, and the address search opens across the top of the map.
- The layer panel closes with an × button to the right of its title, on phones and computers.
- **Tu mapa** is more compact: each layer's actions are icon buttons beside its name, and the phone sheet uses one 14 px type scale with 44 px touch targets.
- The address search is a single field, as tall as the map's buttons: a search icon that also submits, the text and a close button. CartoCiudad is credited under its results. **Copiar enlace** confirms the copy in place, and the layer search shows a search icon. On phones the catalog's fields are 36 px tall with 16 px text, and adding transparencies from an empty **Tu mapa** no longer opens the keyboard.
- Text fields in the viewer and the preview use 16 px text on phones and touch screens, so iOS Safari no longer zooms the page when the address search opens or a search field gets focus. The address search controls are 44 px tall there, and its placeholder is shorter so it fits.
- The viewer normalizes the longitude of saved links and exported code after panning past the antimeridian, keeps coverage checks right on other world copies, and exports the map with its maximum zoom of 22.
- The map viewer saves the composition in the URL hash (view, backgrounds, transparencies, order, opacity and visibility), so a copied link reopens the same map. **Tu mapa** adds **Copiar enlace**, up and down buttons to reorder transparencies, and **Ver código** with and without the plugin (#30).
- **Restablecer** becomes **Empezar de nuevo**, with less visual weight (#30).
- On compact screens the layer panel is a non-modal sheet, so the map stays visible and usable while composing (#30).
- The preview and the viewer share the code generator in `docs/js/layer-code.js`. The preview's code is unchanged (#30).
- The map viewer groups layers by provider, with readable names, the organization and a link to the layer reference. Search ignores accents and matches names, descriptions, providers and organizations. Alias layers no longer appear twice (#29).
- When an added layer is outside its zoom range or coverage, the viewer says so and offers to zoom or move to it, for example `Catastro.Parcela` from zoom 15 (#29).
- The layer reference is generated from `docs/_data/layer_reference.json`, the same data used by the viewer (#29).
- The map viewer is a map composer. The **Capas** panel adds backgrounds and transparencies to **Tu mapa**, where their opacity, visibility and removal can be adjusted. Leaflet's standard layer control, titled **Tu mapa**, lists the same layers and keeps one background visible; the panel follows its changes. The catalog no longer refers to a selector (#28).
- The `/wms/`, `/wmts/` and `/allproviders/` pages redirect to the viewer. The service filter can be preselected with `?servicio=WMS` or `?servicio=WMTS`.
- The documentation describes the viewer with one purpose and the usage guide focuses on the plugin.

# v1.5.0 - *2026-10-29*

## Added

- Add 15 Spanish state mapping providers for historical imagery and maps, flood hazards, protected areas, statistical boundaries, slopes, geology, agriculture, forests, routes and solar potential. Each provider exposes at most 10 selected layers.

## Changed

- The viewer offers keyboard-accessible opacity sliders with visible percentages for active layers. Preview displays clipboard feedback over the map, distinguishes loading and error notices visually and lets users clear an empty search.

- Both map pages offer a reset action that reloads their initial state, clearing layer selections, map position, searches and markers without rebuilding Leaflet controls manually.

- The viewer distinguishes active layers from layers only available in its selector and starts with its ribbon collapsed on mobile. Both map pages report tile loading and errors; Preview miniatures have their own status indicators. Empty images are not classified as missing coverage.

- The viewer adds an expandable address search beside the location control, using CartoCiudad candidates and find endpoints. Selecting a result centers the map without changing its layers.

- Preview provides matching copy actions for both code formats with brief clipboard confirmations, clearer active-layer indicators and an explicit empty-search message.

- Adding a layer in the viewer ribbon also displays it immediately. New backgrounds replace the visible background while transparencies accumulate and stay above backgrounds. Previously added backgrounds remain available in Leaflet's layer control.

- The viewer provides brief selection feedback, a selector count badge, a one-time hint and visible-layer labels. Mobile users can close the ribbon with an explicit button. Long documentation pages use Chulapa's side table of contents.

- The map viewer uses a full-page map, a compact navigation strip and a collapsible ribbon with background and transparency tabs. Checked layers are registered in Leaflet's standard layer control, which manages their visibility. Code copying stays in Preview. A location button requests geolocation only when clicked. Existing WMS, WMTS and all-provider pages use the same viewer.

- The documentation now separates the introduction, usage guide and contributor instructions.
- A layer reference describes every provider and variant, including default names, compatibility aliases, scale limits and availability observations with their audit dates.
- The preview follows Leaflet Providers' full-map layout, with synchronized, lazy-loaded Spanish layer miniatures, active-layer code with and without the plugin and an initial view centered on Spain. It retains the shared site navigation and uses Spanish labels without a GitHub ribbon. Embedded examples open to a full-window map from their top-right control.

# v1.4.0 - *2026-10-28*

Capabilities and sample images audited on 2026-10-27 and 2026-10-28. Visual review approved by the maintainer on 2026-10-28. See the [audit report](dev/audit/capabilities-audit.md) for evidence, service versions and unresolved services.

## Added

- `IGNBase.Simplificado` adds the simplified street map.
- `Geofisica.EstacionesSismicas`, `HazardArea2015PGA`, `HazardArea2015Isolineas` and `HazardArea2015Intensidad` add seismic stations and the 2015 hazard maps.
- `RedTransporte.Pistas`, `CallesRodaje`, `Plataformas` and `TransporteCable` add airport detail and cable transport links.
- `UnidadesAdm.LimitesHistoricos` adds historical administrative boundaries.

- A reproducible `dist/leaflet-providersESP.min.js` distribution, generated with UglifyJS. The test command checks that it matches the source and runs browser checks against both versions.
- `CaminoDeSantiago.CaminosNordeste` is the preferred name for the current Caminos del Nordeste layer. `CaminosCatalanes` remains an alias for compatibility.
- `Geofisica.HazardArea2002` explicitly names the 2002 NCSE-02 hazard map. `HazardArea` remains an alias for compatibility.

## Deprecated

- `Copernicus.RiparianGreen` is deprecated because its service is unavailable and no equivalent official WMS has been identified. Creating the layer warns once per page. The variant remains callable for compatibility and is excluded from the site's available-layer lists and previews.

## Changed

- `Copernicus` and its eight supported variants use the official EEA WMS 1.3.0 services, preserving their public names and 2012/2015 products. Coverage now follows the European products rather than the retired Spain service. High-resolution layers request both 20 m and 100 m resolutions; Riparian, Natura 2000 and Urban Atlas request raster and vector layers to cover different scales. `ForestLeaf` uses EPSG:4326, including on the default Mercator map, and attribution credits the European Union's Copernicus Land Monitoring Service.

- Use WMS 1.3.0 for the verified services. `Catastro.Catastro` and `Catastro.Parcela` retain WMS 1.1.1; WMTS services retain version 1.0.0. Callers can still override `version`.

## Fixed

- Installation examples include Leaflet 1.9.4, its CSS, script loading order and a map container with an explicit height. CDN examples pin v1.4.0 and distinguish it from the main development branch.
- `CaminoDeSantiago.CaminosCatalanes` now requests the advertised `caminos_nordeste` layer, keeping the existing public variant name.
- `Cartociudad` and `Cartociudad.CodigosPostales` display postal codes from zoom 11 instead of 14, matching nonempty GetMap responses in Madrid and Logrono.
- `Cartociudad.Direcciones` starts at zoom 17 instead of 15, avoiding empty tiles at zooms 15 and 16 in the tested locations.
- `Catastro.Catastro`, `Catastro.Parcela`, `LimitesMaritimos`, `Militar`, `ParquesNaturales` and `PNOA.Mosaico` use verified HTTPS endpoints.
- `Geofisica.HazardArea` requests `HazardArea2002.NCSE-02` (the 2002 NCSE-02 hazard map), replacing the unavailable `NZ.HazardArea` layer.
- `Hidrografia.Subcuencas` uses MITECO's current GeoServer endpoint and its `subcuencas` layer, replacing an endpoint that returned an XML exception.
- `IGNBase`, `LiDAR`, `MDT`, `MTN`, `OcupacionSuelo` and `PNOA` limit native WMTS requests to zoom 20 and allow Leaflet to scale those tiles at higher configured zooms. WMS variants do not inherit this limit.
- `MDT` and `MDT.Relieve` request the advertised WMTS styles, `Elevaciones` and `Default` respectively.
- `MTN` and `OcupacionSuelo` send a single WMTS style parameter. `OcupacionSuelo` requests the advertised style for each layer.
- `providerOpts()` copies catalog options before resolving a layer, preventing provider names, attribution expansion and nested bounds from leaking between layers. Leaflet CRS objects, class instances and caller option precedence are preserved.

## Known issues

- `ADIF` returns HTTP 403 from this audit environment over HTTP and HTTPS. Its availability and supported WMS version remain unverified.
- `Copernicus.RiparianGreen` retains the retired IGN endpoint and remains unavailable, with no identified equivalent official WMS. The other Copernicus variants were migrated and verified on 2026-10-28.

# v1.3.3 - *2023-07-05*

## Added

- IDErioja.Relieve
- IDErioja.Claro
- IDErioja.Oscuro

## Changed
- IDErioja now is IDErioja.Base 

### Checks

- [x] Bump version on script
- [ ] Beautify
- [ ] Lint

# v1.3.2 - *2022-11-14*

Cleanup

## Added

- MDT.SpotElevation
- Geofisica
  -  ObservedEvents, NZ.HazardArea
- VigilanciaVolcanica

## Fixed

- MDT.CurvasNivel
- CaminoDeSantiago updated
- Copernicus updated 

# v1.3.1 - *2022-10-25*

## Fixed

Fix MDT.Relieve

### Checks

- [x] Bump version on script
- [x] Beautify
- [ ] Lint

# v1.3.0 - *2022-02-16*

## Added

- `Catastro`: `BuildingPart, AdministrativeBoundary, AdministrativeUnit`.

## Changed

NA

- [x] Bump version on script
- [x] Beautify
- [x] Lint

# v1.2.0 - *2020-10-26*

## Added

- `Hidrografia`: `POI, ManMade, LineaCosta, Rios, Humedales`.
- `PNOA` : `Mosaico`

## Changed

- `Hidrografia.Cuencas` from IDEE.
- Due to the addition of `PNOA.Mosaico`, previous `PNOA` needs to be called as `PNOA.MaximaActualidad` on the examples only (`PNOA` would still work).

- [x] Bump version on script
- [x] Beautify
- [x] Lint

# v1.1.2 - *2020-10-25*

## Fixed 

- CDN version.

# v1.1.1 - *2020-10-25*

## Fixed 

- Version on script

# v1.1.0 - *2020-10-25*

## Added

- `Hidrografia`: `Cuencas,Subcuencas`
- `Militar`: `CEGETM682, CECAF1M`
- `ADIF`
- `Copernicus`
- `Parques Naturales`
- `LimitesMaritimos`

## Changed

- Refactor of code
- `LPESP_composenames` renamed to `providerOpts`
- Strict mode added, global scope
- Attributions simplified

## Removed

NA

## Fixed

NA

### Checks

- [x] Bump version on script
- [x] Beautify
- [x] Lint

# v1.0.0 - *2020-10-23*

Initial version

## Added

Code and docs

## Changed

NA

## Removed

NA

## Fixed

NA

### Checks

- [x] Bump version on script
- [x] Beautify
- [ ] Lint

