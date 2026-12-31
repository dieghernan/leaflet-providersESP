const { test, expect } = require('@playwright/test');

test.beforeEach(async({ page }, testInfo) => {
	if (testInfo.project.name === 'minified') await page.route('**/providers.js', async(route) => route.fulfill({ response: await page.request.get('/providers.min.js') }));
	await page.route('https://**/*', (route) => route.abort());
});

test('address control opens rightwards on click and closes with its button or Escape', async({ page }) => {
	let requests = 0;
	page.on('request', (request) => {
		if (request.url().includes('/geocoder/')) requests++;
	});
	await page.goto('/viewer.html');
	const toggle = page.getByRole('button', { name: 'Buscar dirección',
		exact: true });
	await toggle.hover();
	await expect(page.locator('#address-panel')).not.toBeVisible();
	await toggle.click();
	await expect(page.locator('#address-query')).toBeFocused();
	await expect(page.locator('#address-query')).toHaveCSS('outline-style', 'none');
	await expect(page.locator('#address-panel')).toHaveCSS('border-color', 'rgb(36, 87, 117)');
	await page.keyboard.press('Shift+Tab');
	await expect(page.locator('#address-form button[type=submit]')).toHaveCSS('outline-offset', '-4px');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await expect(page.locator('#address-close')).toHaveCSS('outline-offset', '-4px');
	const buttonBounds = await toggle.boundingBox();
	const panelBounds = await page.locator('#address-panel').boundingBox();
	expect(panelBounds.x).toBeGreaterThan(buttonBounds.x + buttonBounds.width);
	expect(requests).toBe(0);
	await page.keyboard.press('Escape');
	await expect(toggle).toBeFocused();
	await expect(toggle).toHaveAttribute('aria-expanded', 'false');
	await toggle.click();
	await page.getByRole('button', { name: 'Cerrar búsqueda',
		exact: true }).click();
	await expect(toggle).toBeFocused();
	await toggle.click();
	await page.locator('.viewer-toolbar h1').click();
	await expect(page.locator('#address-panel')).not.toBeVisible();
});

test('CartoCiudad candidates and find locate an address without changing the composition', async({ page }) => {
	await page.route('**/geocoder/api/geocoder/candidates?**', (route) => {
		const url = new URL(route.request().url());
		expect(url.searchParams.get('q')).toBe('Calle Mayor 1, Madrid');
		expect(url.searchParams.get('limit')).toBe('5');
		return route.fulfill({ json: [
			{ id: '123',
				type: 'portal',
				address: 'Calle Mayor 1, Madrid',
				lat: 0,
				lng: 0 }
		] });
	});
	await page.route('**/geocoder/api/geocoder/find?**', (route) => {
		const url = new URL(route.request().url());
		expect(url.searchParams.get('id')).toBe('123');
		expect(url.searchParams.get('type')).toBe('portal');
		return route.fulfill({ json: { lat: 40.416,
			lng: -3.703 } });
	});
	await page.goto('/viewer.html');
	await page.locator('#address-toggle').click();
	await page.locator('#address-query').fill('Calle Mayor 1, Madrid');
	await page.locator('#address-form').getByRole('button', { name: 'Buscar',
		exact: true })
		.click();
	await page.locator('#address-results').getByRole('button', { name: 'Calle Mayor 1, Madrid',
		exact: true })
		.click();
	await expect(page.locator('#address-status')).toHaveText('Dirección localizada.');
	await expect(page.locator('.leaflet-popup-content')).toHaveText('Calle Mayor 1, Madrid');
	await expect(page.locator('.leaflet-marker-icon')).toHaveAttribute('alt', 'Dirección localizada');
	await expect(page.locator('#my-map-count')).toHaveText('1');
	await expect(page.locator('.leaflet-tile-container')).toHaveCount(1);
});

test('address search reports empty or failed responses and ignores stale requests', async({ page }) => {
	await page.route('**/geocoder/api/geocoder/candidates?**', async(route) => {
		const query = new URL(route.request().url()).searchParams.get('q');
		if (query === 'vacío') return route.fulfill({ json: [] });
		if (query === 'error') return route.fulfill({ status: 503 });
		if (query === 'antigua') {
			await new Promise((resolve) => setTimeout(resolve, 500));
			return route.fulfill({ json: [
				{ address: 'Resultado antiguo',
					lat: 40,
					lng: -3 }
			] });
		}
		return route.fulfill({ json: [
			{ address: '<img src=x onerror=alert(1)>',
				lat: 40,
				lng: -3 }
		] });
	});
	await page.goto('/viewer.html');
	await page.locator('#address-toggle').click();
	const query = page.locator('#address-query');
	const submit = page.locator('#address-form').getByRole('button', { name: 'Buscar',
		exact: true });
	await query.fill('vacío'); await submit.click();
	await expect(page.locator('#address-status')).toContainText('No se han encontrado direcciones');
	await query.fill('error'); await submit.click();
	await expect(page.locator('#address-status')).toContainText('No se ha podido completar');
	await query.fill('antigua'); await submit.click();
	await query.fill('nueva'); await submit.click();
	const result = page.locator('#address-results button');
	await expect(result).toHaveText('<img src=x onerror=alert(1)>');
	await expect(page.locator('#address-results img')).toHaveCount(0);
	await result.click();
	await expect(page.locator('#address-status')).toHaveText('Dirección localizada.');
	await expect(page.locator('.leaflet-popup-content img')).toHaveCount(0);
});

test('text fields use 16 px text on phones so iOS does not zoom when they get focus', async({ page }) => {
	await page.setViewportSize({ width: 375,
		height: 812 });
	const size = (selector) => page.locator(selector).evaluate((field) => parseFloat(getComputedStyle(field).fontSize));
	await page.goto('/viewer.html');
	await page.getByRole('navigation', { name: 'Herramientas del visor' }).getByRole('button', { name: 'Buscar',
		exact: true })
		.click();
	await expect(page.locator('#address-query')).toBeFocused();
	await expect(page.locator('#address-query')).toHaveCSS('outline-style', 'none');
	await expect(page.locator('#address-panel')).toHaveCSS('border-color', 'rgb(36, 87, 117)');
	for (const selector of ['#address-query', '#layer-search', '#service-filter']) expect(await size(selector)).toBeGreaterThanOrEqual(16);
	// Opening the catalog never focuses a text field: the keyboard would cover the sheet.
	await page.getByRole('button', { name: 'Cerrar búsqueda' }).click();
	await page.getByRole('button', { name: /^Tu mapa/u }).click();
	await page.getByRole('button', { name: 'Añadir transparencias' }).click();
	expect(await page.evaluate(() => document.activeElement.matches('input, select, textarea'))).toBe(false);
	await page.goto('/preview.html');
	expect(await size('#preview-search')).toBeGreaterThanOrEqual(16);
});
