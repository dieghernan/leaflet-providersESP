const { test, expect } = require('@playwright/test');
const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

test.beforeEach(async({ page }, testInfo) => {
	if (testInfo.project.name === 'minified') await page.route('**/providers.js', async(route) => route.fulfill({ response: await page.request.get('/providers.min.js') }));
	await page.route('https://**/*', (route) => route.fulfill({ contentType: 'image/png',
		body: tile }));
});

const catalogCheckbox = (page, name) => page.getByRole('checkbox', { name: new RegExp('(^|\\s)' + name.replaceAll('.', '\\.') + '$') });
const hash = (page) => new URL(page.url()).hash.slice(1);

// Compact screens hide the sheet's tabs: the bottom bar opens each section instead.
async function openTab(page, tab) {
	const sheetTab = page.getByRole('tab', { name: tab });
	if (await sheetTab.isVisible()) await sheetTab.click();
	else {
		const barButton = page.locator('.viewer-tabbar').getByRole('button', { name: tab });
		// The bar button of the open section closes the sheet, so only press it to switch.
		if (await barButton.getAttribute('aria-expanded') !== 'true') await barButton.click();
	}
}

async function addLayer(page, tab, name) {
	await openTab(page, tab);
	await page.locator('#layer-search').fill(name);
	await catalogCheckbox(page, name).check();
}

test('a link restores backgrounds, transparencies, order, opacity, visibility and view', async({ page }) => {
	const state = 'mapa=8/41.6500/-0.8800&fondos=IGNBase.Gris,IGNBase.Todo&capas=UnidadesAdm.Limites@60,~UnidadesAdm.Unidades';
	await page.goto('/viewer.html#' + state + ',NoExiste.Capa');
	await expect(page.locator('#layer-feedback')).toHaveText('No se han encontrado estas capas del enlace: NoExiste.Capa.');
	expect(hash(page)).toBe(state);
	for (let visit = 0; visit < 2; visit++) {
		await expect(page.locator('.leaflet-tile-pane .leaflet-layer')).toHaveCount(2);
		await page.locator('#catalog-toggle').click();
		await page.getByRole('tab', { name: /Tu mapa/ }).click();
		await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['UnidadesAdm.Unidades', 'UnidadesAdm.Limites', 'IGNBase.Gris', 'IGNBase.Todo']);
		await expect(page.getByRole('slider', { name: 'Opacidad de UnidadesAdm.Limites' })).toHaveValue('60');
		await expect(page.getByRole('button', { name: 'Mostrar UnidadesAdm.Unidades' })).toBeVisible();
		await expect(page.locator('#my-map-list .my-map-item').nth(2)).toContainText('Fondo visible');
		await page.reload();
	}
	await page.goto('/viewer.html#mapa=99/0/0&fondos=UnidadesAdm.Limites');
	await page.locator('#catalog-toggle').click();
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['IGNBase.Todo']);
	expect(hash(page)).not.toContain('capas=');
	expect(hash(page)).not.toContain('mapa=99');
});

test('transparencies are reordered with the keyboard, in Leaflet and in the URL', async({ page }) => {
	await page.goto('/viewer.html');
	expect(hash(page)).toBe('');
	await page.locator('#catalog-toggle').click();
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Limites');
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Unidades');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['UnidadesAdm.Unidades', 'UnidadesAdm.Limites', 'IGNBase.Todo']);
	await expect(page.getByRole('button', { name: 'Subir UnidadesAdm.Unidades' })).toHaveAttribute('aria-disabled', 'true');
	await expect(page.getByRole('button', { name: 'Subir IGNBase.Todo' })).toHaveCount(0);
	const down = page.getByRole('button', { name: 'Bajar UnidadesAdm.Unidades' });
	await down.focus();
	await page.keyboard.press('Enter');
	await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['UnidadesAdm.Limites', 'UnidadesAdm.Unidades', 'IGNBase.Todo']);
	await expect(down).toBeFocused();
	await expect(down).toHaveAttribute('aria-disabled', 'true');
	await page.keyboard.press('Enter');
	await expect(page.locator('#my-map-list .my-map-id').first()).toHaveText('UnidadesAdm.Limites');
	await expect(page.locator('#layer-feedback')).toHaveText('UnidadesAdm.Unidades baja en tu mapa.');
	// Opening the side panel resizes the map, so only the layers are compared here.
	expect(hash(page)).toMatch(/^mapa=\d+\/[^&]+&fondos=IGNBase\.Todo&capas=UnidadesAdm\.Unidades,UnidadesAdm\.Limites$/);
	await page.locator('.leaflet-control-layers-toggle').click();
	await expect(page.locator('.leaflet-control-layers-overlays label')).toHaveText([/UnidadesAdm\.Limites/, /UnidadesAdm\.Unidades/]);
	const zIndex = (name) => page.evaluate((url) => Number([...document.querySelectorAll('.leaflet-layer')].find((layer) => layer.querySelector('img')?.src.includes(url))?.style.zIndex), name);
	expect(await zIndex('AU.AdministrativeBoundary')).toBeGreaterThan(await zIndex('AU.AdministrativeUnit&'));
});

