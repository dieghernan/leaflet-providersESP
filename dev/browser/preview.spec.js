/* global L */
const { test, expect } = require('@playwright/test');

test.beforeEach(async({ page }, testInfo) => {
	if (testInfo.project.name === 'minified') await page.route('**/providers.js', async(route) => route.fulfill({ response: await page.request.get('/providers.min.js') }));
	await page.route('https://**/*', (route) => route.abort());
});

test('preview synchronizes lazy miniatures and generates code for selected Spanish layers', async({ page }) => {
	const errors = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/preview.html');
	await expect(page.locator('.leaflet-bottom.leaflet-left .leaflet-control-zoom')).toBeVisible();
	await expect(page.locator('#preview-plugin')).toContainText('IGNBase.Todo');
	await expect(page.getByRole('radio', { name: 'IGNBase.Todo',
		exact: true })).toBeChecked();
	const count = await page.locator('.preview-card').count();
	expect(count).toBeGreaterThan(80);
	await expect(page.locator('.preview-mini.leaflet-container').first()).toBeVisible();
	expect(await page.locator('.preview-mini.leaflet-container').count()).toBeLessThan(12);
	await page.locator('#preview-search').fill('UnidadesAdm.Limites');
	await page.getByRole('checkbox', { name: 'UnidadesAdm.Limites',
		exact: true }).check();
	await expect(page.locator('#preview-plugin')).toContainText('UnidadesAdm.Limites');
	await expect(page.locator('#preview-plugin')).toContainText('IGNBase.Todo');
	const code = await page.locator('#preview-native').textContent();
	const layers = await page.evaluate((code) => {
		const map = L.map(document.createElement('div')).setView([40, -3], 5);
		new Function('map', code)(map);
		let count = 0;
		map.eachLayer(() => count++);
		map.remove();
		return count;
	}, code);
	expect(layers).toBe(2);
	await page.locator('#preview-search').fill('IGNBase.Gris');
	await page.getByRole('radio', { name: 'IGNBase.Gris',
		exact: true }).check();
	await expect(page.locator('#preview-plugin')).not.toContainText('IGNBase.Todo');
	await expect(page.locator('#preview-plugin')).toContainText('UnidadesAdm.Limites');
	await page.setViewportSize({ width: 390,
		height: 844 });
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	await expect(page.locator('#preview-map')).toBeVisible();
	await expect(page.locator('.leaflet-top.leaflet-left .leaflet-control-zoom')).toBeVisible();
	expect(errors).toEqual([]);
});

test('compact preview starts closed and its three controls open or dismiss each sheet', async({ page }) => {
	for (const viewport of [
		{ width: 390,
			height: 844 }, { width: 844,
			height: 390 }
	]) {
		await page.setViewportSize(viewport);
		await page.goto('/preview.html', { waitUntil: 'domcontentloaded' });
		await expect(page.locator('.leaflet-top.leaflet-left .leaflet-control-zoom')).toBeVisible();
		const bar = page.getByRole('navigation', { name: 'Herramientas de la vista previa' });
		const layers = page.locator('#preview-layers');
		const code = page.locator('#preview-info');
		await expect(bar.getByRole('button')).toHaveText(['Fondos', 'Transparencias', 'Código']);
		await expect(layers).toBeHidden();
		await expect(code).toBeHidden();

		for (const name of ['Fondos', 'Transparencias', 'Código']) {
			const button = bar.getByRole('button', { name });
			const panel = name === 'Código'
				? code
				: layers;
			await button.click();
			const close = panel.getByRole('button', { name: 'Volver al mapa' });
			await expect(panel.getByRole('heading', { name,
				exact: true })).toBeVisible();
			await expect(button).toHaveAttribute('aria-expanded', 'true');
			await expect(close).toBeFocused();
			// The Fondos sheet opens on the active background; the Código sheet keeps Empezar de nuevo.
			if (name === 'Fondos') await expect(page.locator('.preview-card:has(input:checked)')).toBeInViewport();
			if (name === 'Código') await expect(code.getByRole('button', { name: 'Empezar de nuevo' })).toBeVisible();
			if (name === 'Código') await page.keyboard.press('Escape');
			else await close.click();
			await expect(button).toBeFocused();
			await expect(button).toHaveAttribute('aria-expanded', 'false');
			await expect(panel).toBeHidden();
		}
	}
});

