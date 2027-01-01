---
layout: default
permalink: /guia/
title: Guía de uso
subtitle: De la primera capa a un mapa con varios proveedores
excerpt: Instalación, ejemplos y opciones de leaflet-providersESP.
description: De la primera capa a un mapa con varios proveedores - Instalación, ejemplos y opciones de leaflet-providersESP.
show_sidetoc: true
show_toc: false
---

## Instalación

Carga primero el CSS y el JavaScript de **Leaflet** y después
**leaflet-providersESP**. Carga también **leaflet-providers** si quieres usar sus
capas en el mismo mapa.

### Vía CDN

Estas etiquetas cargan la versión publicada `v1.5.0` con **Leaflet** `1.9.4`.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css">
<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>
<script src="https://cdn.jsdelivr.net/gh/dieghernan/leaflet-providersESP@v1.5.0/dist/leaflet-providersESP.min.js"></script>
```

Para seguir el desarrollo en `main`, sustituye solo el script del plugin por:

```html
<script src="https://cdn.jsdelivr.net/gh/dieghernan/leaflet-providersESP@main/dist/leaflet-providersESP.min.js"></script>
```

La URL de `main` carga el código más reciente de esa rama. Usa una versión
publicada para fijar la versión del plugin o los archivos locales para probar
cambios de tu copia del repositorio.
{: .callout-tip}

### Local

Copia `dist/leaflet-providersESP.min.js` junto a tu archivo HTML y sustituye el
script del plugin en el ejemplo completo de abajo por:

```html
<script src="./leaflet-providersESP.min.js"></script>
```

También puedes copiar `dist/leaflet-providersESP.js` y usar
`src="./leaflet-providersESP.js"` para cargar el código sin minificar. Los archivos
están en [dist/](https://github.com/dieghernan/leaflet-providersESP/tree/main/dist).
Mantén las referencias al CSS y al JavaScript de **Leaflet** antes del plugin.

## Ejemplos

### Un mapa completo

Guarda este ejemplo como `index.html` y ábrelo en el navegador. El contenedor del
mapa necesita una altura explícita para ser visible.

```html
<!doctype html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Mapa de España</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css">
    <script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>
    <script src="https://cdn.jsdelivr.net/gh/dieghernan/leaflet-providersESP@v1.5.0/dist/leaflet-providersESP.min.js"></script>
    <style>
        html, body { height: 100%; margin: 0; }
        #map { height: 100%; width: 100%; }
    </style>
</head>
<body>
    <div id="map"></div>
    <script>
var map = L.map('map').setView([40.4166, -3.7038], 12);
L.tileLayer.providerESP('IGNBase.Todo').addTo(map);
    </script>
