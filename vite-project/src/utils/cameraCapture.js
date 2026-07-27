/**
 * Capture a photo using the device camera.
 * 1) In-app camera via getUserMedia (best on HTTPS / localhost)
 * 2) Native file input with capture=environment (mobile fallback)
 */
export function capturePhotoFromCamera() {
	if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
		return captureViaGetUserMedia();
	}
	return captureViaFileInput();
}

/** Pick a photo from the gallery / file system (walang camera). */
export function pickPhotoFromFile() {
	return new Promise((resolve) => {
		const input = document.createElement("input");
		input.type = "file";
		input.accept = "image/*";
		input.style.display = "none";

		const finish = (file) => {
			input.remove();
			if (!file) {
				resolve(null);
				return;
			}
			const previewUrl = URL.createObjectURL(file);
			resolve({ file: normalizeCaptureFile(file), previewUrl });
		};

		input.onchange = () => finish(input.files?.[0] || null);
		input.oncancel = () => finish(null);

		document.body.appendChild(input);
		input.click();
	});
}

function captureViaFileInput() {
	return new Promise((resolve) => {
		const input = document.createElement("input");
		input.type = "file";
		input.accept = "image/*";
		input.capture = "environment";
		input.style.display = "none";

		const finish = (file) => {
			input.remove();
			if (!file) {
				resolve(null);
				return;
			}
			const previewUrl = URL.createObjectURL(file);
			const normalized = normalizeCaptureFile(file);
			resolve({ file: normalized, previewUrl });
		};

		input.onchange = () => finish(input.files?.[0] || null);
		input.oncancel = () => finish(null);

		document.body.appendChild(input);
		input.click();
	});
}

function captureViaGetUserMedia() {
	return new Promise((resolve) => {
		const overlay = document.createElement("div");
		overlay.setAttribute("data-pn-camera", "1");
		Object.assign(overlay.style, {
			position: "fixed",
			inset: "0",
			zIndex: "99999",
			background: "#000",
			display: "flex",
			flexDirection: "column",
			fontFamily: "system-ui, sans-serif",
		});

		const video = document.createElement("video");
		video.setAttribute("playsinline", "true");
		video.setAttribute("autoplay", "true");
		Object.assign(video.style, {
			flex: "1",
			width: "100%",
			objectFit: "cover",
			background: "#111",
		});

		const bar = document.createElement("div");
		Object.assign(bar.style, {
			display: "flex",
			justifyContent: "space-between",
			alignItems: "center",
			padding: "16px 20px",
			paddingBottom: "max(16px, env(safe-area-inset-bottom))",
			background: "rgba(0,0,0,0.85)",
		});

		const btnStyle = {
			border: "none",
			borderRadius: "999px",
			padding: "12px 20px",
			fontSize: "15px",
			fontWeight: "600",
			cursor: "pointer",
		};

		const cancelBtn = document.createElement("button");
		cancelBtn.textContent = "Cancel";
		Object.assign(cancelBtn.style, { ...btnStyle, background: "#ffffff33", color: "#fff" });

		const snapBtn = document.createElement("button");
		snapBtn.textContent = "Kunan";
		Object.assign(snapBtn.style, { ...btnStyle, background: "#004D99", color: "#fff", flex: "1", marginLeft: "12px" });

		bar.appendChild(cancelBtn);
		bar.appendChild(snapBtn);
		overlay.appendChild(video);
		overlay.appendChild(bar);
		document.body.appendChild(overlay);

		let stream = null;

		const cleanup = () => {
			if (stream) {
				stream.getTracks().forEach((t) => t.stop());
				stream = null;
			}
			overlay.remove();
		};

		const fail = () => {
			cleanup();
			captureViaFileInput().then(resolve);
		};

		cancelBtn.onclick = () => {
			cleanup();
			resolve(null);
		};

		navigator.mediaDevices
			.getUserMedia({
				video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
				audio: false,
			})
			.then((s) => {
				stream = s;
				video.srcObject = s;
			})
			.catch(fail);

		snapBtn.onclick = () => {
			if (!video.videoWidth) return;
			const canvas = document.createElement("canvas");
			canvas.width = video.videoWidth;
			canvas.height = video.videoHeight;
			const ctx = canvas.getContext("2d");
			ctx.drawImage(video, 0, 0);
			canvas.toBlob(
				(blob) => {
					cleanup();
					if (!blob) {
						resolve(null);
						return;
					}
					const file = new File([blob], `concern-${Date.now()}.jpg`, { type: "image/jpeg" });
					resolve({ file, previewUrl: URL.createObjectURL(file) });
				},
				"image/jpeg",
				0.92,
			);
		};
	});
}

function normalizeCaptureFile(file) {
	if (!file.name || file.name === "image.jpg" || file.name === "blob") {
		const ext = file.type === "image/png" ? "png" : "jpg";
		return new File([file], `concern-${Date.now()}.${ext}`, {
			type: file.type || "image/jpeg",
		});
	}
	return file;
}
