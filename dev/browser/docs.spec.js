const { test, expect } = require('@playwright/test');
const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

test.beforeEach(async({ page }, testInfo) => {
	if (testInfo.project.name === 'minified') await page.route('**/providers.js', async(route) => route.fulfill({ response: await page.request.get('/providers.min.js') }));
	await page.route('https://**/*', (route) => route.fulfill({ contentType: 'image/png',
		body: tile }));
});

// Catalog checkboxes are named by their description followed by the layer identifier.
const catalogCheckbox = (page, name) => page.getByRole('checkbox', { name: new RegExp('(^|\\s)' + name.replaceAll('.', '\\.') + '$') });
const nativeInput = (page, name) => page.locator('.leaflet-control-layers label').filter({ hasText: new RegExp('^\\s*' + name.replace('.', '\\.') + '\\s*$') })
	.locator('input');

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

test('added layers join Leaflet\'s control, which keeps one background visible', async({ page }) => {
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/viewer.html');
	await expect(page.locator('.layer-count-badge')).toHaveText('1');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await page.locator('#catalog-toggle').click();
	await addLayer(page, 'Fondos', 'IGNBase.Gris');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await expect(page.locator('.layer-count-badge')).toHaveText('2');
	await expect(page.locator('.leaflet-control-layers-toggle')).toHaveAccessibleName('2 capas en tu mapa. Cambiar capas');
	await page.locator('.leaflet-control-layers-toggle').click();
	await expect(nativeInput(page, 'IGNBase.Gris')).toBeChecked();
	await expect(nativeInput(page, 'IGNBase.Todo')).not.toBeChecked();
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Limites');
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Unidades');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	await addLayer(page, 'Fondos', 'PNOA.MaximaActualidad');
	await expect(page.locator('#my-map-count')).toHaveText('5');
	await page.locator('.leaflet-control-layers-toggle').click();
	await nativeInput(page, 'IGNBase.Todo').check();
	await expect(nativeInput(page, 'PNOA.MaximaActualidad')).not.toBeChecked();
	await expect(nativeInput(page, 'UnidadesAdm.Limites')).toBeChecked();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	const zIndexes = await page.locator('.leaflet-tile-container').evaluateAll((containers) => containers.map((container) => Number(container.parentElement.style.zIndex)));
	expect(zIndexes.filter((value) => value === 0)).toHaveLength(1);
	expect(zIndexes.filter((value) => value > 0).sort()).toEqual([1, 2]);
	await nativeInput(page, 'UnidadesAdm.Limites').uncheck();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(page.locator('#my-map-list .my-map-id')).toHaveText(['UnidadesAdm.Unidades', 'UnidadesAdm.Limites', 'IGNBase.Todo', 'IGNBase.Gris', 'PNOA.MaximaActualidad']);
	await expect(page.getByRole('button', { name: 'Mostrar UnidadesAdm.Limites' })).toBeVisible();
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Limites');
	await catalogCheckbox(page, 'UnidadesAdm.Limites').uncheck();
	await expect(nativeInput(page, 'UnidadesAdm.Limites')).toHaveCount(0);
	await expect(page.locator('#my-map-count')).toHaveText('4');
	await expect(page.locator('textarea, #copy-code, #expand-code')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('removing the visible background shows another one and the last background stays', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await addLayer(page, 'Fondos', 'IGNBase.Gris');
	await page.locator('#layer-search').fill('IGNBase.Gris');
	await catalogCheckbox(page, 'IGNBase.Gris').uncheck();
	await expect(page.locator('#layer-feedback')).toHaveText('IGNBase.Gris quitada de tu mapa.');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await page.locator('#layer-search').fill('IGNBase.Todo');
	await catalogCheckbox(page, 'IGNBase.Todo').click();
	await expect(catalogCheckbox(page, 'IGNBase.Todo')).toBeChecked();
	await expect(page.locator('#layer-feedback')).toHaveText('Tu mapa necesita al menos un fondo.');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(page.getByRole('button', { name: 'Quitar IGNBase.Todo' })).toHaveCount(0);
});

test('opacity lives in Tu mapa, supports the keyboard and survives removing a layer', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	const slider = page.getByRole('slider', { name: 'Opacidad de IGNBase.Todo',
		exact: true });
	await expect(slider).toHaveValue('100');
	await slider.focus();
	await page.keyboard.press('ArrowLeft');
	await expect(slider).toHaveAttribute('aria-valuetext', '95%');
	await expect(page.locator('.leaflet-layer').first()).toHaveCSS('opacity', '0.95');
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Limites');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	const overlay = page.getByRole('slider', { name: 'Opacidad de UnidadesAdm.Limites',
		exact: true });
	await overlay.focus();
	await page.keyboard.press('Home');
	await expect(overlay).toHaveValue('0');
	await page.getByRole('button', { name: 'Quitar UnidadesAdm.Limites' }).click();
	await expect(overlay).toHaveCount(0);
	await addLayer(page, 'Transparencias', 'UnidadesAdm.Limites');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(overlay).toHaveValue('0');
	await expect(slider).toHaveValue('95');
});

