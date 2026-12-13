// Leaflet code for a layer, with or without the plugin. Shared by the preview and the viewer.
window.layerCode = (() => {
	'use strict';
	function plugin(name, options) {
		return 'L.tileLayer.providerESP(' + JSON.stringify(name) + (options
			? ', ' + JSON.stringify(options)
			: '') + ')';
	}
	function native(config, extra = {}) {
		const options = { ...config.options,
			...extra };
		delete options.providerName;
		let url = config.url;
		for (const key of Object.keys(options)) {
			if (url.includes('{' + key + '}')) {
				url = url.split('{' + key + '}').join(options[key]);
				delete options[key];
			}
		}
		const properties = Object.entries(options).map(([key, value]) => '\t' + JSON.stringify(key) + ': ' + (value === L.CRS.EPSG4326
			? 'L.CRS.EPSG4326'
			: JSON.stringify(value)));
		return (url.includes('{x}')
			? 'L.tileLayer('
			: 'L.tileLayer.wms(') + JSON.stringify(url) + ', {\n' + properties.join(',\n') + '\n})';
	}
	return { plugin,
		native };
})();
