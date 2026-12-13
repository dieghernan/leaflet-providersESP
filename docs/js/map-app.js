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

	// Leaflet's native control lists the layers of the map and keeps a single background visible.
	// The viewer sets its own z-indexes: backgrounds at 0 and transparencies above them.
	const control = L.control.layers({}, {}, { collapsed: true,
		autoZIndex: false }).addTo(map);
	const layersPanel = control.getContainer();
	const toggle = layersPanel.querySelector('.leaflet-control-layers-toggle');
	toggle.title = 'Cambiar entre las capas de tu mapa'; toggle.setAttribute('aria-label', 'Cambiar entre las capas de tu mapa');
	const toggleBadge = document.createElement('span'); toggleBadge.className = 'layer-count-badge'; toggleBadge.setAttribute('aria-hidden', 'true'); toggle.append(toggleBadge);
	const hint = document.createElement('p'); hint.id = 'layers-hint'; hint.className = 'layers-hint'; hint.setAttribute('role', 'tooltip'); hint.hidden = true;
	hint.textContent = 'Aquí puedes cambiar de fondo y mostrar u ocultar transparencias.'; layersPanel.append(hint);
	let hintShown = false;
	let hintTimer;
	function hideHint() {
		hint.hidden = true; toggle.removeAttribute('aria-describedby'); window.clearTimeout(hintTimer);
	}
	toggle.addEventListener('click', hideHint);
	L.DomEvent.off(layersPanel, 'mouseenter mouseleave');
	const layersList = layersPanel.querySelector('.leaflet-control-layers-list');
	layersList.id = 'leaflet-layer-options';
	layersList.setAttribute('aria-labelledby', 'leaflet-layer-title');
	toggle.setAttribute('aria-controls', 'leaflet-layer-options'); toggle.setAttribute('aria-expanded', 'false');
	new MutationObserver(() => {
		toggle.setAttribute('aria-expanded', String(layersPanel.classList.contains('leaflet-control-layers-expanded')));
	}).observe(layersPanel, { attributes: true,
		attributeFilter: ['class'] });
	toggle.addEventListener('keydown', (event) => {
		if (event.key === ' ') {
			event.preventDefault(); control.expand();
		}
	});
	const layersHeader = document.createElement('div');
	layersHeader.className = 'layers-header';
	const layersTitle = document.createElement('h2');
	layersTitle.id = 'leaflet-layer-title';
	layersTitle.textContent = 'Tu mapa';
	const closeLayersButton = document.createElement('button');
	closeLayersButton.type = 'button';
	closeLayersButton.className = 'layers-close';
	closeLayersButton.setAttribute('aria-label', 'Cerrar capas');
	closeLayersButton.textContent = '×';
	layersHeader.append(layersTitle, closeLayersButton);
	layersPanel.prepend(layersHeader);
	function closeLayers() {
		control.collapse(); toggle.focus();
	}
	closeLayersButton.addEventListener('click', closeLayers);
	document.addEventListener('click', (event) => {
		if (!layersPanel.contains(event.target)) control.collapse();
	}, true);
	document.addEventListener('keydown', (event) => {
		if (event.key === 'Escape' && layersPanel.classList.contains('leaflet-control-layers-expanded')) closeLayers();
	});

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

	// Tu mapa: the layers added from the catalog, in order. Visibility is read from Leaflet.
	const entries = [];
	const added = [];
	const shown = (entry) => Boolean(entry.layer && map.hasLayer(entry.layer));
	const addedBackgrounds = () => added.filter((entry) => !entry.overlay);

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
		const visible = entries.filter(shown);
		const loading = visible.filter((entry) => entry.load.loading);
		const failed = visible.filter((entry) => entry.load.error);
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
		const opacity = document.createElement('label');
		opacity.className = 'layer-opacity';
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
		opacity.append('Opacidad ', range, percentage);
		return opacity;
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
		const visible = shown(entry);
		const item = document.createElement('li');
		item.className = 'my-map-item';
		item.classList.toggle('is-hidden', !visible);
		const row = document.createElement('div');
		row.className = 'my-map-row';
		const name = document.createElement('span');
		name.className = 'my-map-name';
		name.textContent = entry.description;
		const id = document.createElement('code');
		id.className = 'my-map-id';
		id.textContent = entry.name;
		const kind = document.createElement('small');
		kind.className = 'map-layer-badge';
		kind.textContent = entry.overlay
			? visible
				? 'Transparencia'
				: 'Transparencia oculta'
			: visible
				? 'Fondo visible'
				: 'Fondo';
		const title = document.createElement('div');
		title.className = 'my-map-title';
		title.append(name, ' ', kind, id);
		const actions = document.createElement('div');
		actions.className = 'my-map-actions';
		row.append(title, actions);
		if (entry.overlay) {
			const visibility = visible
				? 'Ocultar'
				: 'Mostrar';
			actions.append(actionButton(visibility, visibility + ' ' + entry.name, 'visibility:' + entry.name, () => {
				if (visible) map.removeLayer(entry.layer);
				else entry.layer.addTo(map);
			}));
		} else if (!visible) {
			actions.append(actionButton('Mostrar', 'Mostrar ' + entry.name, 'visibility:' + entry.name, () => showBackground(entry)));
		}
		if (entry.overlay || addedBackgrounds().length > 1) {
			actions.append(actionButton('Quitar', 'Quitar ' + entry.name, 'remove:' + entry.name, () => removeLayer(entry, true)));
		}
		entry.notice = document.createElement('p');
		entry.notice.className = 'layer-notice';
		item.append(row, entry.notice, opacityControl(entry));
		return item;
	}

	function myMapOrder() {
		const overlays = added.filter((entry) => entry.overlay).reverse();
		const backgrounds = addedBackgrounds().sort((a, b) => Number(shown(b)) - Number(shown(a)));
		return overlays.concat(backgrounds);
	}

	// Leaflet hides a layer outside its zoom range or bounds; say so instead of showing an empty map.
	function availability(entry) {
		const { minZoom, maxZoom, bounds } = entry.layer.options;
		const zoom = map.getZoom();
		if (minZoom !== undefined && zoom < minZoom) {
			return { text: 'Visible desde el zoom ' + minZoom + '.',
				badge: 'Desde zoom ' + minZoom,
				action: 'Acercar',
				run: () => map.setZoom(minZoom) };
		}
		if (maxZoom !== undefined && zoom > maxZoom) {
			return { text: 'Visible hasta el zoom ' + maxZoom + '.',
				badge: 'Hasta zoom ' + maxZoom,
				action: 'Alejar',
				run: () => map.setZoom(maxZoom) };
		}
		if (bounds && !map.getBounds().intersects(bounds)) {
			return { text: 'Fuera de su zona de cobertura.',
				badge: 'Fuera de zona',
				action: 'Ir a la zona',
				run: () => map.fitBounds(bounds) };
		}
		return null;
	}

	function updateNotices() {
		for (const entry of added) {
			const visible = shown(entry);
			const problem = visible
				? availability(entry)
				: null;
			entry.badge.textContent = !visible
				? 'Oculta'
				: problem?.badge ?? 'Visible';
			const notice = entry.notice;
			if (!notice || notice.dataset.state === (problem?.text ?? '')) continue;
			const hadFocus = notice.contains(document.activeElement);
			notice.dataset.state = problem?.text ?? '';
			notice.hidden = !problem;
			notice.replaceChildren(...problem
				? [problem.text + ' ', actionButton(problem.action, problem.action + ' para ver ' + entry.name, 'notice:' + entry.name, problem.run)]
				: []);
			if (hadFocus) notice.parentElement.querySelector('[data-focus-key]')?.focus();
		}
	}

	function renderComposition(focusKey) {
		const restore = focusKey ?? (myMapList.contains(document.activeElement)
			? document.activeElement.dataset.focusKey
			: undefined);
		myMapList.replaceChildren(...myMapOrder().map(myMapItem));
		myMapEmpty.hidden = added.some((entry) => entry.overlay);
		myMapCount.textContent = String(added.length);
		toggleBadge.textContent = String(added.length);
		for (const entry of entries) {
			const included = added.includes(entry);
			entry.input.checked = included;
			entry.item.classList.toggle('is-added', included);
			entry.badge.hidden = !included;
		}
		updateNotices();
		if (restore) {
			// A button can disappear after its action; the same layer's opacity slider is the closest control.
			const keys = [restore, 'opacity:' + restore.slice(restore.indexOf(':') + 1)];
			const controls = [...myMapList.querySelectorAll('[data-focus-key]')];
			const target = keys.map((key) => controls.find((element) => element.dataset.focusKey === key)).find(Boolean);
			(target ?? document.getElementById('my-map-tab')).focus();
		}
		renderLayerStates();
	}

	// Programmatic changes follow the same rule as the native control: one visible background.
	function showBackground(entry) {
		for (const other of addedBackgrounds()) {
			if (other !== entry && shown(other)) map.removeLayer(other.layer);
		}
		entry.layer.addTo(map);
	}

	function addLayer(entry, userAction = false) {
		added.push(entry);
		const layer = layerFor(entry);
		if (entry.overlay) {
			control.addOverlay(layer, entry.name);
			layer.addTo(map);
		} else {
			control.addBaseLayer(layer, entry.name);
			showBackground(entry);
		}
		renderComposition();
		if (!userAction) return;
		const problem = shown(entry) && availability(entry);
		announce(entry.name + ' añadida a tu mapa.' + (problem
			? ' ' + problem.text
			: ''));
		if (!hintShown && added.length > 1) {
			hintShown = true; hint.hidden = false; toggle.setAttribute('aria-describedby', hint.id); hintTimer = window.setTimeout(hideHint, 4000);
		}
	}

	function removeLayer(entry, fromMyMap = false) {
		const backgrounds = addedBackgrounds();
		if (!entry.overlay && backgrounds.length === 1) {
			entry.input.checked = true;
			announce('Tu mapa necesita al menos un fondo.');
			return;
		}
		const order = myMapOrder();
		const position = order.indexOf(entry);
		const wasShown = shown(entry);
		added.splice(added.indexOf(entry), 1);
		control.removeLayer(entry.layer);
		map.removeLayer(entry.layer);
		if (!entry.overlay && wasShown) showBackground(addedBackgrounds().at(-1));
		// Keep the keyboard on a nearby control instead of losing focus with the removed row.
		let nextFocus;
		if (fromMyMap) {
			const remaining = myMapOrder();
			const neighbour = remaining[Math.min(position, remaining.length - 1)];
			nextFocus = neighbour && (neighbour.overlay || addedBackgrounds().length > 1)
				? 'remove:' + neighbour.name
				: 'opacity:' + neighbour.name;
		}
		renderComposition(nextFocus);
		announce(entry.name + ' quitada de tu mapa.');
	}

	// The native control changes visibility directly; Tu mapa and the catalog follow Leaflet.
	map.on('layeradd layerremove', (event) => {
		if (entries.some((entry) => entry.layer === event.layer)) renderComposition();
	});
	map.on('zoomend moveend', updateNotices);

	const normalize = (value) => value.normalize('NFD').replace(/[̀-ͯ]/g, '')
		.toLowerCase();

	// Readable names come from the layer reference, the same data that generates /capas/.
	const reference = JSON.parse(document.getElementById('layer-reference').textContent);
	const described = new Map();
	for (const group of reference) {
		group.entries = [];
		group.layers.forEach((layer, order) => {
			for (const name of layer.names) {
				described.set(name, { group,
					layer,
					order });
			}
		});
	}

	for (const [provider, definition] of Object.entries(providersESP)) {
		for (const variant of definition.variants
			? Object.keys(definition.variants)
			: [null]) {
			if (definition.deprecated || variant && definition.variants[variant].deprecated) continue;
			const name = variant
				? provider + '.' + variant
				: provider;
			const info = described.get(name);
			// Aliases repeat another layer of the catalog.
			if (info?.layer.alias) continue;
			let group = info?.group ?? reference.find((item) => item.id === provider);
			if (!group) {
				group = { id: provider,
					title: provider,
					organization: '',
					entries: [] };
				reference.push(group);
			}
			const config = providerOpts(name);
			const entry = { name,
				description: info
					? info.layer.represents.replaceAll('`', '').replace(/\.$/, '')
					: name,
				order: info?.order ?? Infinity,
				group,
				overlay: Boolean(config.options.transparent || config.options.opacity < 1),
				service: config.url.includes('{x}')
					? 'WMTS'
					: 'WMS',
				opacity: Math.round((config.options.opacity ?? 1) * 100) };
			entry.search = normalize([name, entry.description, group.title, group.organization].join(' '));
			entries.push(entry);
			group.entries.push(entry);
		}
	}

	function catalogItem(entry) {
		const label = document.createElement('label');
		label.className = 'catalog-layer';
		const input = document.createElement('input');
		input.type = 'checkbox';
		const text = document.createElement('span');
		text.className = 'catalog-text';
		const name = document.createElement('span');
		name.textContent = entry.description;
		const id = document.createElement('code');
		id.className = 'catalog-id';
		id.textContent = entry.name;
		text.append(name, ' ', id);
		// The badge describes the state without becoming part of the layer's accessible name.
		const badge = document.createElement('small');
		badge.className = 'map-layer-badge';
		badge.id = 'layer-state-' + entries.indexOf(entry);
		badge.hidden = true;
		input.setAttribute('aria-describedby', badge.id);
		label.append(input, text);
		input.addEventListener('change', () => {
			if (input.checked) addLayer(entry, true);
			else removeLayer(entry);
		});
		const item = document.createElement('div');
		item.className = 'catalog-item';
		item.append(label, badge);
		Object.assign(entry, { input,
			badge,
			item });
		return item;
	}

	const groups = [];
	for (const overlay of [false, true]) {
		const panel = document.getElementById(overlay
			? 'overlays-panel'
			: 'backgrounds-panel');
		for (const source of reference) {
			const members = source.entries.filter((entry) => entry.overlay === overlay)
				.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
			if (!members.length) continue;
			const details = document.createElement('details');
			details.className = 'catalog-group';
			const summary = document.createElement('summary');
			const title = document.createElement('span');
			title.className = 'catalog-group-title';
			title.textContent = source.title;
			const meta = document.createElement('small');
			meta.className = 'catalog-group-meta';
			summary.append(title, ' ', meta);
			const more = document.createElement('a');
			more.className = 'catalog-more';
			// A fixed relative path: the viewer lives at /visor/ beside /capas/.
			more.href = '../capas/#' + encodeURIComponent(source.id.toLowerCase());
			more.target = '_blank';
			more.rel = 'noopener';
			const context = document.createElement('span');
			context.className = 'visually-hidden';
			context.textContent = ' de ' + source.title + ' (se abre en otra pestaña)';
			more.append('Detalles en la referencia', context);
			details.append(summary, ...members.map(catalogItem), more);
			panel.append(details);
			groups.push({ details,
				meta,
				members,
				organization: source.organization });
		}
	}

	let lastQuery;
	function filter() {
		const query = normalize(search.value.trim());
		const words = query.split(/\s+/);
		for (const entry of entries) {
			entry.item.hidden = !words.every((word) => entry.search.includes(word)) || Boolean(service.value && entry.service !== service.value);
		}
		// Searching opens every matching group; clearing the search leaves open only the groups in use.
		for (const group of groups) {
			const count = group.members.filter((entry) => !entry.item.hidden).length;
			group.details.hidden = count === 0;
			group.meta.textContent = [
				group.organization, count === 1
					? '1 capa'
					: count + ' capas'
			].filter(Boolean).join(' · ');
			if (query) group.details.open = true;
			else if (query !== lastQuery) group.details.open = group.members.some((entry) => added.includes(entry));
		}
		lastQuery = query;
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

	new ResizeObserver(() => {
		map.invalidateSize();
		layersPanel.style.setProperty('--layers-height', Math.max(60, map.getSize().y - 65) + 'px');
	}).observe(document.getElementById('map'));
	const attribution = map.attributionControl.getContainer();
	const messages = document.querySelector('.map-messages');
	new ResizeObserver(() => {
		messages.style.setProperty('--map-attribution-height', attribution.offsetHeight + 'px');
	}).observe(attribution);

	addLayer(entries.find((entry) => entry.name === 'IGNBase.Todo'));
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
	window.addAddressSearch(map, () => control.collapse());
})();