test('Tu mapa shows, hides and removes layers and keeps keyboard focus', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(page.locator('#my-map-empty')).toBeVisible();
	await page.getByRole('button', { name: 'Añadir transparencias' }).click();
	await expect(page.getByRole('tab', { name: 'Transparencias' })).toHaveAttribute('aria-selected', 'true');
	await expect(page.locator('#layer-search')).toBeFocused();
	await page.locator('#layer-search').fill('UnidadesAdm');
	await catalogCheckbox(page, 'UnidadesAdm.Limites').check();
	await catalogCheckbox(page, 'UnidadesAdm.Unidades').check();
	await addLayer(page, 'Fondos', 'IGNBase.Gris');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await page.getByRole('button', { name: 'Ocultar UnidadesAdm.Limites' }).click();
	await expect(page.getByRole('button', { name: 'Mostrar UnidadesAdm.Limites' })).toBeFocused();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await page.locator('#layer-search').fill('UnidadesAdm.Limites');
	const hidden = page.locator('.catalog-item').filter({ has: catalogCheckbox(page, 'UnidadesAdm.Limites') });
	await expect(catalogCheckbox(page, 'UnidadesAdm.Limites')).toBeChecked();
	await expect(hidden.locator('.map-layer-badge')).toHaveText('Oculta');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await page.getByRole('button', { name: 'Mostrar UnidadesAdm.Limites' }).click();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	await page.getByRole('button', { name: 'Mostrar IGNBase.Todo' }).click();
	await expect(page.getByRole('slider', { name: 'Opacidad de IGNBase.Todo' })).toBeFocused();
	await page.locator('.leaflet-control-layers-toggle').click();
	await expect(nativeInput(page, 'IGNBase.Todo')).toBeChecked();
	await page.getByRole('button', { name: 'Quitar UnidadesAdm.Limites' }).click();
	await expect(page.getByRole('button', { name: 'Quitar IGNBase.Todo' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('slider', { name: 'Opacidad de IGNBase.Gris' })).toBeFocused();
	await expect(page.getByRole('button', { name: 'Quitar IGNBase.Gris' })).toHaveCount(0);
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
});

test('native stack button opens on click and closes explicitly, with Escape or outside click', async({ page }) => {
	await page.goto('/viewer.html');
	const toggle = page.locator('.leaflet-control-layers-toggle');
	const title = page.getByRole('heading', { name: 'Tu mapa' });
	await expect(title).toBeHidden();
	await expect(toggle.locator('.layer-count-badge')).toHaveText('1');
	await expect(toggle).toHaveAccessibleName('1 capa en tu mapa. Cambiar capas');
	await expect(toggle).toHaveCSS('background-image', /layers(?:-2x)?\.png/);
	await toggle.hover();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(title).toBeVisible();
	await page.getByRole('button', { name: 'Cerrar capas',
		exact: true }).click();
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await page.keyboard.press('Space');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('.layers-close')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await page.keyboard.press('Enter');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('.layers-close')).toBeFocused();
	await page.locator('.viewer-toolbar h1').click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('the catalog opens beside the map on desktop and overlays it on compact screens', async({ page }) => {
	for (const viewport of [
		{ width: 320,
			height: 480 }, { width: 320,
			height: 568 }, { width: 390,
			height: 844 }, { width: 767,
			height: 900 }, { width: 768,
			height: 900 }, { width: 844,
			height: 390 }, { width: 1440,
			height: 900 }
	]) {
		await page.setViewportSize(viewport);
		await page.goto('/viewer.html');
		const desktop = viewport.width >= 768 && viewport.height > 500;
		const catalog = page.locator('#viewer-controls');
		// Compact screens open the catalog from the bottom bar.
		const toggle = desktop
			? page.locator('#catalog-toggle')
			: page.locator('.viewer-tabbar [data-catalog-tab="backgrounds"]');
		const bar = page.locator('.viewer-tabbar');
		await expect(bar).toBeVisible({ visible: !desktop });
		await expect(page.locator('.viewer-toolbar button').first()).toBeVisible({ visible: desktop });
		const close = page.locator('#close-catalog');
		const map = page.locator('#map');
		await expect(catalog).toHaveJSProperty('open', false);
		const folded = await map.boundingBox();
		await toggle.press('Enter');
		await expect(toggle).toHaveAttribute('aria-expanded', 'true');
		await expect(close).toBeFocused();
		const open = await map.boundingBox();
		const panel = await catalog.boundingBox();
		expect(open.height).toBeCloseTo(folded.height);
		if (desktop) {
			expect(open.width).toBeLessThan(folded.width);
			expect(panel.x).toBeCloseTo(open.x + open.width);
		} else {
			// The sheet sits on the bar, which stays visible below it, and the map keeps its size.
			const barBounds = await bar.boundingBox();
			expect(barBounds.y + barBounds.height).toBeCloseTo(viewport.height);
			expect(folded.y + folded.height).toBeCloseTo(barBounds.y);
			expect(open.width).toBeCloseTo(folded.width);
			expect(panel.width).toBeCloseTo(viewport.width);
			expect(panel.y + panel.height).toBeCloseTo(barBounds.y);
			const expectedHeight = viewport.width > viewport.height
				? viewport.height - barBounds.height
				: viewport.height / 2;
			expect(panel.height).toBeCloseTo(expectedHeight);
			for (const button of await bar.getByRole('button').all()) {
				expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
			}
		}
		const closeBounds = await close.boundingBox();
		expect(closeBounds.height).toBeGreaterThanOrEqual(44);
		expect(closeBounds.width).toBeGreaterThanOrEqual(44);
		const list = page.locator('#backgrounds-panel');
		expect((await list.boundingBox()).height).toBeGreaterThanOrEqual(44);
		const scroll = await list.evaluate((list) => {
			list.scrollTop = list.scrollHeight;
			return list.scrollTop;
		});
		expect(scroll).toBeGreaterThan(0);
		expect(await close.boundingBox()).toEqual(closeBounds);
		await page.keyboard.press('Escape');
		await expect(catalog).toHaveJSProperty('open', false);
		await expect(toggle).toBeFocused();
		expect(await map.boundingBox()).toEqual(folded);
	}
});

test('the mobile catalog expands for the keyboard and keeps its height until the viewport recovers', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/viewer.html');
	await page.getByRole('button', { name: 'Fondos',
		exact: true }).click();
	const catalog = page.locator('#viewer-controls');
	const close = page.locator('#close-catalog');
	const search = page.locator('#layer-search');
	const resizeVisualViewport = (height, scale = 1) => page.evaluate(([height, scale]) => {
		const viewport = window.visualViewport;
		Object.defineProperties(viewport, {
			height: { configurable: true,
				value: height },
			scale: { configurable: true,
				value: scale }
		});
		viewport.dispatchEvent(new Event('resize'));
	}, [height, scale]);

	await expect(close).toBeFocused();
	await resizeVisualViewport(470);
	await expect(catalog).toHaveCSS('height', '422px');
	await resizeVisualViewport(844);
	await search.focus();
	await resizeVisualViewport(422, 2);
	await expect(catalog).not.toHaveClass(/keyboard-open/);

	await resizeVisualViewport(470);
	await expect(catalog).toHaveCSS('height', '470px');
	await close.focus();
	await expect(close).toBeFocused();
	await resizeVisualViewport(735);
	await expect(catalog).toHaveCSS('height', '735px');
	await resizeVisualViewport(844);
	await expect(catalog).toHaveCSS('height', '422px');
});

test('feedback is temporary and catalog badges follow Leaflet visibility', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('IGNBase');
	const todo = page.locator('.catalog-item').filter({ has: catalogCheckbox(page, 'IGNBase.Todo') });
	await expect(todo.locator('.map-layer-badge')).toHaveText('Visible');
	await catalogCheckbox(page, 'IGNBase.Gris').check();
	await expect(page.locator('#layer-feedback')).toHaveText('IGNBase.Gris añadida a tu mapa.');
	await expect(page.locator('#layers-hint')).toBeVisible();
	await expect(todo).toHaveClass(/is-added/);
	await expect(todo.locator('.map-layer-badge')).toHaveText('Oculta');
	await expect(page.locator('#layer-feedback')).toBeEmpty({ timeout: 3500 });
	await page.locator('.leaflet-control-layers-toggle').click();
	await expect(page.locator('#layers-hint')).not.toBeVisible();
	await nativeInput(page, 'IGNBase.Todo').check();
	await expect(todo.locator('.map-layer-badge')).toHaveText('Visible');
	await catalogCheckbox(page, 'IGNBase.Gris').uncheck();
	await expect(page.locator('#layer-feedback')).toHaveText('IGNBase.Gris quitada de tu mapa.');
	await catalogCheckbox(page, 'IGNBase.Gris').check();
	await expect(page.locator('#layers-hint')).not.toBeVisible();
});