</body>
</html>
```

<div id="btndemo1" class="my-3 rounded-4 overflow-hidden border border-primary">
  <iframe class="d-block w-100 ratio-4x3" title="Mapa base del IGN en la Puerta del Sol" src="{{ '/demo/minimal/' | relative_url }}" allowfullscreen loading="lazy"></iframe>
</div>

### Varias capas

Los siguientes fragmentos sustituyen el contenedor y el script del mapa del
ejemplo completo. Conserva los estilos y las dependencias del `<head>`.

```html
<div id="map"></div>
<script>
var map = L.map('map').setView([37.053333, -3.311389], 15);
L.tileLayer.providerESP('LiDAR').addTo(map);
L.tileLayer.providerESP('MDT.CurvasNivel').addTo(map);
L.tileLayer.providerESP('NombresGeograficos').addTo(map);
</script>
```

<div id="btndemo2" class="my-3 rounded-4 overflow-hidden border border-primary">
  <iframe class="d-block w-100 ratio-4x3" title="Mapa de relieve con curvas de nivel y nombres geográficos" src="{{ '/demo/overlays/' | relative_url }}" allowfullscreen loading="lazy"></iframe>
</div>

### leaflet-providersESP + leaflet-providers

Este fragmento carga también **leaflet-providers** para combinar sus fondos
con una transparencia de este plugin en el control de capas de **Leaflet**.

```html
<div id="map"></div>
<script src="https://cdn.jsdelivr.net/npm/leaflet-providers@4.0.0/leaflet-providers.js"></script>
<script>
var map = L.map('map').setView([38.8, -5.3], 5);
var base = {
	'OpenStreetMap': L.tileLayer.provider('OpenStreetMap.Mapnik').addTo(map),
	'Esri topográfico': L.tileLayer.provider('Esri.WorldTopoMap')
};
var over = {
	'Terremotos (últimos 30 días)': L.tileLayer.providerESP('Geofisica.Terremotos30dias').addTo(map)
};
L.control.layers(base, over).addTo(map);
</script>
```

<div id="btndemo3" class="my-3 rounded-4 overflow-hidden border border-primary">
  <iframe class="d-block w-100 ratio-4x3" title="Mapa con fondos de OpenStreetMap y Esri y una capa de terremotos" src="{{ '/demo/leafletproviders/' | relative_url }}" allowfullscreen loading="lazy"></iframe>
</div>

## Elegir una capa

Cada capa se identifica con `Proveedor.Variante`, por ejemplo `IGNBase.Gris`.
Si omites la variante, el plugin usa la predeterminada del proveedor.
`IGNBase` e `IGNBase.Todo` muestran la misma cartografía y cada llamada crea una
capa de **Leaflet** independiente.

Busca una capa en la [vista previa]({{ '/preview/' | relative_url }}), comprueba
su aspecto y copia su llamada a `L.tileLayer.providerESP()`.
La [referencia de capas]({{ '/capas/' | relative_url }}) explica qué representa
cada nombre y sus limitaciones de cobertura, escala y disponibilidad.

## Fondos, transparencias y opciones

Un fondo aporta la cartografía principal. Las transparencias son capas que
**Leaflet** superpone al fondo para mostrar información como límites
administrativos o curvas de nivel. Algunas capas solo muestran datos dentro de
su zona de cobertura o a partir de cierto nivel de zoom.

Puedes pasar opciones de **Leaflet** como segundo argumento:

```js
L.tileLayer.providerESP('UnidadesAdm.Limites', {
    opacity: 0.7
}).addTo(map);
```

## Probar capas sin programar

- En la [vista previa]({{ '/preview/' | relative_url }}), los minimapas siguen
  el centro y el zoom del mapa principal. Busca una capa por nombre y pulsa
  su miniatura para activarla. En móvil, abre **Fondos** o **Transparencias**
  en la barra inferior para ver sus minimapas. Abre **Código** para ver el
  código de las capas activas y pulsa la **X** para volver al mapa. En
  escritorio, el código aparece en **Capas activas y código**. Cada bloque
  tiene un botón de copia.
- El [visor]({{ '/visor/' | relative_url }}) sirve para componer tu mapa a
  pantalla completa: añade fondos y transparencias, cambia entre ellos con el
  control de capas estándar de **Leaflet** y ordénalos o ajusta su opacidad en
  **Tu mapa**. Usa **Copiar enlace** para compartir la composición o **Ver código**
  para llevarla a tu web. El visor solo solicita tu ubicación cuando pulsas el
  botón de ubicación y solo consulta CartoCiudad cuando buscas una dirección.

## Compatibilidad y cambios de nombres

La API de este plugin es `L.tileLayer.providerESP()`. La de **leaflet-providers**
es `L.tileLayer.provider()`. Puedes usar ambas en el mismo mapa. No necesitas
cargar **leaflet-providers** si solo usas las capas de este proyecto.

### Nombres de variantes y capas obsoletas

Desde la versión 1.4.0, los nombres recomendados son
`CaminoDeSantiago.CaminosNordeste` y `Geofisica.HazardArea2002` (mapa NCSE-02 de
2002). Los nombres anteriores, `CaminoDeSantiago.CaminosCatalanes` y
`Geofisica.HazardArea`, siguen funcionando como alias de las mismas capas.

Las variantes activas de `Copernicus` usan los servicios oficiales de la Agencia
Europea de Medio Ambiente (EEA) y conservan sus nombres y los productos de
2012 y 2015. La cobertura depende del producto.
`ForestLeaf` solicita EPSG:4326 automáticamente, también en el mapa Mercator
predeterminado de **Leaflet**. Las otras variantes usan EPSG:3857. Las peticiones
combinan las resoluciones o las capas ráster y vectoriales disponibles para que el
servicio seleccione la representación adecuada según la escala.

`Copernicus.RiparianGreen` está obsoleta. El servicio ha dejado de estar disponible
y el catálogo carece de un WMS oficial equivalente. El plugin admite el nombre
por compatibilidad y emite un aviso en la consola una vez por página. La variante
queda fuera de las listas de capas disponibles y de la vista previa.
{: .callout-warning}

## Si el mapa no se ve

- Comprueba que el contenedor tiene altura y que cargas el CSS de **Leaflet**.
- Carga el JavaScript de **Leaflet** antes del plugin y crea el mapa después del
  contenedor HTML.
- Acércate a la zona de cobertura: una capa puede no tener datos en todo el
  territorio o a todas las escalas.
- Consulta la consola y la pestaña de red del navegador. Una petición fallida
  puede deberse al servicio remoto, a sus condiciones de acceso o a CORS.
- Si una capa transparente parece vacía, añade un fondo y prueba a acercarte
  a su zona de cobertura.

## Atribución y condiciones de uso

Mantén visible el control de atribución de **Leaflet** y consulta las condiciones
del organismo antes de reutilizar sus mapas. El plugin incorpora la atribución
configurada para cada capa. La licencia MIT cubre el código del plugin.
{: .callout-important}

La presencia de una capa en el catálogo no garantiza su disponibilidad. Consulta
las [incidencias conocidas](https://github.com/dieghernan/leaflet-providersESP/blob/main/CHANGELOG.md)
y la [auditoría de servicios](https://github.com/dieghernan/leaflet-providersESP/blob/main/dev/audit/capabilities-audit.md)
para conocer las comprobaciones realizadas y sus fechas.
