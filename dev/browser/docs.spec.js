const { test, expect } = require('@playwright/test');
const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

test.beforeEach(async({ page }, testInfo) => {
	if (testInfo.project.name === 'minified') await page.route('**/providers.js', async(route) => route.fulfill({ response: await page.request.get('/providers.min.js') }));
	await page.route('https://**/*', (route) => route.fulfill({ contentType: 'image/png',
		body: tile }));
});

const catalogRadio = (page, name) => page.getByRole('radio', { name,
	exact: true });
const catalogCheckbox = (page, name) => page.getByRole('checkbox', { name,
	exact: true });

async function addOverlay(page, name) {
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await page.locator('#layer-search').fill(name);
	await catalogCheckbox(page, name).check();
}

test('one background at a time, transparencies on top and no native layer control', async({ page }) => {
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/viewer.html');
	await expect(page.locator('.leaflet-control-layers')).toHaveCount(0);
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await page.locator('#catalog-toggle').click();
	await expect(page.locator('#my-map-count')).toHaveText('1');
	await page.locator('#layer-search').fill('IGNBase');
	await expect(catalogRadio(page, 'IGNBase.Todo')).toBeChecked();
	await catalogRadio(page, 'IGNBase.Gris').check();
	await expect(catalogRadio(page, 'IGNBase.Todo')).not.toBeChecked();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await expect(page.locator('#my-map-count')).toHaveText('1');
	await addOverlay(page, 'UnidadesAdm.Limites');
	await addOverlay(page, 'UnidadesAdm.Unidades');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	await expect(page.locator('#my-map-count')).toHaveText('3');
	const zIndexes = await page.locator('.leaflet-tile-container').evaluateAll((containers) => containers.map((container) => Number(container.parentElement.style.zIndex)));
	expect(zIndexes.filter((value) => value === 0)).toHaveLength(1);
	expect(zIndexes.filter((value) => value === 1)).toHaveLength(2);
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(page.locator('.catalog-filters')).toBeHidden();
	await expect(page.locator('#my-map-list .my-map-name')).toHaveText(['UnidadesAdm.Unidades', 'UnidadesAdm.Limites', 'IGNBase.Gris']);
	await expect(page.locator('#my-map-empty')).toBeHidden();
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await page.locator('#layer-search').fill('UnidadesAdm.Limites');
	await catalogCheckbox(page, 'UnidadesAdm.Limites').uncheck();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await expect(page.locator('#my-map-count')).toHaveText('2');
	await expect(page.locator('textarea, #copy-code, #expand-code')).toHaveCount(0);
	expect(errors).toEqual([]);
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
	await addOverlay(page, 'UnidadesAdm.Limites');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	const overlay = page.getByRole('slider', { name: 'Opacidad de UnidadesAdm.Limites',
		exact: true });
	await overlay.focus();
	await page.keyboard.press('Home');
	await expect(overlay).toHaveValue('0');
	await page.getByRole('button', { name: 'Quitar UnidadesAdm.Limites' }).click();
	await expect(overlay).toHaveCount(0);
	await addOverlay(page, 'UnidadesAdm.Limites');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await expect(overlay).toHaveValue('0');
	await expect(slider).toHaveValue('95');
});

test('Tu mapa hides, shows and removes transparencies and keeps keyboard focus', async({ page }) => {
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
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await page.getByRole('button', { name: 'Ocultar UnidadesAdm.Limites' }).click();
	await expect(page.getByRole('button', { name: 'Mostrar UnidadesAdm.Limites' })).toBeFocused();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	const hidden = page.locator('.catalog-item').filter({ has: catalogCheckbox(page, 'UnidadesAdm.Limites') });
	await expect(catalogCheckbox(page, 'UnidadesAdm.Limites')).toBeChecked();
	await expect(hidden.locator('.map-layer-badge')).toHaveText('Oculta');
	await page.getByRole('tab', { name: /Tu mapa/ }).click();
	await page.getByRole('button', { name: 'Mostrar UnidadesAdm.Limites' }).click();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	await page.getByRole('button', { name: 'Quitar UnidadesAdm.Limites' }).click();
	await expect(page.getByRole('button', { name: 'Quitar UnidadesAdm.Unidades' })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Cambiar el fondo' })).toBeFocused();
	await expect(page.locator('#my-map-empty')).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('tab', { name: 'Fondos' })).toHaveAttribute('aria-selected', 'true');
	await expect(catalogRadio(page, 'IGNBase.Todo')).toBeFocused();
});

