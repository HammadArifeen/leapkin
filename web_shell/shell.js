// Loads the Godot 3.5 web export without any inline script,
// because Reddit's Devvit web views block inline <script> and <style>.
(function () {
	'use strict';

	var config = JSON.parse(document.body.dataset.godotConfig);
	var engine = new Engine(config);

	var progress = document.getElementById('status-progress');
	var progressInner = document.getElementById('status-progress-inner');
	var notice = document.getElementById('status-notice');

	function show(el) { el.classList.remove('hidden'); }
	function hide(el) { el.classList.add('hidden'); }

	function fail(err) {
		var msg = (err && err.message) || String(err);
		console.error(msg);
		hide(progress);
		notice.textContent = msg;
		show(notice);
	}

	document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

	if (!Engine.isWebGLAvailable()) {
		fail('WebGL is not available in this browser.');
		return;
	}

	show(progress);
	engine.startGame({
		onProgress: function (current, total) {
			if (total > 0) {
				progressInner.style.width = (current / total) * 100 + '%';
			}
		},
	}).then(function () {
		hide(progress);
	}, fail);
})();
