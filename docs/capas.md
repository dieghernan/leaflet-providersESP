---
layout: default
permalink: /capas/
title: Referencia de capas
subtitle: Qué representa cada capa y qué debes tener en cuenta al utilizarla
excerpt: Nombres, contenido y limitaciones de las capas de leaflet-providersESP, agrupadas por proveedor.
description: Qué representa cada capa y qué debes tener en cuenta al utilizarla - Nombres, contenido y limitaciones de las capas de leaflet-providersESP, agrupadas por proveedor.
layer_reference: true
show_sidetoc: true
show_toc: false
---

Consulta aquí los nombres que acepta `L.tileLayer.providerESP()`, su contenido y
sus limitaciones. Para comparar imágenes y copiar código, abre la
[vista previa]({{ '/preview/' | relative_url }}). Para componer un mapa con
varias capas, usa el [visor]({{ '/visor/' | relative_url }}).

## Cómo leer esta referencia

- Los nombres sin variante seleccionan una capa predeterminada. Cuando dos nombres
  aparecen en la misma fila, representan la misma configuración.
- **Zoom mínimo** significa el mínimo configurado en el plugin. No garantiza que
  haya datos visibles en todo el territorio a esa escala. Si no se indica, el
  plugin no fija un mínimo específico para esa capa.
- **Zoom nativo 20** significa que el servicio WMTS proporciona teselas hasta ese
  nivel. Al ampliar más, Leaflet reutiliza esas teselas si la aplicación lo permite.
  No obtiene más detalle. Este límite no se aplica a las variantes WMS.
- Los rectángulos de cobertura configurados no describen la huella real de los
  datos. Una imagen vacía puede indicar falta de datos en esa zona o escala.
- Las capas son imágenes de servicios remotos: no descargan entidades vectoriales.
  Conserva la atribución y consulta las condiciones y metadatos de cada organismo.

Las observaciones de disponibilidad proceden de las comprobaciones del **27 al 29
de octubre de 2026**. No son una monitorización en tiempo real. Puedes consultar
la [auditoría de servicios](https://github.com/dieghernan/leaflet-providersESP/blob/main/dev/audit/capabilities-audit.md)
y las [comprobaciones de capas adicionales](https://github.com/dieghernan/leaflet-providersESP/blob/main/dev/audit/additional-layers-audit.md).

<div class="layer-reference" markdown="1">
{% for provider in site.data.layer_reference %}
## {{ provider.id }}

{{ provider.intro }}
{% if provider.layers[0].notes %}
| Nombre | Qué representa | Limitaciones o notas |
| --- | --- | --- |
{% for layer in provider.layers -%}
| {% for name in layer.names %}`{{ name }}`{% unless forloop.last %}, {% endunless %}{% endfor %} | {{ layer.represents }} | {{ layer.notes }} |
{% endfor %}{% else %}
| Nombre | Qué representa |
| --- | --- |
{% for layer in provider.layers -%}
| {% for name in layer.names %}`{{ name }}`{% unless forloop.last %}, {% endunless %}{% endfor %} | {{ layer.represents }} |
{% endfor %}{% endif %}{% endfor %}
</div>
