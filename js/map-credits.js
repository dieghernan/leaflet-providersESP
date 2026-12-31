// On compact screens the credits fold into one line, and a button unfolds them, as in the codigospostales viewer.
window.addCreditsToggle = (map) => {
	'use strict';
	const credits = map.attributionControl.getContainer();
	credits.id = 'map-credits';
	const toggle = document.createElement('button');
	toggle.type = 'button';
	toggle.className = 'map-credits-toggle';
	toggle.setAttribute('aria-controls', credits.id);
	toggle.innerHTML = '<i class="bi bi-chevron-up" aria-hidden="true"></i>';
	function setCredits(open) {
		credits.classList.toggle('is-open', open);
		toggle.setAttribute('aria-expanded', String(open));
		const label = open
			? 'Ocultar créditos del mapa'
			: 'Mostrar créditos del mapa';
		toggle.setAttribute('aria-label', label);
		toggle.title = label;
	}
	credits.addEventListener('focusin', () => setCredits(true));
	toggle.addEventListener('click', () => setCredits(!credits.classList.contains('is-open')));
	L.DomEvent.disableClickPropagation(toggle);
	credits.after(toggle);
	setCredits(false);
};