test('the mobile bar opens each tab, keeps the selection and returns focus to its button', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/viewer.html');
	await expect(page.locator('#layer-search')).not.toBeVisible();
	const bar = page.getByRole('navigation', { name: 'Herramientas del visor' });
	const backgrounds = bar.getByRole('button', { name: 'Fondos',
		exact: true });
	const overlays = bar.getByRole('button', { name: 'Transparencias',
		exact: true });
	const myMap = bar.getByRole('button', { name: /^Tu mapa/ });
	await expect(myMap).toHaveText(/Tu mapa\s*1/);
	await backgrounds.click();
	await expect(backgrounds).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('#backgrounds-tab')).toHaveAttribute('aria-selected', 'true');
	await page.locator('#layer-search').fill('IGNBase.Gris');
	await catalogCheckbox(page, 'IGNBase.Gris').check();
	await expect(myMap).toHaveText(/Tu mapa\s*2/);
	// Another bar button switches the tab without closing the sheet.
	await overlays.click();
	await expect(page.locator('#overlays-tab')).toHaveAttribute('aria-selected', 'true');
	await expect(overlays).toHaveAttribute('aria-expanded', 'true');
	await expect(backgrounds).toHaveAttribute('aria-expanded', 'false');
	await myMap.click();
	await expect(myMap).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('#catalog-title')).toHaveText('Tu mapa');
	await expect(page.locator('.catalog-tabs')).toBeHidden();
	await page.getByRole('button', { name: 'Volver al mapa',
		exact: true }).click();
	await expect(page.locator('#layer-search')).not.toBeVisible();
	await expect(myMap).toBeFocused();
	await expect(myMap).toHaveAttribute('aria-expanded', 'false');
	await expect(page.locator('.layer-count-badge')).toHaveText('2');
	// The same button opens and closes the sheet.
	await backgrounds.click();
	await expect(catalogCheckbox(page, 'IGNBase.Gris')).toBeChecked();
	await backgrounds.click();
	await expect(page.locator('#viewer-controls')).toHaveJSProperty('open', false);
	await expect(backgrounds).toBeFocused();
});