test('the catalog opens beside the map on desktop and overlays it on compact screens', async({ page }) => {
	for (const viewport of [
		{ width: 320,
			height: 480 }, { width: 320,
			height: 568 }, { width: 390,
			height: 844 }, { width: 844,
			height: 390 }, { width: 1440,
			height: 900 }
	]) {
		await page.setViewportSize(viewport);
		await page.goto('/viewer.html');
		const catalog = page.locator('#viewer-controls');
		const toggle = page.locator('#catalog-toggle');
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
		if (viewport.width === 1440) {
			expect(open.width).toBeLessThan(folded.width);
			expect(panel.x).toBeCloseTo(open.x + open.width);
		} else {
			expect(open.width).toBeCloseTo(folded.width);
			expect(panel.width).toBeCloseTo(viewport.width);
			expect(panel.y + panel.height).toBeCloseTo(viewport.height);
			const expectedHeight = viewport.width > viewport.height
				? viewport.height
				: viewport.height / 2;
			expect(panel.height).toBeCloseTo(expectedHeight);
		}
		const closeBounds = await close.boundingBox();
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
	await page.locator('#catalog-toggle').click();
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

test('feedback is temporary and catalog badges describe the composition', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('IGNBase');
	const todo = page.locator('.catalog-item').filter({ has: catalogRadio(page, 'IGNBase.Todo') });
	await expect(todo.locator('.map-layer-badge')).toHaveText('Fondo actual');
	await catalogRadio(page, 'IGNBase.Gris').check();
	await expect(page.locator('#layer-feedback')).toHaveText('Fondo cambiado a IGNBase.Gris.');
	await expect(todo).not.toHaveClass(/is-added/);
	await expect(todo.locator('.map-layer-badge')).toBeHidden();
	await expect(page.locator('#layer-feedback')).toBeEmpty({ timeout: 3500 });
	await addOverlay(page, 'UnidadesAdm.Limites');
	const row = page.locator('.catalog-item').filter({ has: catalogCheckbox(page, 'UnidadesAdm.Limites') });
	await expect(page.locator('#layer-feedback')).toHaveText('UnidadesAdm.Limites añadida a tu mapa.');
	await expect(row).toHaveClass(/is-added/);
	await expect(row.locator('.map-layer-badge')).toHaveText('En tu mapa');
	await catalogCheckbox(page, 'UnidadesAdm.Limites').uncheck();
	await expect(page.locator('#layer-feedback')).toHaveText('UnidadesAdm.Limites quitada de tu mapa.');
	await expect(row).not.toHaveClass(/is-added/);
});

test('mobile catalog keeps its selection and returns focus to Capas', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/viewer.html');
	await expect(page.locator('#layer-search')).not.toBeVisible();
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('IGNBase.Gris');
	await catalogRadio(page, 'IGNBase.Gris').check();
	await page.getByRole('button', { name: 'Volver al mapa',
		exact: true }).click();
	await expect(page.locator('#layer-search')).not.toBeVisible();
	await expect(page.locator('#catalog-toggle')).toBeFocused();
	await page.locator('#catalog-toggle').click();
	await expect(catalogRadio(page, 'IGNBase.Gris')).toBeChecked();
});

test('the service filter comes from the URL and keyboard tabs cycle through the composition', async({ page }) => {
	await page.goto('/viewer.html?servicio=WMS');
	await page.locator('#catalog-toggle').click();
	await expect(page.locator('#service-filter')).toHaveValue('WMS');
	await expect(catalogRadio(page, 'IGNBase.Todo')).not.toBeVisible();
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
	await expect(catalogRadio(page, 'IGNBase.Todo')).toBeVisible();
	await page.goto('/viewer.html?servicio=otro');
	await expect(page.locator('#service-filter')).toHaveValue('');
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