test('hiding and showing a transparency keeps its place in the stack', async({ page }) => {
	await page.goto('/viewer.html#fondos=IGNBase.Todo&capas=UnidadesAdm.Limites,UnidadesAdm.Unidades');
	await page.locator('#catalog-toggle').click();
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await page.getByRole('button', { name: 'Ocultar UnidadesAdm.Limites' }).click();
	await page.getByRole('button', { name: 'Mostrar UnidadesAdm.Limites' }).click();
	await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['UnidadesAdm.Unidades', 'UnidadesAdm.Limites', 'IGNBase.Todo']);
	const zIndex = (name) => page.evaluate((url) => Number([...document.querySelectorAll('.leaflet-layer')].find((layer) => layer.querySelector('img')?.src.includes(url))?.style.zIndex), name);
	await expect.poll(() => zIndex('AU.AdministrativeBoundary')).toBe(1);
	expect(await zIndex('AU.AdministrativeUnit&')).toBe(2);
});

test('another copy of the world keeps coverage checks and saves a wrapped view', async({ page }) => {
	await page.goto('/viewer.html#mapa=4/40.0000/-3.0000&fondos=PNOA.MaximaActualidad');
	const map = await page.locator('#map').boundingBox();
	const y = map.y + map.height / 2;
	// One world is 4096 px wide at zoom 4; drag slowly so inertia does not add movement.
	for (let drag = 0; drag < 8; drag++) {
		await page.mouse.move(map.x + map.width / 2 + 256, y);
		await page.mouse.down();
		await page.mouse.move(map.x + map.width / 2 - 256, y, { steps: 10 });
		await page.waitForTimeout(400);
		await page.mouse.up();
	}
	await expect.poll(() => hash(page)).toMatch(/^mapa=4\/[\d.]+\/-?\d{1,3}\.\d{4}&/);
	// Each drag moves about 45°; the view ends on another world copy, and the link keeps it wrapped.
	const longitude = Number(hash(page).split('/')[2].split('&')[0]);
	expect(Math.abs(longitude)).toBeLessThanOrEqual(180);
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('PNOA.MaximaActualidad');
	const item = page.locator('.catalog-item').filter({ has: page.getByRole('checkbox', { name: /PNOA\.MaximaActualidad$/ }) });
	await expect(item.locator('.map-layer-badge')).toHaveText('Visible');
	await page.goto('/viewer.html#mapa=4/40.0000/357.0000&fondos=PNOA.MaximaActualidad');
	await expect.poll(() => hash(page)).toBe('mapa=4/40.0000/-3.0000&fondos=PNOA.MaximaActualidad');
});