test('the mobile bar opens the address search across the map and Tu mapa starts again', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.route('https://**/*', (route) => route.abort());
	await page.goto('/viewer.html#fondos=IGNBase.Gris');
	await expect(page.locator('#address-toggle')).toBeHidden();
	const address = page.getByRole('navigation', { name: 'Herramientas del visor' }).getByRole('button', { name: 'Buscar',
		exact: true });
	await page.getByRole('button', { name: 'Fondos',
		exact: true }).click();
	await address.click();
	await expect(page.locator('#viewer-controls')).toHaveJSProperty('open', false);
	await expect(page.locator('#address-query')).toBeFocused();
	await expect(address).toHaveAttribute('aria-expanded', 'true');
	const panel = await page.locator('#address-panel').boundingBox();
	const map = await page.locator('#map').boundingBox();
	expect(panel.x).toBeCloseTo(map.x + 10, 0);
	expect(panel.width).toBeCloseTo(map.width - 20, 0);
	expect(panel.y + panel.height).toBeLessThan(map.y + map.height);
	await address.click();
	await expect(page.locator('#address-panel')).toBeHidden();
	await expect(address).toHaveAttribute('aria-expanded', 'false');
	// On a short landscape screen the panel and its results stay within the map.
	await page.setViewportSize({ width: 844,
		height: 390 });
	await address.click();
	const short = await page.locator('#address-panel').evaluate((panel) => {
		const map = document.getElementById('map').getBoundingClientRect();
		return { top: panel.getBoundingClientRect().top,
			maxHeight: parseFloat(getComputedStyle(panel).maxHeight),
			mapBottom: map.bottom };
	});
	expect(short.top + short.maxHeight).toBeLessThanOrEqual(short.mapBottom);
	await address.click();
	await page.setViewportSize({ width: 390,
		height: 844 });
	await address.click();
	await page.keyboard.press('Escape');
	await expect(page.locator('#address-panel')).toBeHidden();
	await expect(address).toBeFocused();
	await page.locator('.viewer-tabbar').getByRole('button', { name: /^Tu mapa/ })
		.click();
	const restart = page.locator('#my-map-panel').getByRole('button', { name: 'Empezar de nuevo' });
	expect((await restart.boundingBox()).height).toBeGreaterThanOrEqual(44);
	await Promise.all([page.waitForEvent('domcontentloaded'), restart.click()]);
	await expect.poll(() => new URL(page.url()).hash).toBe('');
});

