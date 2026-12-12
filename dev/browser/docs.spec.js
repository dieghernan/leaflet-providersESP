const { test, expect } = require('@playwright/test');
const tile = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');

test('opacity supports keyboard input and preserves its value when a layer is added again', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('IGNBase.Todo');
	const slider = page.getByRole('slider', { name: 'Opacidad de IGNBase.Todo',
		exact: true });
	await expect(slider).toHaveValue('100');
	await slider.focus();
	await page.keyboard.press('ArrowLeft');
	await expect(slider).toHaveAttribute('aria-valuetext', '95%');
	await expect(page.locator('.leaflet-layer').first()).toHaveCSS('opacity', '0.95');
	const include = page.getByRole('checkbox', { name: 'Incluir IGNBase.Todo',
		exact: true });
	await include.uncheck();
	await expect(slider).not.toBeVisible();
	await include.check();
	await expect(slider).toHaveValue('95');
	await expect(page.locator('.leaflet-layer').first()).toHaveCSS('opacity', '0.95');
});

test.beforeEach(async({ page }, testInfo) => {
	if (testInfo.project.name === 'minified') await page.route('**/providers.js', async(route) => route.fulfill({ response: await page.request.get('/providers.min.js') }));
	await page.route('https://**/*', (route) => route.fulfill({ contentType: 'image/png',
		body: tile }));
});

test('catalog adds and activates layers, replaces backgrounds and accumulates transparencies', async({ page }) => {
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/viewer.html');
	await expect(page.locator('#registered-count')).toContainText('1 en el selector');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('IGNBase.Gris');
	await page.getByRole('checkbox', { name: 'Incluir IGNBase.Gris',
		exact: true }).check();
	await expect(page.locator('#registered-count')).toContainText('2 en el selector');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await page.locator('.leaflet-control-layers-toggle').click();
	const gray = page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*IGNBase.Gris\s*$/ })
		.locator('input');
	await expect(gray).toBeChecked();
	await expect(page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*IGNBase.Todo\s*$/ })
		.locator('input')).not.toBeChecked();
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await page.locator('#layer-search').fill('UnidadesAdm.Limites');
	const include = page.getByRole('checkbox', { name: 'Incluir UnidadesAdm.Limites',
		exact: true });
	await include.check();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await page.locator('.leaflet-control-layers-toggle').click();
	const overlay = page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*UnidadesAdm.Limites\s*$/ })
		.locator('input');
	await expect(overlay).toBeChecked();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await page.locator('#layer-search').fill('UnidadesAdm.Unidades');
	await page.getByRole('checkbox', { name: 'Incluir UnidadesAdm.Unidades',
		exact: true }).check();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	await page.getByRole('tab', { name: 'Fondos' }).click();
	await page.locator('#layer-search').fill('PNOA.MaximaActualidad');
	await page.getByRole('checkbox', { name: 'Incluir PNOA.MaximaActualidad',
		exact: true }).check();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	await page.locator('.leaflet-control-layers-toggle').click();
	await expect(page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*PNOA.MaximaActualidad\s*$/ })
		.locator('input')).toBeChecked();
	await page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*IGNBase.Todo\s*$/ })
		.locator('input')
		.check();
	await expect(gray).not.toBeChecked();
	await expect(overlay).toBeChecked();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(3);
	const zIndexes = await page.locator('.leaflet-tile-container').evaluateAll((containers) => containers.map((container) => Number(container.parentElement.style.zIndex)));
	expect(zIndexes.filter((value) => value === 0)).toHaveLength(1);
	expect(zIndexes.filter((value) => value === 1)).toHaveLength(2);
	await overlay.uncheck();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await page.locator('#layer-search').fill('UnidadesAdm.Limites');
	await include.uncheck();
	await expect(page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*UnidadesAdm.Limites\s*$/ })).toHaveCount(0);
	await expect(page.locator('#registered-count')).toContainText('4 en el selector');
	await expect(page.locator('textarea, #copy-code, #expand-code')).toHaveCount(0);
	expect(errors).toEqual([]);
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

test('the catalog switches between layers already in the native selector', async({ page }) => {
	await page.goto('/viewer.html');
	await page.locator('#catalog-toggle').click();
	await expect(page.locator('#backgrounds-panel .catalog-layer').first()).toHaveText(/IGNBase.Todo/);
	await page.locator('#layer-search').fill('IGNBase.Gris');
	await page.getByRole('checkbox', { name: 'Incluir IGNBase.Gris' }).check();
	await page.locator('#layer-search').fill('IGNBase.Todo');
	await page.getByRole('button', { name: 'Mostrar IGNBase.Todo' }).click();
	await expect(page.getByRole('checkbox', { name: 'Incluir IGNBase.Todo',
		exact: true })).toBeFocused();
	await page.getByRole('tab', { name: 'Transparencias' }).click();
	await page.locator('#layer-search').fill('UnidadesAdm.Limites');
	const overlay = page.getByRole('checkbox', { name: 'Incluir UnidadesAdm.Limites',
		exact: true });
	await overlay.check();
	await page.getByRole('button', { name: 'Ocultar UnidadesAdm.Limites' }).click();
	await expect(overlay).toBeChecked();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
	await page.getByRole('button', { name: 'Mostrar UnidadesAdm.Limites' }).click();
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(2);
	await page.getByRole('button', { name: 'Volver al mapa' }).click();
	await page.locator('.leaflet-control-layers-toggle').click();
	await expect(page.locator('.leaflet-control-layers input:checked')).toHaveCount(2);
});