test('compact preview opens filtered layers and clears the search before closing', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/preview.html#filter=UnidadesAdm.Limites');
	const overlays = page.getByRole('button', { name: 'Transparencias' });
	const search = page.locator('#preview-search');
	await expect(overlays).toHaveAttribute('aria-expanded', 'true');
	await expect(page.getByRole('checkbox', { name: 'UnidadesAdm.Limites',
		exact: true })).toBeVisible();
	await overlays.click();
	await page.locator('.preview-skip').focus();
	await page.keyboard.press('Enter');
	await expect(search).toBeFocused();
	await expect(overlays).toHaveAttribute('aria-expanded', 'true');
	await search.press('Escape');
	await expect(search).toHaveValue('');
	await expect(search).toBeFocused();
	await search.press('Escape');
	await expect(overlays).toBeFocused();
	await page.evaluate(() => {
		location.hash = 'filter=IGNBase.Gris';
	});
	await expect(page.getByRole('radio', { name: 'IGNBase.Gris',
		exact: true })).toBeVisible();
});

test('portrait preview keeps live minimaps in independent background and overlay sheets', async({ page }) => {
	await page.setViewportSize({ width: 390,
		height: 844 });
	await page.goto('/preview.html', { waitUntil: 'domcontentloaded' });
	const layers = page.locator('#preview-layers');
	const map = await page.locator('#preview-map').boundingBox();
	await page.getByRole('button', { name: 'Fondos' }).click();
	const sheet = await layers.boundingBox();
	expect(sheet.y + sheet.height).toBeCloseTo(map.y + map.height);
	expect(await page.locator('#preview-map').boundingBox()).toEqual(map);
	await expect(layers.getByRole('checkbox')).toHaveCount(0);
	// The sheet opens on the active background, with its live minimap.
	const card = layers.locator('.preview-card:has(input:checked)');
	await expect(card).toBeInViewport({ ratio: 1 });
	await expect(card.locator('.leaflet-container')).toBeVisible();
	await page.getByRole('button', { name: 'Transparencias' }).click();
	await expect(layers.getByRole('radio')).toHaveCount(0);
	await page.locator('#preview-search').fill('UnidadesAdm.Limites');
	await layers.getByRole('checkbox', { name: 'UnidadesAdm.Limites',
		exact: true }).check();
	await page.getByRole('button', { name: 'Código',
		exact: true }).click();
	await expect(layers).toBeHidden();
	await expect(page.locator('#preview-plugin')).toContainText('UnidadesAdm.Limites');
});

test('active indicators follow selections and empty search preserves the applied layers', async({ page }) => {
	await page.goto('/preview.html');
	await expect(page.locator('#preview-base-active')).toHaveText('Fondo activo: IGNBase.Todo');
	await page.locator('#preview-search').fill('IGNBase.Gris');
	const gray = page.getByRole('radio', { name: 'IGNBase.Gris',
		exact: true });
	await gray.check();
	await expect(page.locator('.preview-card').filter({ has: gray })
		.locator('.preview-active')).toBeVisible();
	await expect(page.locator('#preview-base-active')).toHaveText('Fondo activo: IGNBase.Gris');
	await page.locator('#preview-search').fill('UnidadesAdm.Limites');
	const overlay = page.getByRole('checkbox', { name: 'UnidadesAdm.Limites',
		exact: true });
	await overlay.check();
	const indicator = page.locator('.preview-card').filter({ has: overlay })
		.locator('.preview-active');
	await expect(indicator).toBeVisible();
	await overlay.uncheck();
	await expect(indicator).not.toBeVisible();
	const code = await page.locator('#preview-plugin').textContent();
	await page.locator('#preview-search').fill('no-such-layer');
	await expect(page.locator('#preview-empty')).toContainText('No se han encontrado capas con ese nombre.');
	await expect(page.locator('#preview-empty')).toBeVisible();
	await expect(page.locator('#preview-count')).toHaveText(/^0 de \d+ capas$/);
	await expect(page.locator('#preview-plugin')).toHaveText(code);
	await page.getByRole('button', { name: 'Borrar búsqueda' }).click();
	await expect(page.locator('#preview-search')).toBeFocused();
	await expect(page.locator('#preview-search')).toHaveValue('');
	await expect(page.locator('#preview-empty')).not.toBeVisible();
	await expect(gray).toBeChecked();
});

test('the desktop preview opens its list on the active background, under a title without the site name', async({ page }) => {
	await page.setViewportSize({ width: 1366,
		height: 800 });
	await page.goto('/preview.html', { waitUntil: 'domcontentloaded' });
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vista previa');
	await expect(page.locator('.preview-card:has(input:checked)')).toBeInViewport();
	await expect(page.getByRole('button', { name: 'Empezar de nuevo' })).toBeVisible();
});