test('the service filter comes from the URL and keyboard tabs cycle through the composition', async({ page }) => {
	await page.goto('/viewer.html?servicio=WMS');
	await page.locator('#catalog-toggle').click();
	await expect(page.locator('#service-filter')).toHaveValue('WMS');
	await expect(catalogCheckbox(page, 'IGNBase.Todo')).not.toBeVisible();
	await page.getByRole('tab', { name: 'Fondos' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tab', { name: 'Transparencias' })).toBeFocused();
	await expect(page.locator('#overlays-panel')).toBeVisible();
	await page.locator('#layer-search').fill('límites');
	await catalogCheckbox(page, 'UnidadesAdm.Limites').check();
	await page.locator('#service-filter').selectOption('WMTS');
	await expect(page.locator('#my-map-count')).toHaveText('2');
	await page.getByRole('tab', { name: 'Transparencias' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tab', { name: /Tu mapa/ })).toBeFocused();
	await expect(page.locator('#layer-search')).toBeHidden();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tab', { name: 'Fondos' })).toBeFocused();
	await page.keyboard.press('End');
	await expect(page.getByRole('tab', { name: /Tu mapa/ })).toBeFocused();
	await page.goto('/viewer.html?servicio=WMTS');
	await page.locator('#catalog-toggle').click();
	await expect(page.locator('#service-filter')).toHaveValue('WMTS');
	await expect(catalogCheckbox(page, 'IGNBase.Todo')).toBeVisible();
	await page.goto('/viewer.html?servicio=otro');
	await expect(page.locator('#service-filter')).toHaveValue('');
});

test('the catalog groups layers by provider with readable names and searches them without accents', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	const base = page.locator('#backgrounds-panel .catalog-group').filter({ hasText: 'Mapa base de España' });
	await expect(base).toHaveAttribute('open', '');
	await expect(base.locator('summary')).toContainText('IGN · 5 capas');
	await expect(catalogCheckbox(page, 'IGNBase.Todo')).toBeChecked();
	const pnoa = page.locator('#backgrounds-panel .catalog-group').filter({ hasText: 'Ortofotos PNOA de máxima actualidad' });
	await expect(pnoa).not.toHaveAttribute('open', '');
	await expect(catalogCheckbox(page, 'PNOA.MaximaActualidad')).toBeHidden();
	await pnoa.locator('summary').click();
	await expect(catalogCheckbox(page, 'PNOA.MaximaActualidad')).toBeVisible();
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await page.locator('#layer-search').fill('catastro parcela');
	const catastro = page.locator('#overlays-panel .catalog-group').filter({ hasText: 'Catastro' });
	await expect(catastro).toHaveAttribute('open', '');
	await expect(catalogCheckbox(page, 'Catastro.Parcela')).toBeVisible();
	await expect(catastro.getByRole('link', { name: 'Detalles en la referencia de Catastro (se abre en otra pestaña)' })).toHaveAttribute('href', /\/capas\/#catastro$/);
	await page.locator('#layer-search').fill('miteco hidrografia');
	await expect(page.locator('#overlays-panel .catalog-group:not([hidden]) .catalog-group-title')).toHaveText(['Hidrografía']);
	await page.locator('#layer-search').fill('Caminos Catalanes');
	await expect(page.locator('#layer-count')).toHaveText('No hay capas con estos filtros.');
	await page.locator('#layer-search').fill('');
	await expect(catastro).not.toHaveAttribute('open', '');
	await page.getByRole('tab', { name: 'Fondos' }).click();
	await expect(base).toHaveAttribute('open', '');
});

test('a layer outside its zoom range says when it becomes visible and zooms to it', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await addLayer(page, 'Transparencias', 'Catastro.Parcela');
	await expect(page.locator('#layer-feedback')).toHaveText('Catastro.Parcela añadida a tu mapa. Visible desde el zoom 15.');
	const item = page.locator('.catalog-item').filter({ has: catalogCheckbox(page, 'Catastro.Parcela') });
	await expect(item.locator('.map-layer-badge')).toHaveText('Desde zoom 15');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	const notice = page.locator('.my-map-item').filter({ hasText: 'Catastro.Parcela' })
		.locator('.layer-notice');
	await expect(notice).toContainText('Visible desde el zoom 15.');
	await page.getByRole('button', { name: 'Acercar para ver Catastro.Parcela' }).click();
	await expect(notice).toBeHidden();
	await expect(page.getByRole('button', { name: 'Ocultar Catastro.Parcela' })).toBeFocused();
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await expect(item.locator('.map-layer-badge')).toHaveText('Visible');
	await page.locator('.leaflet-control-zoom-out').click();
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(notice).toContainText('Visible desde el zoom 15.');
});

test('compact Tu mapa controls keep 44 px touch targets', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/viewer.html');
	await page.getByRole('button', { name: 'Transparencias',
		exact: true }).click();
	await addLayer(page, 'Transparencias', 'Catastro.Parcela');
	await openTab(page, /Tu mapa/);
	for (const name of ['Acercar para ver Catastro.Parcela', 'Ocultar Catastro.Parcela', 'Quitar Catastro.Parcela']) {
		expect((await page.getByRole('button', { name }).boundingBox()).height).toBeGreaterThanOrEqual(44);
	}
	await page.getByRole('button', { name: 'Quitar Catastro.Parcela' }).click();
	expect((await page.getByRole('button', { name: 'Añadir transparencias' }).boundingBox()).height).toBeGreaterThanOrEqual(44);
});

test('geolocation runs only on demand and handles success and permission denial', async({ page, context }) => {
	await context.grantPermissions(['geolocation']);
	await context.setGeolocation({ latitude: 40.42,
		longitude: -3.7 });
	await page.addInitScript(() => {
		window.locationCalls = 0;
		const locate = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);
		navigator.geolocation.getCurrentPosition = (...args) => {
			window.locationCalls++; return locate(...args);
		};
	});
	await page.goto('/viewer.html');
	expect(await page.evaluate(() => window.locationCalls)).toBe(0);
	await page.locator('#locate').click();
	const status = page.locator('#map-status');
	await expect(status).toHaveText('Ubicación encontrada.');
	expect(await page.evaluate(() => window.locationCalls)).toBe(1);

	await page.setViewportSize({ width: 320,
		height: 568 });
	const attribution = page.locator('.leaflet-control-attribution');
	await attribution.evaluate((node) => {
		node.append(' | Instituto Geográfico Nacional · Centro Nacional de Información Geográfica · Cartografía de referencia');
	});
	await expect.poll(async() => {
		const credits = await attribution.boundingBox();
		const message = await status.boundingBox();
		return credits.y - (message.y + message.height);
	}).toBeGreaterThanOrEqual(5);

	await page.evaluate(() => {
		navigator.geolocation.getCurrentPosition = (success, failure) => failure({ code: 1 });
	});
	await page.locator('#locate').click();
	await expect(page.locator('#map-status')).toContainText('permiso');
	await expect(page.locator('#locate')).toBeEnabled();
});

test('phones fold the map credits into one line and computers show them whole', async({ page }) => {
	await page.route('https://**/*', (route) => route.abort());
	for (const path of ['/viewer.html', '/preview.html']) {
		await page.setViewportSize({ width: 320,
			height: 844 });
		await page.goto(path);
		const credits = page.locator('.leaflet-control-attribution').first();
		await credits.evaluate((node) => node.append(' · Centro Nacional de Información Geográfica · Cartografía de referencia'));
		const folded = (await credits.boundingBox()).height;
		await page.getByRole('button', { name: 'Mostrar créditos del mapa' }).click();
		expect((await credits.boundingBox()).height).toBeGreaterThan(folded);
		await page.getByRole('button', { name: 'Ocultar créditos del mapa' }).click();
		expect((await credits.boundingBox()).height).toBeCloseTo(folded, 0);
		await credits.locator('a').last()
			.focus();
		await expect(page.locator('.map-credits-toggle')).toHaveAttribute('aria-expanded', 'true');
		expect((await credits.boundingBox()).height).toBeGreaterThan(folded);
		await page.setViewportSize({ width: 1280,
			height: 844 });
		await expect(page.locator('.map-credits-toggle')).toBeHidden();
	}
});

test('keyboard focus frames layer labels without covering the selection', async({ page }) => {
	for (const width of [1280, 393]) {
		await page.setViewportSize({ width,
			height: 820 });
		for (const viewer of [true, false]) {
			await page.goto(viewer
				? '/viewer.html'
				: '/preview.html');
			if (viewer) {
				if (width === 1280) await page.locator('#catalog-toggle').click();
				else await page.locator('[data-catalog-tab="backgrounds"]').click();
			} else if (width === 393) await page.locator('[data-preview-panel="base"]').click();
			await page.keyboard.press('Tab');
			const label = page.locator(viewer
				? '.catalog-layer:visible'
				: '.preview-label:visible').first();
			const input = label.locator('input');
			await input.focus();
			await expect(input).toBeFocused();
			await expect(input).toHaveCSS('outline-style', 'none');
			await expect(label).toHaveCSS('outline-style', 'solid');
			await expect(label).toHaveCSS('outline-offset', '-3px');
		}
	}
});

test('keyboard focus stays inside native layer labels in landscape', async({ page }) => {
	await page.setViewportSize({ width: 667,
		height: 320 });
	await page.goto('/viewer.html');
	await page.locator('.leaflet-control-layers-toggle').press('Space');
	await expect(page.locator('.layers-close')).toBeFocused();
	await page.keyboard.press('Tab');
	const label = page.locator('.leaflet-control-layers label').first();
	await expect(label.locator('input')).toBeFocused();
	await expect(label).toHaveCSS('outline-offset', '-3px');
	await expect(label).toHaveCSS('outline-style', 'solid');
	await expect(label.locator('input')).toHaveCSS('outline-style', 'none');
});
