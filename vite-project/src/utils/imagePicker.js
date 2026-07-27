/**
 * Opens the native file / camera picker (web) and resolves with the
 * selected image File plus a local preview object URL.
 * On mobile (Capacitor WebView) `capture` lets users take a photo directly.
 */
export function pickImage({ camera = false } = {}) {
	return new Promise((resolve) => {
		const input = document.createElement("input");
		input.type = "file";
		input.accept = "image/*";
		if (camera) input.capture = "environment";
		input.style.display = "none";

		input.onchange = () => {
			const file = input.files && input.files[0];
			if (!file) {
				resolve(null);
			} else {
				resolve({ file, previewUrl: URL.createObjectURL(file) });
			}
			input.remove();
		};

		document.body.appendChild(input);
		input.click();
	});
}
