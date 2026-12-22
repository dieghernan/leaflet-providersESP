(() => {
	'use strict';
	const status = document.getElementById('map-status');
	if (!window.L || typeof providersESP === 'undefined') {
		status.textContent = 'No se ha podido cargar el mapa. Recarga la página.';
		return;
	}
	// The map opens fitted to the Peninsula and the Balearic Islands, so Spain fills the screen at any size.
	const map = L.map('map', { zoomControl: false,
		maxZoom: 22 }).fitBounds([[36, -9.3], [43.8, 4.3]]);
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

	function announce(message, duration = 2000) {
		feedback.textContent = message;
		window.clearTimeout(feedbackTimer);
		feedbackTimer = window.setTimeout(() => {
			feedback.textContent = '';
		}, duration);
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
		range.addEventListener('change', saveState);
		opacity.append('Opacidad ', range, percentage);
		return opacity;
	}

	// Layer actions are icon buttons named by aria-label and title; the zoom notice keeps a text button.
	function actionButton(content, label, focusKey, onClick, disabled = false) {
		const button = document.createElement('button');
		button.type = 'button';
		if (content.startsWith('bi-')) {
			button.className = 'icon-action';
			button.title = label;
			const icon = document.createElement('i');
			icon.className = 'bi ' + content;
			icon.setAttribute('aria-hidden', 'true');
			button.append(icon);
		} else {
			button.className = 'btn-outline theme-primary btn-sm';
			button.textContent = content;
		}
		button.setAttribute('aria-label', label);
		button.dataset.focusKey = focusKey;
		// aria-disabled keeps the button focusable when it reaches the top or bottom.
		if (disabled) button.setAttribute('aria-disabled', 'true');
		button.addEventListener('click', () => {
			if (!disabled) onClick();
		});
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
		const overlays = overlaysBottomUp();
		if (entry.overlay && overlays.length > 1) {
			const position = overlays.indexOf(entry);
			actions.append(
				actionButton('bi-arrow-up', 'Subir ' + entry.name, 'up:' + entry.name, () => moveOverlay(entry, 1), position === overlays.length - 1),
				actionButton('bi-arrow-down', 'Bajar ' + entry.name, 'down:' + entry.name, () => moveOverlay(entry, -1), position === 0)
			);
		}
		if (entry.overlay) {
			const visibility = visible
				? 'Ocultar'
				: 'Mostrar';
			actions.append(actionButton(visible
				? 'bi-eye-slash'
				: 'bi-eye', visibility + ' ' + entry.name, 'visibility:' + entry.name, () => {
				if (visible) map.removeLayer(entry.layer);
				else entry.layer.addTo(map);
			}));
		} else if (!visible) {
			actions.append(actionButton('bi-eye', 'Mostrar ' + entry.name, 'visibility:' + entry.name, () => showBackground(entry)));
		}
		if (entry.overlay || addedBackgrounds().length > 1) {
			actions.append(actionButton('bi-trash3', 'Quitar ' + entry.name, 'remove:' + entry.name, () => removeLayer(entry, true)));
		}
		entry.notice = document.createElement('p');
		entry.notice.className = 'layer-notice';
		item.append(row, entry.notice, opacityControl(entry));
		return item;
	}

	// Transparencies stack in the order of `added`; the visible background comes first.
	const overlaysBottomUp = () => added.filter((entry) => entry.overlay);
	const backgroundsVisibleFirst = () => addedBackgrounds().sort((a, b) => Number(shown(b)) - Number(shown(a)));
	const myMapOrder = () => overlaysBottomUp().reverse()
		.concat(backgroundsVisibleFirst());

	// Stack transparencies by position and list them in Leaflet's control from the top down, like Tu mapa.
	function syncOrder() {
		const overlays = overlaysBottomUp();
		overlays.forEach((entry, index) => entry.layer.setZIndex(index + 1));
		for (const entry of overlays) control.removeLayer(entry.layer);
		for (const entry of overlays.toReversed()) control.addOverlay(entry.layer, entry.name);
	}

	function moveOverlay(entry, delta) {
		const overlays = overlaysBottomUp();
		const target = overlays[overlays.indexOf(entry) + delta];
		if (!target) return;
		const from = added.indexOf(entry);
		const to = added.indexOf(target);
		[added[from], added[to]] = [added[to], added[from]];
		syncOrder();
		renderComposition((delta > 0
			? 'up:'
			: 'down:') + entry.name);
		announce(entry.name + (delta > 0
			? ' sube'
			: ' baja') + ' en tu mapa.');
	}

	// Leaflet wraps tile coordinates before applying bounds, so test the world copies around the view.
	function inView(bounds) {
		const area = L.latLngBounds(bounds);
		const view = map.getBounds();
		const copy = Math.round((view.getCenter().lng - area.getCenter().lng) / 360);
		return [copy - 1, copy, copy + 1].some((shift) => view.intersects([
			[area.getSouth(), area.getWest() + shift * 360],
			[area.getNorth(), area.getEast() + shift * 360]
		]));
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
		if (bounds && !inView(bounds)) {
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
		document.querySelector('[data-my-map-count]').textContent = String(added.length);
		toggleBadge.textContent = String(added.length);
		for (const entry of entries) {
			const included = added.includes(entry);
			entry.input.checked = included;
			entry.item.classList.toggle('is-added', included);
			entry.badge.hidden = !included;
		}
		updateNotices();
		saveState();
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
			layer.addTo(map);
			syncOrder();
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
	map.on('zoomend moveend', () => {
		updateNotices();
		saveState();
	});

	// The composition lives in the URL hash, so a link reopens the same map.
	const defaultView = { zoom: map.getZoom(),
		center: [map.getCenter().lat, map.getCenter().lng] };
	const defaultBackground = 'IGNBase.Todo';
	let restoring = true;
	const codeDetails = document.getElementById('my-map-code');

	function token(entry) {
		return (entry.overlay && !shown(entry)
			? '~'
			: '') + entry.name + (entry.opacity === entry.defaultOpacity
			? ''
			: '@' + entry.opacity);
	}

	function stateHash() {
		const center = map.wrapLatLng(map.getCenter());
		const view = map.getZoom() + '/' + center.lat.toFixed(4) + '/' + center.lng.toFixed(4);
		const backgrounds = backgroundsVisibleFirst().map(token)
			.join(',');
		const overlays = overlaysBottomUp().map(token)
			.join(',');
		const isDefault = view === defaultView.zoom + '/' + defaultView.center.map((value) => value.toFixed(4)).join('/') && backgrounds === defaultBackground && !overlays;
		return isDefault
			? ''
			: 'mapa=' + view + '&fondos=' + backgrounds + (overlays
				? '&capas=' + overlays
				: '');
	}

	function saveState() {
		if (restoring) return;
		const hash = stateHash();
		if (window.location.hash.slice(1) !== hash) {
			window.history.replaceState(null, '', window.location.pathname + window.location.search + (hash
				? '#' + hash
				: ''));
		}
		updateCode();
	}

	function restoreState() {
		const params = new URLSearchParams(window.location.hash.slice(1));
		const view = (/^(\d{1,2})\/(-?\d{1,2}(?:\.\d+)?)\/(-?\d{1,3}(?:\.\d+)?)$/).exec(params.get('mapa') || '');
		if (view && Number(view[1]) <= 22 && Math.abs(view[2]) <= 90) {
			map.setView(map.wrapLatLng([Number(view[2]), Number(view[3])]), Number(view[1]), { animate: false });
		}
		const missing = [];
		const read = (key, overlay) => (params.get(key) || '').split(',').filter(Boolean)
			.flatMap((item) => {
				const match = (/^(~?)([A-Za-z0-9.]+)(?:@(\d{1,3}))?$/).exec(item);
				const entry = match && entries.find((candidate) => candidate.name === match[2] && candidate.overlay === overlay);
				if (!entry || added.includes(entry)) {
					if (!entry) missing.push(match
						? match[2]
						: item);
					return [];
				}
				if (match[3]) entry.opacity = Math.min(100, Number(match[3]));
				return [
					{ entry,
						hidden: Boolean(match[1]) }
				];
			});
		const backgrounds = read('fondos', false);
		if (!backgrounds.length) backgrounds.push({ entry: entries.find((entry) => entry.name === defaultBackground) });
		for (const { entry } of backgrounds) addLayer(entry);
		showBackground(backgrounds[0].entry);
		for (const { entry, hidden } of read('capas', true)) {
			addLayer(entry);
			if (hidden) map.removeLayer(entry.layer);
		}
		if (missing.length) announce('No se han encontrado estas capas del enlace: ' + missing.join(', ') + '.', 6000);
	}

	function compositionCode(native) {
		const expression = (entry) => {
			const extra = entry.opacity === entry.defaultOpacity
				? undefined
				: { opacity: entry.opacity / 100 };
			return native
				? window.layerCode.native(providerOpts(entry.name), extra)
				: window.layerCode.plugin(entry.name, extra);
		};
		const backgrounds = backgroundsVisibleFirst();
		const overlays = overlaysBottomUp();
		const center = map.wrapLatLng(map.getCenter());
		const declarations = backgrounds.map((entry, index) => 'const fondo' + (index + 1) + ' = ' + expression(entry) + (index === 0
			? '.addTo(map)'
			: '') + ';')
			.concat(overlays.map((entry, index) => 'const transparencia' + (index + 1) + ' = ' + expression(entry) + (shown(entry)
				? '.addTo(map)'
				: '') + ';'));
		function list(items, prefix) {
			if (!items.length) return '{}';
			return '{\n' + items.map((entry, index) => '\t' + JSON.stringify(entry.name) + ': ' + prefix + (index + 1)).join(',\n') + '\n}';
		}
		return [
			'const map = L.map("map", { maxZoom: ' + map.getMaxZoom() + ' }).setView([' + center.lat.toFixed(4) + ', ' + center.lng.toFixed(4) + '], ' + map.getZoom() + ');',
			declarations.join(native
				? '\n\n'
				: '\n')
		].concat(added.length > 1
			? ['L.control.layers(' + list(backgrounds, 'fondo') + ', ' + list(overlays, 'transparencia') + ').addTo(map);']
			: []).join('\n\n');
	}

	function updateCode() {
		if (!codeDetails.open) return;
		document.getElementById('code-plugin').textContent = compositionCode(false);
		document.getElementById('code-native').textContent = compositionCode(true);
	}
	codeDetails.addEventListener('toggle', updateCode);

	async function copyText(text, success, failure, selectable) {
		try {
			await navigator.clipboard.writeText(text);
			announce(success);
			return true;
		} catch {
			if (selectable) {
				const range = document.createRange();
				range.selectNodeContents(selectable);
				window.getSelection().removeAllRanges();
				window.getSelection().addRange(range);
			}
			announce(failure, 6000);
			return false;
		}
	}
	// Like chulapa2's copy buttons, a copy button confirms in place for two
	// seconds: its icon turns into a check and its text into «Copiado».
	function confirmCopy(button) {
		const icon = button.querySelector('i');
		const label = button.querySelector('span');
		button.dataset.icon ??= icon.className;
		button.dataset.label ??= label.textContent;
		icon.className = 'bi bi-check-lg';
		label.textContent = 'Copiado';
		button.classList.replace('theme-primary', 'theme-success');
		window.clearTimeout(button.copiedTimer);
		button.copiedTimer = window.setTimeout(() => {
			icon.className = button.dataset.icon;
			label.textContent = button.dataset.label;
			button.classList.replace('theme-success', 'theme-primary');
		}, 2000);
	}
	const copyLink = document.getElementById('copy-link');
	copyLink.addEventListener('click', async() => {
		saveState();
		if (await copyText(window.location.href, 'Enlace copiado. Quien lo abra verá tu mapa.', 'No se ha podido copiar. Copia la dirección de la barra del navegador.')) confirmCopy(copyLink);
	});
	for (const [buttonId, codeId] of [['copy-plugin', 'code-plugin'], ['copy-native', 'code-native']]) {
		const button = document.getElementById(buttonId);
		button.addEventListener('click', async() => {
			const code = document.getElementById(codeId);
			if (await copyText(code.textContent, 'Código copiado al portapapeles.', 'Código seleccionado. Usa la opción Copiar de tu navegador.', code)) confirmCopy(button);
		});
	}

	// Starting again reloads the page without the hash; ask first when there is a composition to lose.
	document.addEventListener('click', (event) => {
		if (!event.target.closest('[data-reset-map]') || !window.location.hash) return;
		if (!window.confirm('¿Empezar de nuevo? Se quitarán las capas añadidas y el mapa volverá a la vista inicial.')) {
			event.preventDefault();
			event.stopImmediatePropagation();
		}
	}, true);
	window.addEventListener('hashchange', () => window.location.reload());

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
			entry.defaultOpacity = entry.opacity;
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
		syncTabbar();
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
		// On phones the keyboard would cover the list, so focus its first group instead.
		if (compact.matches) document.querySelector('#overlays-panel summary')?.focus();
		else search.focus();
	});
	search.addEventListener('input', filter);
	service.addEventListener('change', filter);

	const catalog = document.getElementById('viewer-controls');
	const catalogToggle = document.getElementById('catalog-toggle');
	// Compact screens open the catalog and the address search from a bottom bar instead.
	const tabbarButtons = [...document.querySelectorAll('[data-catalog-tab]')];
	const addressOpen = document.getElementById('address-open');
	// On compact screens the bar replaces the tabs, so the sheet's title names the open section.
	const catalogTitle = document.getElementById('catalog-title');
	function syncTabbar() {
		for (const button of tabbarButtons) {
			const current = button.dataset.catalogTab === currentTab;
			button.setAttribute('aria-expanded', String(Boolean(catalog?.open) && current));
			if (current) {
				catalogTitle.textContent = compact.matches
					? button.querySelector('span').firstChild.textContent.trim()
					: 'Capas';
			}
		}
	}
	function catalogOpener() {
		return compact.matches
			? tabbarButtons.find((button) => button.dataset.catalogTab === currentTab)
			: catalogToggle;
	}
	const closeCatalogButton = document.getElementById('close-catalog');
	const compact = window.matchMedia('(width < 768px), (max-height: 500px)');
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
		catalog.show();
		catalogToggle.setAttribute('aria-expanded', 'true');
		syncTabbar();
		fitCatalog();
	}

	function closeCatalog(restoreFocus = true) {
		catalog.close();
		catalog.classList.remove('keyboard-open');
		catalogToggle.setAttribute('aria-expanded', 'false');
		const opener = catalogOpener();
		syncTabbar();
		if (restoreFocus) opener.focus();
	}

	for (const button of tabbarButtons) {
		button.addEventListener('click', () => {
			const tab = button.dataset.catalogTab;
			if (catalog.open && currentTab === tab) {
				closeCatalog();
				return;
			}
			activateTab(tab);
			if (!catalog.open) openCatalog();
		});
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
		syncTabbar();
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
	window.addCreditsToggle(map);
	const attribution = map.attributionControl.getContainer();
	const messages = document.querySelector('.map-messages');
	new ResizeObserver(() => {
		messages.style.setProperty('--map-attribution-height', attribution.offsetHeight + 'px');
	}).observe(attribution);

	restoreState();
	restoring = false;
	saveState();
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
	// The address panel closes on any click outside it, so note its state before the bar button acts.
	let addressWasOpen = false;
	document.addEventListener('click', (event) => {
		if (event.target.closest('#address-open')) addressWasOpen = !document.getElementById('address-panel').hidden;
	}, true);
	window.addAddressSearch(map, () => {
		control.collapse();
		if (catalog.open && compact.matches) closeCatalog(false);
	});
	const addressToggle = document.getElementById('address-toggle');
	addressOpen.addEventListener('click', () => {
		if (!addressWasOpen) addressToggle.click();
	});
	new MutationObserver(() => {
		const open = addressToggle.getAttribute('aria-expanded') === 'true';
		addressOpen.setAttribute('aria-expanded', String(open));
		// The map's own search button is hidden on compact screens: focus returns to the bar.
		const active = document.activeElement;
		if (!open && compact.matches && (active === document.body || addressToggle.parentElement.contains(active))) addressOpen.focus();
	}).observe(addressToggle, { attributes: true,
		attributeFilter: ['aria-expanded'] });
})();