test('the link and both versions of the code reproduce the composition', async({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Limites');
	await addLayer(page, 'Fondos', 'IGNBase.Gris');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await page.getByRole('slider', { name: 'Opacidad de IGNBase.Gris' }).focus();
	await page.keyboard.press('ArrowLeft');
	await expect.poll(() => hash(page)).toContain('fondos=IGNBase.Gris@95,IGNBase.Todo');
	await page.getByRole('button', { name: 'Copiar enlace' }).click();
	await expect(page.locator('#copy-link')).toHaveText('Copiado');
	await expect(page.locator('#layer-feedback')).toHaveText('Enlace copiado. Quien lo abra verá tu mapa.');
	expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
	await expect(page.locator('#copy-link')).toHaveText('Copiar enlace', { timeout: 3000 });
	await expect(page.locator('#copy-link i')).toHaveClass('bi bi-link-45deg');
	await page.locator('#my-map-code summary').click();
	const plugin = page.locator('#code-plugin');
	await expect(plugin).toContainText('const map = L.map("map", { maxZoom: 22 }).setView(');
	await expect(plugin).toContainText('const fondo1 = L.tileLayer.providerESP("IGNBase.Gris", {"opacity":0.95}).addTo(map);');
	await expect(plugin).toContainText('const fondo2 = L.tileLayer.providerESP("IGNBase.Todo");');
	await expect(plugin).toContainText('const transparencia1 = L.tileLayer.providerESP("UnidadesAdm.Limites").addTo(map);');
	await expect(plugin).toContainText('L.control.layers({');
	await page.getByRole('button', { name: 'Ocultar UnidadesAdm.Limites' }).click();
	await expect(plugin).toContainText('const transparencia1 = L.tileLayer.providerESP("UnidadesAdm.Limites");');
	// chulapa2 adds the only copy button of each code block.
	await expect(page.locator('#my-map-code button')).toHaveCount(0);
	for (const code of ['#code-plugin', '#code-native']) {
		// The code must run as written in a page that already loads Leaflet and the plugin.
		const layers = await page.evaluate((source) => {
			const container = document.createElement('div');
			container.style.cssText = 'width:200px;height:200px';
			document.body.append(container);
			const run = new Function('L', 'container', source.replace('L.map("map"', 'L.map(container') + '\nreturn map;');
			const created = run(window.L, container);
			let count = 0;
			created.eachLayer(() => count++);
			created.remove();
			container.remove();
			return count;
		}, await page.locator(code).textContent());
		expect(layers).toBe(1);
	}
	await expect(page.locator('#code-native')).toContainText('"opacity": 0.95');
});

test('starting again discards the composition without asking', async({ page }) => {
	await page.goto('/viewer.html');
	page.on('dialog', () => {
		throw new Error('Starting again must not ask');
	});
	await page.locator('#catalog-toggle').click();
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Limites');
	await expect(page.locator('#my-map-count')).toHaveText('2');
	await Promise.all([page.waitForEvent('domcontentloaded'), page.getByRole('button', { name: 'Empezar de nuevo' }).click()]);
	await expect(page.locator('.layer-count-badge')).toHaveText('1');
	expect(hash(page)).toBe('');
});

test('the compact sheet leaves the map usable while composing', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/viewer.html');
	await page.getByRole('button', { name: 'Fondos',
		exact: true }).click();
	await expect(page.locator('#viewer-controls')).toHaveJSProperty('open', true);
	await page.locator('.leaflet-control-zoom-in').click();
	await expect.poll(() => hash(page)).toContain('mapa=6/');
	await expect(page.locator('#viewer-controls')).toHaveJSProperty('open', true);
	await expect(page.locator('#close-catalog')).toBeVisible();
});

test('the map opens fitted to Spain on phones and computers, with a clean URL', async({ page }) => {
	for (const [width, height, zoom] of [[1366, 800, 7], [390, 664, 6]]) {
		await page.setViewportSize({ width,
			height });
		await page.goto('/viewer.html');
		await expect(page.locator('.leaflet-tile-pane .leaflet-layer')).toHaveCount(1);
		expect(hash(page)).toBe('');
		// One step in reveals the opening view in the URL: one zoom level above the fitted one, centred on Spain.
		await page.getByRole('button', { name: 'Acercar' }).click();
		await expect.poll(() => hash(page)).toMatch(new RegExp('^mapa=' + zoom + '/(39|40)\\.\\d{4}/-2\\.\\d{4}&fondos=IGNBase\\.Todo$'));
	}
});

for (const embedded of [true, false]) {
	test('the mouse wheel ' + (embedded
		? 'scrolls the page around an embedded viewer'
		: 'zooms the viewer in its own page'), async({ page }) => {
		await page.goto('/viewer.html');
		if (embedded) await page.evaluate(() => {
			document.body.innerHTML = '<iframe src="/viewer.html" style="display:block;width:800px;height:600px"></iframe><div style="height:3000px"></div>';
			document.documentElement.style.overflow = document.body.style.overflow = 'visible';
			document.documentElement.style.height = document.body.style.height = 'auto';
		});
		const view = embedded
			? page.frameLocator('iframe')
			: page;
		const map = view.locator('#map');
		await expect(map).toHaveClass(/leaflet-container/);
		const zoom = () => map.evaluate((element) => element.ownerDocument.location.hash);
		const before = await zoom();
		await map.hover();
		await page.mouse.wheel(0, 300);
		if (embedded) {
			await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
			expect(await zoom()).toBe(before);
		} else await expect.poll(zoom).not.toBe(before);
	});
}

test('hash navigation replaces the composition and resets opacity without reloading', async({ page }) => {
	await page.goto('/viewer.html#mapa=8/41.6500/-0.8800&fondos=IGNBase.Gris@50&capas=UnidadesAdm.Limites');
	await page.locator('#catalog-toggle').click();
	await page.locator('#my-map-tab').click();
	await page.evaluate(() => {
		location.hash = 'fondos=IGNBase.Gris';
	});
	await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['IGNBase.Gris']);
	await expect(page.locator('#my-map-list input[type=range]')).toHaveValue('100');
	await expect(page.locator('#my-map-list')).toBeVisible();
	expect(hash(page)).not.toContain('mapa=8/41.6500');
	await page.evaluate(() => {
		location.hash = '';
	});
	await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['IGNBase.Todo']);
	expect(hash(page)).toBe('');
});
