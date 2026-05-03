const fileInput = document.getElementById("fileInput");
const preview = document.getElementById("preview");
const heatmap = document.getElementById("heatmap");
const analyzeBtn = document.getElementById("analyzeBtn");
const loader = document.getElementById("loader");
const result = document.getElementById("result");

const label = document.getElementById("label");
const confidence = document.getElementById("confidence");
const trust = document.getElementById("trust");
const top2 = document.getElementById("top2");
const bar = document.getElementById("bar");
const insightEl = document.getElementById("insight");
const chartCanvas = document.getElementById("chart");
const downloadBtn = document.getElementById("downloadBtn");

function triggerUpload() {
	fileInput.click();
}

fileInput.addEventListener("change", () => {
	const file = fileInput.files[0];
	if (!file) return;

	preview.src = URL.createObjectURL(file);
	preview.classList.remove("hidden");
	analyzeBtn.classList.remove("hidden");
});

function generateInsight(label, conf) {
	if (label === "notumor") return "No tumor detected. Brain appears normal.";
	if (conf > 90) return "Strong activation detected with high confidence.";
	return "Moderate confidence. Further validation recommended.";
}

async function upload() {
	loader.classList.remove("hidden");

	const file = fileInput.files[0];
	const formData = new FormData();
	formData.append("file", file);

	const res = await fetch("/predict", { method: "POST", body: formData });
	const data = await res.json();

	loader.classList.add("hidden");
	result.classList.remove("hidden");
	downloadBtn.classList.remove("hidden");

	heatmap.src = "data:image/png;base64," + data.heatmap;
	heatmap.classList.remove("hidden");

	label.innerText = data.label.toUpperCase();
	confidence.innerText = data.confidence.toFixed(2) + "%";

	trust.innerText =
		data.confidence > 90
			? "🟢 High Confidence"
			: data.confidence > 70
				? "🟡 Moderate"
				: "🔴 Low";

	top2.innerText = `Top: ${data.top2[0][0]} | Second: ${data.top2[1][0]}`;

	bar.style.width = data.confidence + "%";

	insightEl.innerText = generateInsight(data.label, data.confidence);

	new Chart(chartCanvas, {
		type: "bar",
		data: {
			labels: ["glioma", "meningioma", "no tumor", "pituitary"],
			datasets: [
				{
					data: data.all_probs,
					backgroundColor: [
						"#3b82f6",
						"#6366f1",
						"#22c55e",
						"#ef4444",
					],
				},
			],
		},
	});
}

function downloadReport() {
	fetch("/report", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			label: label.innerText,
			confidence: confidence.innerText,
		}),
	})
		.then((res) => res.blob())
		.then((blob) => {
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = "BrainScan_Report.pdf";
			a.click();
		});
}
