(() => {
	'use strict';
	const status = document.getElementById('map-status');
	if (!window.L || typeof providersESP === 'undefined') {
		status.textContent = 'No se ha podido cargar el mapa. Recarga la página.';
		return;
	}
	const map = L.map('map', { zoomControl: false,
		maxZoom: 22 }).setView([40, -3], 5);
	L.control.zoom({ zoomInTitle: 'Acercar',
		zoomOutTitle: 'Alejar' }).addTo(map);

	const search = document.getElementById('layer-search');
	const service = document.getElementById('service-filter');
	const requestedService = new URLSearchParams(window.location.search).get('servicio');
	service.value = ['WMS', 'WMTS'].includes(requestedService)
		? requestedService
		: '';
	const feedback = document.getElementById('layer-feedback');
	const myMapList = document.getElementById('my-map-list');
	const myMapEmpty = document.getElementById('my-map-empty');
	const myMapCount = document.getElementById('my-map-count');
	const filters = document.querySelector('.catalog-filters');
	const layerCount = document.getElementById('layer-count');
	const tabs = ['backgrounds', 'overlays', 'my-map'];
	let currentTab = 'backgrounds';
	let feedbackTimer;

	// The composition: one background and the transparencies added on top of it, in order.
	const entries = [];
	let background;
	const overlays = [];

	function announce(message) {
		feedback.textContent = message;
		window.clearTimeout(feedbackTimer);
		feedbackTimer = window.setTimeout(() => {
			feedback.textContent = '';
		}, 2000);
	}

	function layerFor(entry) {
		if (!entry.layer) {
			entry.layer = L.tileLayer.providerESP(entry.name);
			entry.layer.setZIndex(entry.overlay
				? 1
				: 0);
			entry.load = window.watchLayerStatus(entry.layer, renderLayerStates);
		}
		entry.layer.setOpacity(entry.opacity / 100);
		return entry.layer;
	}

	function renderLayerStates() {
		const shown = entries.filter((entry) => entry.layer && map.hasLayer(entry.layer));
		const loading = shown.filter((entry) => entry.load.loading);
		const failed = shown.filter((entry) => entry.load.error);
		document.getElementById('map').setAttribute('aria-busy', String(loading.length > 0));
		const message = failed.length
			? 'Error de carga: ' + failed.map((entry) => entry.name).join(', ') + '. Algunas teselas no han podido cargarse.'
			: loading.length
				? 'Cargando ' + loading.length + ' capas…'
				: '';
		const output = document.getElementById('tile-status');
		if (output.textContent !== message) output.textContent = message;
	}

	function opacityControl(entry) {
		const control = document.createElement('label');
		control.className = 'layer-opacity';
		const range = document.createElement('input');
		range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '5';
		range.value = String(entry.opacity);
		range.dataset.focusKey = 'opacity:' + entry.name;
		range.setAttribute('aria-label', 'Opacidad de ' + entry.name);
		const percentage = document.createElement('output');
		percentage.textContent = entry.opacity + '%';
		range.setAttribute('aria-valuetext', percentage.textContent);
		range.addEventListener('input', () => {
			entry.opacity = Number(range.value);
			percentage.textContent = range.value + '%';
			range.setAttribute('aria-valuetext', percentage.textContent);
			entry.layer?.setOpacity(entry.opacity / 100);
		});
		control.append('Opacidad ', range, percentage);
		return control;
	}

	function actionButton(text, label, focusKey, onClick) {
		const button = document.createElement('button');
		button.type = 'button';
		button.className = 'btn-outline theme-primary btn-sm';
		button.textContent = text;
		button.setAttribute('aria-label', label);
		button.dataset.focusKey = focusKey;
		button.addEventListener('click', onClick);
		return button;
	}

	function myMapItem(entry) {
		const item = document.createElement('li');
		item.className = 'my-map-item';
		item.classList.toggle('is-hidden', Boolean(entry.hidden));
		const row = document.createElement('div');
		row.className = 'my-map-row';
		const name = document.createElement('span');
		name.className = 'my-map-name';
		name.textContent = entry.name;
		const kind = document.createElement('small');
		kind.className = 'map-layer-badge';
		kind.textContent = entry.overlay
			? entry.hidden
				? 'Oculta'
				: 'Transparencia'
			: 'Fondo';
		const title = document.createElement('div');
		title.className = 'my-map-title';
		title.append(name, ' ', kind);
		const actions = document.createElement('div');
		actions.className = 'my-map-actions';
		row.append(title, actions);
		if (entry.overlay) {
			const visibility = entry.hidden
				? 'Mostrar'
				: 'Ocultar';
			actions.append(
				actionButton(visibility, visibility + ' ' + entry.name, 'visibility:' + entry.name, () => toggleOverlay(entry)),
				actionButton('Quitar', 'Quitar ' + entry.name, 'remove:' + entry.name, () => removeOverlay(entry, true))
			);
		} else {
			actions.append(actionButton('Cambiar', 'Cambiar el fondo', 'change', () => {
				search.value = '';
				activateTab('backgrounds');
				entry.input.focus();
			}));
		}
		item.append(row, opacityControl(entry));
		return item;
	}

	function renderComposition(focusKey) {
		const restore = focusKey ?? (myMapList.contains(document.activeElement)
			? document.activeElement.dataset.focusKey
			: undefined);
		myMapList.replaceChildren(...[...overlays].reverse().map(myMapItem), myMapItem(background));
		myMapEmpty.hidden = overlays.length > 0;
		myMapCount.textContent = String(overlays.length + 1);
		for (const entry of entries) {
			const added = entry === background || overlays.includes(entry);
			entry.input.checked = added;
			entry.item.classList.toggle('is-added', added);
			entry.badge.hidden = !added;
			entry.badge.textContent = entry.overlay
				? entry.hidden
					? 'Oculta'
					: 'En tu mapa'
				: 'Fondo actual';
		}
		if (restore) {
			const target = [...myMapList.querySelectorAll('[data-focus-key]')].find((element) => element.dataset.focusKey === restore);
			(target ?? document.getElementById('my-map-tab')).focus();
		}
		renderLayerStates();
	}

	function setBackground(entry, userAction = false) {
		if (entry === background) return;
		if (background) map.removeLayer(background.layer);
		background = entry;
		layerFor(entry).addTo(map);
		renderComposition();
		if (userAction) announce('Fondo cambiado a ' + entry.name + '.');
	}

	function addOverlay(entry) {
		entry.hidden = false;
		overlays.push(entry);
		layerFor(entry).addTo(map);
		renderComposition();
		announce(entry.name + ' añadida a tu mapa.');
	}

	function removeOverlay(entry, fromMyMap = false) {
		const index = overlays.indexOf(entry);
		overlays.splice(index, 1);
		map.removeLayer(entry.layer);
		// Keep the keyboard on a nearby control instead of losing focus with the removed row.
		const nextFocus = fromMyMap
			? overlays.length
				? 'remove:' + overlays[Math.max(0, index - 1)].name
				: 'change'
			: undefined;
		renderComposition(nextFocus);
		announce(entry.name + ' quitada de tu mapa.');
	}

	function toggleOverlay(entry) {
		entry.hidden = !entry.hidden;
		if (entry.hidden) map.removeLayer(entry.layer);
		else entry.layer.addTo(map);
		renderComposition();
	}

	for (const [provider, definition] of Object.entries(providersESP)) {
		for (const variant of definition.variants
			? Object.keys(definition.variants)
			: [null]) {
			if (definition.deprecated || variant && definition.variants[variant].deprecated) continue;
			const name = variant
				? provider + '.' + variant
				: provider;
			const config = providerOpts(name);
			entries.push({ name,
				overlay: Boolean(config.options.transparent || config.options.opacity < 1),
				service: config.url.includes('{x}')
					? 'WMTS'
					: 'WMS',
				opacity: Math.round((config.options.opacity ?? 1) * 100) });
		}
	}
	entries.sort((a, b) => a.name.localeCompare(b.name));
	for (const entry of entries) {
		const label = document.createElement('label');
		label.className = 'catalog-layer';
		const input = document.createElement('input');
		input.type = entry.overlay
			? 'checkbox'
			: 'radio';
		if (!entry.overlay) input.name = 'background';
		const name = document.createElement('span');
		name.textContent = entry.name;
		// The badge describes the state without becoming part of the layer's accessible name.
		const badge = document.createElement('small');
		badge.className = 'map-layer-badge';
		badge.id = 'layer-state-' + entries.indexOf(entry);
		badge.hidden = true;
		input.setAttribute('aria-describedby', badge.id);
		label.append(input, name);
		input.addEventListener('change', () => {
			if (!entry.overlay) setBackground(entry, true);
			else if (input.checked) addOverlay(entry);
			else removeOverlay(entry);
		});
		const item = document.createElement('div');
		item.className = 'catalog-item';
		item.append(label, badge);
		Object.assign(entry, { input,
			badge,
			item });
		document.getElementById(entry.overlay
			? 'overlays-panel'
			: 'backgrounds-panel').append(item);
	}

	function prioritizeAdded() {
		if (currentTab === 'my-map') return;
		const panel = document.getElementById(currentTab + '-panel');
		const focused = document.activeElement;
		const items = [...panel.children];
		items.sort((a, b) => Number(b.classList.contains('is-added')) - Number(a.classList.contains('is-added')));
		items.forEach((item, index) => {
			if (item !== panel.children[index]) panel.insertBefore(item, panel.children[index]);
		});
		if (panel.contains(focused) && focused !== document.activeElement) focused.focus();
	}

	const normalize = (value) => value.normalize('NFD').replace(/[̀-ͯ]/g, '')
		.toLowerCase();
	function filter() {
		const query = normalize(search.value.trim());
		for (const entry of entries) {
			entry.item.hidden = !normalize(entry.name).includes(query) || Boolean(service.value && entry.service !== service.value);
		}
		const composing = currentTab === 'my-map';
		filters.hidden = composing;
		layerCount.hidden = composing;
		if (composing) return;
		const overlaysTab = currentTab === 'overlays';
		const count = entries.filter((entry) => entry.overlay === overlaysTab && !entry.item.hidden).length;
		layerCount.textContent = count === 0
			? 'No hay capas con estos filtros.'
			: count + (overlaysTab
				? ' transparencias disponibles'
				: ' fondos disponibles');
		document.getElementById(currentTab + '-panel').scrollTop = 0;
	}

	function activateTab(name) {
		currentTab = name;
		for (const tab of tabs) {
			const selected = tab === name;
			const button = document.getElementById(tab + '-tab');
			button.setAttribute('aria-selected', String(selected));
			button.tabIndex = selected
				? 0
				: -1;
			document.getElementById(tab + '-panel').hidden = !selected;
		}
		filter();
		prioritizeAdded();
	}
	for (const tab of tabs) {
		const button = document.getElementById(tab + '-tab');
		button.addEventListener('click', () => activateTab(tab));
		button.addEventListener('keydown', (event) => {
			const index = tabs.indexOf(tab);
			const next = { ArrowLeft: tabs[(index + tabs.length - 1) % tabs.length],
				ArrowRight: tabs[(index + 1) % tabs.length],
				Home: tabs[0],
				End: tabs[tabs.length - 1] }[event.key];
			if (!next) return;
			event.preventDefault();
			activateTab(next);
			document.getElementById(next + '-tab').focus();
		});
	}
	document.getElementById('my-map-add').addEventListener('click', () => {
		activateTab('overlays');
		search.focus();
	});
	search.addEventListener('input', filter);
	service.addEventListener('change', filter);

	const catalog = document.getElementById('viewer-controls');
	const catalogToggle = document.getElementById('catalog-toggle');
	const closeCatalogButton = document.getElementById('close-catalog');
	const compact = window.matchMedia('(max-width: 760px), (max-height: 500px)');
	const viewport = window.visualViewport;

	function fitCatalog() {
		if (!viewport) return;
		const vh = viewport.height;
		const offsetTop = viewport.offsetTop;
		const bottomInset = Math.max(0, window.innerHeight - vh - offsetTop);
		catalog.style.setProperty('--catalog-viewport-height', vh + 'px');
		catalog.style.setProperty('--catalog-viewport-bottom', bottomInset + 'px');
		// Undo pinch zoom and keep the panel expanded through the keyboard's closing animation.
		const visibleRatio = vh * viewport.scale / window.innerHeight;
		const keyboardOpening = document.activeElement === search && visibleRatio < 0.8;
		const viewportStillReduced = catalog.classList.contains('keyboard-open') && visibleRatio < 0.95;
		const keyboardOpen = catalog.open && compact.matches && (keyboardOpening || viewportStillReduced);
		catalog.classList.toggle('keyboard-open', keyboardOpen);
	}

	function openCatalog() {
		fitCatalog();
		prioritizeAdded();
		if (compact.matches) catalog.showModal();
		else catalog.show();
		catalogToggle.setAttribute('aria-expanded', 'true');
		fitCatalog();
	}

	function closeCatalog() {
		catalog.close();
		catalog.classList.remove('keyboard-open');
		catalogToggle.setAttribute('aria-expanded', 'false');
		catalogToggle.focus();
	}

	catalogToggle.addEventListener('click', () => {
		if (catalog.open) closeCatalog();
		else openCatalog();
	});
	closeCatalogButton.addEventListener('click', closeCatalog);
	catalog.addEventListener('cancel', (event) => {
		event.preventDefault();
		closeCatalog();
	});
	catalog.addEventListener('keydown', (event) => {
		if (event.key === 'Escape') {
			event.preventDefault();
			closeCatalog();
		}
	});
	compact.addEventListener('change', () => {
		if (!catalog.open) return;
		catalog.close();
		openCatalog();
	});
	viewport?.addEventListener('resize', fitCatalog);
	viewport?.addEventListener('scroll', fitCatalog);
	search.addEventListener('focus', () => {
		fitCatalog();
		requestAnimationFrame(() => {
			fitCatalog();
			search.scrollIntoView({ block: 'nearest',
				inline: 'nearest' });
		});
	});

	new ResizeObserver(() => map.invalidateSize()).observe(document.getElementById('map'));
	const attribution = map.attributionControl.getContainer();
	const messages = document.querySelector('.map-messages');
	new ResizeObserver(() => {
		messages.style.setProperty('--map-attribution-height', attribution.offsetHeight + 'px');
	}).observe(attribution);

	setBackground(entries.find((entry) => entry.name === 'IGNBase.Todo'));
	status.textContent = '';
	filter();

	const locate = L.control({ position: 'topleft' });
	let position;
	locate.onAdd = () => {
		const container = L.DomUtil.create('div', 'leaflet-bar');
		const button = L.DomUtil.create('button', 'locate-button', container);
		button.type = 'button'; button.id = 'locate'; button.title = 'Localizarme'; button.setAttribute('aria-label', 'Localizarme');
		button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></svg>';
		L.DomEvent.disableClickPropagation(container); L.DomEvent.disableScrollPropagation(container);
		button.addEventListener('click', () => {
			if (!navigator.geolocation) {
				status.textContent = 'Tu navegador no permite obtener la ubicación.'; return;
			}
			button.disabled = true; button.setAttribute('aria-busy', 'true'); status.textContent = 'Buscando tu ubicación…';
			navigator.geolocation.getCurrentPosition((result) => {
				const center = [result.coords.latitude, result.coords.longitude];
				if (position) map.removeLayer(position);
				position = L.circleMarker(center, { radius: 7,
					color: '#fff',
					weight: 2,
					fillColor: '#0969da',
					fillOpacity: 1 }).addTo(map)
					.bindTooltip('Tu ubicación');
				map.setView(center, 14); status.textContent = 'Ubicación encontrada.'; button.disabled = false; button.removeAttribute('aria-busy');
			}, (error) => {
				status.textContent = error.code === 1
					? 'No has dado permiso para acceder a tu ubicación.'
					: 'No se ha podido obtener tu ubicación. Inténtalo de nuevo.';
				button.disabled = false; button.removeAttribute('aria-busy');
			}, { timeout: 10000,
				maximumAge: 60000 });
		});
		return container;
	};
	locate.addTo(map);
	window.addAddressSearch(map, () => {});
})();