test('native stack button opens on click and closes explicitly, with Escape or outside click', async({ page }) => {
	await page.goto('/viewer.html');
	const toggle = page.locator('.leaflet-control-layers-toggle');
	const title = page.getByRole('heading', { name: 'Capas del mapa' });
	await expect(title).toBeHidden();
	await expect(toggle.locator('.layer-count-badge')).toHaveText('1');
	await expect(toggle).toHaveCSS('background-image', /layers(?:-2x)?\.png/);
	await toggle.hover();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await toggle.click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await expect(title).toBeVisible();
	await expect(page.getByRole('region', { name: 'Capas del mapa' })).toBeVisible();
	await page.getByRole('button', { name: 'Cerrar capas',
		exact: true }).click();
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await page.keyboard.press('Space');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.keyboard.press('Escape');
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await page.keyboard.press('Enter');
	await expect(toggle).toHaveAttribute('aria-expanded', 'true');
	await page.locator('.viewer-toolbar h1').click();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('registration feedback is temporary and visible state follows Leaflet independently', async({ page }) => {
	await page.goto('/viewer.html');
	const count = page.locator('#registered-count');
	await expect(count).toHaveAttribute('aria-live', 'polite');
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('IGNBase.Gris');
	const include = page.getByRole('checkbox', { name: 'Incluir IGNBase.Gris',
		exact: true });
	const row = page.locator('.catalog-item').filter({ has: include });
	await include.check();
	await expect(page.locator('#layer-feedback')).toHaveText('Capa añadida al selector y activada.');
	await expect(count).toHaveClass(/count-updated/);
	await expect(page.locator('.layer-count-badge')).toHaveText('2');
	await expect(page.locator('#layers-hint')).toBeVisible();
	await expect(row).toHaveClass(/is-visible/);
	await expect(row.locator('.layer-visible')).toHaveText('Activa');
	await expect(page.locator('#layer-feedback')).toBeEmpty({ timeout: 3500 });
	await page.locator('.leaflet-control-layers-toggle').click();
	await expect(page.locator('#layers-hint')).not.toBeVisible();
	await page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*IGNBase.Todo\s*$/ })
		.locator('input')
		.check();
	await expect(row).not.toHaveClass(/is-visible/);
	await expect(row.locator('.layer-visible')).toHaveText('En el selector');
	await page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*IGNBase.Gris\s*$/ })
		.locator('input')
		.check();
	await expect(row).toHaveClass(/is-visible/);
	await expect(row.locator('.layer-visible')).toBeVisible();
	await include.uncheck();
	await expect(row).not.toHaveClass(/is-visible/);
	await expect(page.locator('#layer-feedback')).toHaveText('Capa eliminada del selector.');
	await expect(page.locator('.layer-count-badge')).toHaveText('1');
	await include.check();
	await expect(page.locator('#layers-hint')).not.toBeVisible();
});

test('mobile catalog keeps its selection and returns focus to Capas', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/viewer.html');
	await expect(page.locator('#layer-search')).not.toBeVisible();
	await page.locator('#catalog-toggle').click();
	await page.locator('#layer-search').fill('IGNBase.Gris');
	await page.getByRole('checkbox', { name: 'Incluir IGNBase.Gris',
		exact: true }).check();
	await page.getByRole('button', { name: 'Volver al mapa',
		exact: true }).click();
	await expect(page.locator('#layer-search')).not.toBeVisible();
	await expect(page.locator('#catalog-toggle')).toBeFocused();
	await expect(page.locator('.layer-count-badge')).toHaveText('2');
	await page.locator('#catalog-toggle').click();
	await expect(page.getByRole('checkbox', { name: 'Incluir IGNBase.Gris',
		exact: true })).toBeChecked();
});

test('service filters and keyboard tabs preserve registered layers', async({ page }) => {
	await page.goto('/wms.html');
	await page.locator('#catalog-toggle').click();
	await expect(page.locator('#service-filter')).toHaveValue('WMS');
	await expect(page.getByRole('checkbox', { name: 'Incluir IGNBase.Todo',
		exact: true })).not.toBeVisible();
	await page.getByRole('tab', { name: 'Fondos' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect(page.getByRole('tab', { name: 'Transparencias' })).toBeFocused();
	await expect(page.locator('#overlays-panel')).toBeVisible();
	await page.locator('#layer-search').fill('límites');
	await page.getByRole('checkbox', { name: 'Incluir UnidadesAdm.Limites',
		exact: true }).check();
	await page.locator('#service-filter').selectOption('WMTS');
	await expect(page.locator('#registered-count')).toContainText('2 en el selector');
	await expect(page.locator('.leaflet-control-layers label').filter({ hasText: /^\s*UnidadesAdm.Limites\s*$/ })).toHaveCount(1);
	await page.goto('/wmts.html');
	await page.locator('#catalog-toggle').click();
	await expect(page.locator('#service-filter')).toHaveValue('WMTS');
	await expect(page.getByRole('checkbox', { name: 'Incluir IGNBase.Todo',
		exact: true })).toBeVisible();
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
