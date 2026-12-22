---
layout: default
title: Leaflet-providersESP
seo_title: "Leaflet-providersESP: mapas de España para Leaflet"
subtitle: Cartografía pública de España para tus mapas Leaflet
description: Mapas base, ortofotos y capas WMS y WMTS de organismos públicos de España para Leaflet. Explora proveedores y copia el código para tu mapa.
header_type: hero
excerpt: Explora mapas base, ortofotos y capas temáticas de organismos públicos y añádelos a Leaflet con una línea de código.
---

**Leaflet-providersESP** reúne configuraciones de servicios WMS y WMTS de
organismos públicos como el IGN, el CNIG o Catastro. Elige una capa por su nombre
y añádela a tu mapa **Leaflet**.

<div class="row g-5 my-7">
  <div class="col-12 md:col-4 d-grid"><a class="btn-solid theme-primary" href="{{ '/guia/' | relative_url }}">Empezar con Leaflet</a></div>
  <div class="col-12 md:col-4 d-grid"><a class="btn-outline theme-primary" href="{{ '/preview/' | relative_url }}">Explorar las capas</a></div>
  <div class="col-12 md:col-4 d-grid"><a class="btn-outline theme-primary" href="{{ '/visor/' | relative_url }}">Abrir el visor</a></div>
</div>

## Una capa, una línea

Una vez cargados **Leaflet** y el plugin, indica el nombre de la capa.

```js
L.tileLayer.providerESP('IGNBase.Todo').addTo(map);
```

<div class="my-3 rounded-4 overflow-hidden border border-primary">
  <iframe class="d-block w-100 ratio-4x3" title="Mapa interactivo con la capa IGNBase.Todo" src="{{ '/demo/minimal/' | relative_url }}" allowfullscreen loading="lazy"></iframe>
</div>

La [guía de uso]({{ '/guia/' | relative_url }}) explica cómo instalar el plugin e
incluye un ejemplo HTML completo que puedes guardar y abrir en el navegador.
También puedes usar **leaflet-providers** en el mismo mapa.

## Encuentra la cartografía que necesitas

- Para mapas base y ortofotos, empieza por `IGNBase` o `PNOA`.
- Para ver el relieve, explora `LiDAR` y las variantes de `MDT`.
- Para añadir información temática, superpón límites administrativos,
  hidrografía, transporte o información geofísica.

En la [vista previa]({{ '/preview/' | relative_url }}) puedes comparar miniaturas y
copiar el código. En el [visor]({{ '/visor/' | relative_url }}) puedes componer tu
mapa combinando fondos y capas temáticas a pantalla completa.

<a id="proveedores-disponibles"></a>
## Proveedores disponibles

La [referencia de capas]({{ '/capas/' | relative_url }}) describe cada nombre,
su contenido y sus limitaciones. Las miniaturas de la
[vista previa]({{ '/preview/' | relative_url }}) se generan a partir de las
definiciones del plugin.

La cobertura y la disponibilidad dependen de cada organismo, y algunas capas
solo se muestran a determinadas escalas. Antes de publicar un mapa, revisa la
[atribución y las condiciones de uso]({{ '/guia/' | relative_url }}#atribución-y-condiciones-de-uso).
{: .callout-note}

## Colabora

¿Has encontrado una capa que falla o quieres proponer otra?
[Abre una incidencia](https://github.com/dieghernan/leaflet-providersESP/issues)
con el nombre de la capa, la zona y el nivel de zoom. Consulta también la
[guía para contribuir](https://github.com/dieghernan/leaflet-providersESP/blob/main/CONTRIBUTING.md),
los [cambios de versión](https://github.com/dieghernan/leaflet-providersESP/blob/main/CHANGELOG.md)
y la [auditoría de servicios](https://github.com/dieghernan/leaflet-providersESP/blob/main/dev/audit/capabilities-audit.md).
