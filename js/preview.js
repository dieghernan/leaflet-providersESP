// Adapted layout and interaction from leaflet-extras/leaflet-providers/preview (BSD-2-Clause).
(() => {
	'use strict';
	const status = document.getElementById('preview-status');
	if (!window.L || typeof providersESP === 'undefined') {
		status.textContent = 'No se ha podido cargar el mapa. Recarga la página.';
		return;
	}
	const content = document.getElementById('preview-content');
	const code = document.getElementById('preview-code');
	const search = document.getElementById('preview-search');
	const compact = window.matchMedia('(width < 768px), (max-height: 500px)');
	const panelButtons = [...document.querySelectorAll('.preview-tabbar [data-preview-panel]')];
	const layerPanel = document.getElementById('preview-layers');
	const layerTitle = document.getElementById('preview-layers-title');
	const list = document.getElementById('preview-list');
	function showPanel(panel) {
		content.dataset.previewPanel = panel;
		for (const button of panelButtons) {
			button.setAttribute('aria-expanded', String(button.dataset.previewPanel === panel));
		}
		code.open = !compact.matches || panel === 'code';
		layerTitle.textContent = panel === 'overlay'
			? 'Transparencias'
			: 'Fondos';
		layerPanel.setAttribute('aria-label', compact.matches
			? layerTitle.textContent
			: 'Capas disponibles');
		filter();
		revealActive();
	}
	// The list opens on the active layer of the group shown, so the current choice is in view.
	function revealActive() {
		const current = search.value
			? null
			: list.querySelector('.preview-card:not([hidden]):has(input:checked)');
		if (current) current.scrollIntoView({ block: 'center' });
		else list.scrollTop = 0;
	}
	function closePanel() {
		const active = panelButtons.find((button) => button.dataset.previewPanel === content.dataset.previewPanel);
		showPanel('');
		active?.focus();
	}
	for (const button of panelButtons) {
		button.addEventListener('click', () => {
			const panel = button.dataset.previewPanel;
			if (content.dataset.previewPanel === panel) {
				closePanel();
				return;
			}
			showPanel(panel);
			document.getElementById(button.getAttribute('aria-controls')).querySelector('.preview-sheet-close')
				.focus();
		});
	}
	for (const button of content.querySelectorAll('.preview-sheet-close')) button.addEventListener('click', closePanel);
	document.querySelector('.preview-skip').addEventListener('click', (event) => {
		event.preventDefault();
		if (compact.matches && !['base', 'overlay'].includes(content.dataset.previewPanel)) showPanel(matchingPanel());
		search.focus();
	});
	content.addEventListener('keydown', (event) => {
		if (!compact.matches || event.key !== 'Escape' || event.isComposing || !content.dataset.previewPanel) return;
		event.preventDefault();
		if (event.target === search && search.value) clearSearch();
		else closePanel();
	});
	// Embedded, the mouse wheel scrolls the page around the map.
	const map = L.map('preview-map', { scrollWheelZoom: window.self === window.top }).setView([40, -3], 5);
	window.addCreditsToggle(map);
	map.zoomControl.options.zoomInTitle = 'Acercar';
	map.zoomControl.options.zoomOutTitle = 'Alejar';
	function positionZoom() {
		map.zoomControl.setPosition(compact.matches
			? 'topleft'
			: 'bottomleft');
	}
	positionZoom();
	compact.addEventListener('change', () => {
		showPanel('');
		positionZoom();
	});
	const entries = [];
	const active = new Map();
	const miniatures = new Map();
	const groups = [];
	const mapSize = new ResizeObserver(() => map.invalidateSize());
	mapSize.observe(map.getContainer());
	function renderActiveStates() {
		const selected = entries.filter((entry) => active.has(entry.name) && map.hasLayer(active.get(entry.name)));
		const loading = selected.filter((entry) => entry.load?.loading);
		const failed = selected.filter((entry) => entry.load?.error);
		document.getElementById('preview-map').setAttribute('aria-busy', String(loading.length > 0));
		const message = failed.length
			? 'Error de carga: ' + failed.map((entry) => entry.name).join(', ') + '. Algunas teselas no han podido cargarse.'
			: loading.length
				? 'Cargando ' + loading.length + ' capas…'
				: '';
		const output = document.getElementById('preview-load-status');
		output.dataset.state = failed.length
			? 'error'
			: loading.length
				? 'loading'
				: 'ready';
		if (output.textContent !== message) output.textContent = message;
	}
	const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();
	function updateCode() {
		const selected = [...active.keys()].map((name) => entries.find((entry) => entry.name === name))
			.sort((a, b) => Number(a.overlay) - Number(b.overlay));
		document.getElementById('preview-plugin').textContent = selected.map((entry) => window.layerCode.plugin(entry.name) + '.addTo(map);').join('\n');
		document.getElementById('preview-native').textContent = selected.map((entry) => window.layerCode.native(entry.config) + '.addTo(map);').join('\n\n');
		const base = selected.find((entry) => !entry.overlay);
		document.getElementById('preview-base-active').textContent = 'Fondo activo: ' + (base
			? base.name
			: 'ninguno');
	}
	function choose(entry) {
		if (!entry.overlay) {
			for (const other of entries) {
				if (!other.overlay && active.has(other.name)) {
					map.removeLayer(active.get(other.name)); active.delete(other.name); other.input.checked = false;
				}
			}
			entry.input.checked = true;
		}
		if (entry.input.checked) {
			const layer = L.tileLayer.providerESP(entry.name);
			entry.load = window.watchLayerStatus(layer, renderActiveStates);
			layer.setZIndex(entry.overlay
				? 2
				: 1);
			active.set(entry.name, layer);
			layer.addTo(map);
		} else {
			map.removeLayer(active.get(entry.name)); active.delete(entry.name);
		}
		updateCode();
		renderActiveStates();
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
				search: normalize(name),
				config,
				overlay: Boolean(config.options.transparent || config.options.opacity < 1) });
		}
	}
	entries.sort((a, b) => a.name.localeCompare(b.name));
	const observer = new IntersectionObserver((changes) => {
		for (const change of changes) {
			const entry = change.target.entry;
			if (change.isIntersecting) {
				if (miniatures.has(entry.name)) continue;
				const miniature = L.map(entry.canvas, { attributionControl: false,
					zoomControl: false,
					dragging: false,
					touchZoom: false,
					doubleClickZoom: false,
					scrollWheelZoom: false,
					boxZoom: false,
					keyboard: false }).setView(map.getCenter(), map.getZoom());
				const layers = entry.overlay
					? [L.tileLayer.providerESP('IGNBase.Gris')]
					: [];
				layers.push(L.tileLayer.providerESP(entry.name));
				const states = layers.map((layer) => window.watchLayerStatus(layer, () => {
					const failed = states.some((state) => state.error);
					entry.tileStatus.textContent = failed
						? 'Error de carga'
						: states.some((state) => state.loading)
							? 'Cargando…'
							: '';
					entry.tileStatus.hidden = !entry.tileStatus.textContent; entry.tileStatus.dataset.error = String(failed);
				}));
				for (const layer of layers) layer.addTo(miniature);
				miniatures.set(entry.name, miniature);
			} else if (miniatures.has(entry.name)) {
				miniatures.get(entry.name).remove(); miniatures.delete(entry.name);
			}
		}
	}, { root: list });
	for (const overlay of [false, true]) {
		const group = document.createElement('section');
		group.className = 'preview-group';
		const heading = document.createElement('h2');
		heading.textContent = overlay
			? 'Superposiciones'
			: 'Fondos';
		const cards = document.createElement('div');
		cards.className = 'preview-group-cards';
		group.append(heading, cards); list.append(group);
		groups.push(group);
		for (const entry of entries.filter((item) => item.overlay === overlay)) {
			const card = document.createElement('label'); card.className = 'preview-card'; card.entry = entry;
			const canvas = document.createElement('div'); canvas.className = 'preview-mini'; canvas.setAttribute('aria-hidden', 'true'); entry.canvas = canvas;
			const tileStatus = document.createElement('span'); tileStatus.className = 'preview-tile-status'; tileStatus.id = 'preview-tile-state-' + entries.indexOf(entry); tileStatus.hidden = true; entry.tileStatus = tileStatus;
			const caption = document.createElement('span'); caption.className = 'preview-label';
			const input = document.createElement('input'); input.type = overlay
				? 'checkbox'
				: 'radio'; input.name = overlay
				? entry.name
				: 'preview-base'; input.setAttribute('aria-label', entry.name); entry.input = input;
			input.setAttribute('aria-describedby', tileStatus.id);
			input.addEventListener('change', () => choose(entry));
			const name = document.createElement('span'); name.className = 'preview-name'; name.textContent = entry.name; caption.title = entry.name;
			const indicator = document.createElement('span'); indicator.className = 'map-layer-badge preview-active'; indicator.textContent = 'Activa'; indicator.setAttribute('aria-hidden', 'true');
			caption.append(input, name, indicator); card.append(canvas, tileStatus, caption); cards.append(card); entry.card = card;
			observer.observe(card);
		}
	}
	map.on('moveend', () => {
		for (const miniature of miniatures.values()) miniature.setView(map.getCenter(), map.getZoom(), { animate: false });
	});
	function filter() {
		let count = 0;
		let total = 0;
		const panel = compact.matches && content.dataset.previewPanel;
		const restrictGroup = panel === 'base' || panel === 'overlay';
		const query = normalize(search.value.trim());
		for (const entry of entries) {
			const inGroup = !restrictGroup || entry.overlay === (panel === 'overlay');
			if (inGroup) total++;
			entry.card.hidden = !inGroup || !entry.search.includes(query);
			if (!entry.card.hidden) count++;
		}
		// On phones each sheet lists one kind of layer, counted as in the viewer.
		document.getElementById('preview-count').textContent = restrictGroup && count === total
			? count + (panel === 'overlay'
				? ' transparencias disponibles'
				: ' fondos disponibles')
			: count + ' de ' + total + ' capas';
		document.getElementById('preview-empty').hidden = count !== 0;
		for (const group of groups) group.hidden = !group.querySelector('.preview-card:not([hidden])');
	}
	search.addEventListener('input', filter);
	function clearSearch() {
		search.value = ''; filter(); search.focus();
	}
	document.getElementById('preview-clear-search').addEventListener('click', clearSearch);
	function matchingPanel() {
		const query = normalize(search.value.trim());
		const match = query && entries.find((entry) => entry.search.includes(query));
		return match?.overlay
			? 'overlay'
			: 'base';
	}
	function readHash() {
		search.value = new URLSearchParams(location.hash.slice(1)).get('filter') || '';
		if (compact.matches && search.value.trim()) showPanel(matchingPanel());
		else filter();
	}
	window.addEventListener('hashchange', readHash);
	showPanel('');
	readHash();
	const initial = entries.find((entry) => entry.name === 'IGNBase.Todo') || entries.find((entry) => !entry.overlay);
	choose(initial);
	if (!compact.matches) revealActive();
})();
