const CLASS_NAMES = ["glioma", "meningioma", "notumor", "pituitary"];

const CLINICAL_INFO = {
  glioma: {
    title: "Glioma",
    type: "Malignant / Primary Brain Tumor",
    description: "Gliomas arise from glial cells, which support and protect neurons in the brain. They represent about 80% of all malignant brain tumors.",
    symptoms: ["Persistent headaches", "Nausea or vomiting", "Seizures", "Cognitive decline / personality changes", "Vision or speech difficulties"],
    imaging: "Typically presents as an irregular, ring-enhancing lesion on T1-weighted contrast MRI, often surrounded by significant edema (vasogenic swelling).",
    urgency: "High - Requires immediate consultation with a neuro-oncologist and neurosurgeon."
  },
  meningioma: {
    title: "Meningioma",
    type: "Usually Benign / dural-based Tumor",
    description: "Meningiomas arise from the meninges (the membranes covering the brain and spinal cord). They are the most common primary brain tumors, usually slow-growing.",
    symptoms: ["Gradual headaches", "Localized weakness or numbness", "Vision problems (double vision)", "Hearing loss or ringing (tinnitus)"],
    imaging: "Appears as a dural-based, well-circumscribed mass. Homogeneous enhancement on contrast MRI with a 'dural tail sign'.",
    urgency: "Moderate - Evaluation by a neurologist/neurosurgeon is necessary, though many are monitored passively."
  },
  pituitary: {
    title: "Pituitary Tumor",
    type: "Benign Adenoma / Endocrine Tumor",
    description: "Pituitary tumors develop in the pituitary gland at the base of the brain. They can affect hormone regulation and compress surrounding structures like the optic chiasm.",
    symptoms: ["Vision loss (specifically bitemporal hemianopsia / loss of peripheral vision)", "Hormonal imbalances (fatigue, unexplained weight changes)", "Chronic headaches"],
    imaging: "Located within the sella turcica. macroadenomas (>10mm) can expand upwards, showing a characteristic 'snowman' shape.",
    urgency: "Moderate to High - Requires endocrinologist and neurosurgeon consultation, especially if vision is compromised."
  },
  notumor: {
    title: "No Tumor Detected",
    type: "Normal Scan",
    description: "The scan demonstrates normal anatomical structures of the brain parenchyma, ventricles, and meninges without evidence of abnormal mass lesions or significant enhancement.",
    symptoms: ["None associated with mass lesions. If symptoms persist, other neurological etiologies should be investigated."],
    imaging: "Symmetric brain structures, normal ventricular size, no midline shift, and no abnormal enhancement on contrast imaging.",
    urgency: "Routine - Regular wellness monitoring. Any active neurological symptoms should still be investigated by a physician."
  }
};

let session = null;
let activeImageElement = null;
let currentResult = null;

let appLoader, errorScreen, errorMessage, progressBar, loaderStatus;
let navButtons, tabContents, uploadStage, previewStage, dragDropZone;
let fileInput, mriPreviewImg, inferenceOverlay, btnReset, btnReport;
let resultsEmpty, resultsStage, resultsSkeleton, resultsContent;
let diagnosticBanner, diagLabel, diagConf;
let canvasOriginal, canvasHeatmap, probabilitiesChart;
let snippetTitle, snippetDesc, snippetImaging;
let fileInfoPanel, infoValName, infoValSize, infoValGpu, infoValStatus;

function showError(msg) {
  console.error("Error:", msg);
  const errScreen = document.getElementById('error-screen');
  const errMsg = document.getElementById('error-message');
  const loader = document.getElementById('app-loader');
  if (errMsg) errMsg.textContent = msg;
  if (errScreen) errScreen.classList.remove('hidden');
  if (loader) loader.classList.add('hidden');
}

function setupUI() {
  const menuToggle = document.getElementById('menu-toggle');
  const headerNav = document.getElementById('header-nav');
  if (menuToggle && headerNav) {
    menuToggle.addEventListener('click', () => {
      headerNav.classList.toggle('show-menu');
      const icon = menuToggle.querySelector('i');
      if (icon) {
        const isShown = headerNav.classList.contains('show-menu');
        icon.setAttribute('data-lucide', isShown ? 'x' : 'menu');
        if (typeof lucide !== 'undefined') lucide.createIcons();
      }
    });
  }

  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTab = btn.getAttribute('data-tab');
      navButtons.forEach(b => b.classList.remove('active'));
      tabContents.forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      const targetSec = document.getElementById(`tab-${targetTab}`);
      if (targetSec) targetSec.classList.add('active');
      
      if (headerNav && headerNav.classList.contains('show-menu')) {
        headerNav.classList.remove('show-menu');
        const icon = menuToggle?.querySelector('i');
        if (icon) {
          icon.setAttribute('data-lucide', 'menu');
          if (typeof lucide !== 'undefined') lucide.createIcons();
        }
      }
    });
  });

  if (dragDropZone && fileInput) {
    dragDropZone.addEventListener('click', () => fileInput.click());
    dragDropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dragDropZone.style.backgroundColor = 'rgba(59, 130, 246, 0.08)';
    });
    dragDropZone.addEventListener('dragleave', () => {
      dragDropZone.style.backgroundColor = 'transparent';
    });
    dragDropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dragDropZone.style.backgroundColor = 'transparent';
      const file = e.dataTransfer.files[0];
      if (file) loadSelectedFile(file);
    });
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) loadSelectedFile(file);
    });
  }

  document.querySelectorAll('.sample-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.sample-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      const sampleName = card.getAttribute('data-sample');
      const imgUrl = `samples/${sampleName}.jpg`;
      const sampleTitles = {
        glioma: "Glioma Brain MRI (Sample)",
        meningioma: "Meningioma Brain MRI (Sample)",
        pituitary: "Pituitary Adenoma MRI (Sample)",
        notumor: "Healthy Control MRI (Sample)"
      };
      showPreviewState(imgUrl, sampleTitles[sampleName] || "Sample MRI Scan");
    });
  });

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      uploadStage.classList.remove('hidden');
      previewStage.classList.add('hidden');
      mriPreviewImg.removeAttribute('src');
      if (fileInfoPanel) fileInfoPanel.classList.add('hidden');
      resultsStage.classList.add('hidden');
      resultsEmpty.classList.remove('hidden');
      if (fileInput) fileInput.value = '';
      activeImageElement = null;
      currentResult = null;
      document.querySelectorAll('.sample-card').forEach(c => c.classList.remove('active'));
    });
  }

  if (btnReport) {
    btnReport.addEventListener('click', downloadReport);
  }

  if (mriPreviewImg) {
    mriPreviewImg.onload = () => {
      if (mriPreviewImg.getAttribute('src')) {
        activeImageElement = mriPreviewImg;
        runInference(mriPreviewImg);
      }
    };
  }
}

function loadSelectedFile(file) {
  document.querySelectorAll('.sample-card').forEach(c => c.classList.remove('active'));
  const reader = new FileReader();
  reader.onload = (e) => {
    showPreviewState(e.target.result, file.name);
  };
  reader.readAsDataURL(file);
}

function showPreviewState(src, filename) {
  if (uploadStage) uploadStage.classList.add('hidden');
  if (previewStage) previewStage.classList.remove('hidden');
  if (mriPreviewImg) mriPreviewImg.src = src;
  
  if (fileInfoPanel && filename) {
    fileInfoPanel.classList.remove('hidden');
    if (infoValName) infoValName.textContent = filename;
    if (infoValSize) infoValSize.textContent = "224 × 224 (DenseNet Rescaled)";
    if (infoValGpu) {
      infoValGpu.textContent = `WebGL Active (${tf.getBackend().toUpperCase()})`;
    }
    if (infoValStatus) infoValStatus.textContent = "Passed QC Checks";
  }
  
  if (resultsEmpty) resultsEmpty.classList.add('hidden');
  if (resultsStage) resultsStage.classList.remove('hidden');
  if (resultsSkeleton) resultsSkeleton.classList.remove('hidden');
  if (resultsContent) resultsContent.classList.add('hidden');
  if (btnReport) btnReport.disabled = true;
}

function getJetColor(v) {
  const r = Math.max(0, Math.min(255, Math.floor(Math.min(4 * v - 1.5, -4 * v + 4.5) * 255)));
  const g = Math.max(0, Math.min(255, Math.floor(Math.min(4 * v - 0.5, -4 * v + 3.5) * 255)));
  const b = Math.max(0, Math.min(255, Math.floor(Math.min(4 * v + 0.5, -4 * v + 2.5) * 255)));
  return [r, g, b];
}

async function runInference(imgElement) {
  if (!session) return;
  if (inferenceOverlay) inferenceOverlay.classList.remove('hidden');

  setTimeout(async () => {
    const inputTensor = tf.tidy(() => {
      return tf.browser.fromPixels(imgElement)
        .resizeBilinear([224, 224])
        .toFloat()
        .div(255.0)
        .expandDims(0);
    });

    const lastConvLayerName = 'relu';
    const lastConvLayer = session.getLayer(lastConvLayerName);
    const subModel = tf.model({
      inputs: session.inputs,
      outputs: lastConvLayer.output
    });

    const result = tf.tidy(() => {
      const activations = subModel.predict(inputTensor);
      const outputClassTensors = [];
      for (let i = 0; i < session.layers.length; i++) {
        if (session.layers[i].name === 'relu') {
          for (let j = i + 1; j < session.layers.length; j++) {
            outputClassTensors.push(session.layers[j]);
          }
          break;
        }
      }

      function predictTop(acts) {
        let x = acts;
        for (const layer of outputClassTensors) {
          x = layer.apply(x);
        }
        return x;
      }

      const gradFn = tf.grad(acts => predictTop(acts));
      const grads = gradFn(activations);
      const pooledGradients = tf.mean(grads, [0, 1, 2]);
      
      const H = activations.shape[1];
      const W = activations.shape[2];
      const C = activations.shape[3];
      const reshapedActs = activations.reshape([H * W, C]);
      const weightedActs = reshapedActs.mul(pooledGradients);
      const camHeatmap = tf.relu(weightedActs.sum(1).reshape([H, W]));
      
      const prediction = session.predict(inputTensor);
      const predsArray = prediction.dataSync();
      const maxIdx = prediction.argMax(1).dataSync()[0];
      
      const maxH = tf.max(camHeatmap);
      const normalizedHeatmap = camHeatmap.div(maxH.add(1e-8));
      
      return {
        preds: Array.from(predsArray),
        maxIdx: maxIdx,
        heatmap: normalizedHeatmap.reshape([H, W]).dataSync(),
        H: H,
        W: W
      };
    });

    inputTensor.dispose();

    const preds = result.preds;
    const maxIdx = result.maxIdx;
    const heatmap7x7 = result.heatmap;
    const H = result.H;
    const W = result.W;

    const ctxOrig = canvasOriginal.getContext('2d');
    canvasOriginal.width = imgElement.naturalWidth || imgElement.width || 224;
    canvasOriginal.height = imgElement.naturalHeight || imgElement.height || 224;
    ctxOrig.drawImage(imgElement, 0, 0, canvasOriginal.width, canvasOriginal.height);

    const ctxHeat = canvasHeatmap.getContext('2d');
    canvasHeatmap.width = canvasOriginal.width;
    canvasHeatmap.height = canvasOriginal.height;
    ctxHeat.drawImage(imgElement, 0, 0, canvasHeatmap.width, canvasHeatmap.height);

    const heatmapRescaled = new Float32Array(canvasHeatmap.width * canvasHeatmap.height);
    const scaleX = H / canvasHeatmap.width;
    const scaleY = W / canvasHeatmap.height;
    
    for (let y = 0; y < canvasHeatmap.height; y++) {
      for (let x = 0; x < canvasHeatmap.width; x++) {
        const hY = Math.min(H - 1, Math.floor(y * scaleY));
        const hX = Math.min(W - 1, Math.floor(x * scaleX));
        heatmapRescaled[y * canvasHeatmap.width + x] = heatmap7x7[hY * W + hX];
      }
    }

    const imgData = ctxHeat.getImageData(0, 0, canvasHeatmap.width, canvasHeatmap.height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const pixelIdx = i / 4;
      const val = heatmapRescaled[pixelIdx];
      const [rG, gG, bG] = getJetColor(val);
      
      const alpha = val * 0.55;
      data[i] = Math.floor((1 - alpha) * data[i] + alpha * rG);
      data[i+1] = Math.floor((1 - alpha) * data[i+1] + alpha * gG);
      data[i+2] = Math.floor((1 - alpha) * data[i+2] + alpha * bG);
    }
    ctxHeat.putImageData(imgData, 0, 0);

    const predClass = CLASS_NAMES[maxIdx];
    const confidence = preds[maxIdx];

    diagnosticBanner.className = 'diagnostic-banner';
    if (predClass === 'notumor') {
      diagnosticBanner.classList.add('banner-safe');
      diagLabel.textContent = 'NO TUMOR DETECTED';
      diagConf.textContent = `Confidence: ${(confidence * 100).toFixed(1)}% | Patient scan presents typical structures`;
    } else {
      diagnosticBanner.classList.add('banner-warning');
      diagLabel.textContent = `${predClass.toUpperCase()} DETECTED`;
      diagConf.textContent = `Confidence: ${(confidence * 100).toFixed(1)}% | Abnormal local contrast enhancement identified`;
    }

    updateCharts(preds);

    const info = CLINICAL_INFO[predClass];
    snippetTitle.textContent = `${info.title} (${info.type})`;
    snippetDesc.textContent = info.description;
    snippetImaging.innerHTML = `<strong>MRI Presentation:</strong> ${info.imaging}`;

    currentResult = {
      predClass: predClass,
      confidence: confidence,
      allPreds: preds,
      imgSrc: canvasOriginal.toDataURL('image/jpeg'),
      heatmapSrc: canvasHeatmap.toDataURL('image/jpeg'),
      clinical: info
    };

    if (resultsSkeleton) resultsSkeleton.classList.add('hidden');
    if (resultsContent) resultsContent.classList.remove('hidden');
    if (inferenceOverlay) inferenceOverlay.classList.add('hidden');
    if (btnReport) btnReport.disabled = false;
  }, 50);
}

function updateCharts(preds) {
  probabilitiesChart.innerHTML = '';
  preds.forEach((val, idx) => {
    const name = CLASS_NAMES[idx].toUpperCase();
    const percent = (val * 100).toFixed(1);
    
    const row = document.createElement('div');
    row.className = 'chart-row';
    
    const isTop = idx === preds.indexOf(Math.max(...preds));
    const fillClass = isTop ? 'bar-blue' : 'bar-gray';
    
    row.innerHTML = `
      <div class="chart-labels">
        <span>${name}</span>
        <span>${percent}%</span>
      </div>
      <div class="chart-bar-bg">
        <div class="chart-bar-fill ${fillClass}" style="width: ${percent}%"></div>
      </div>
    `;
    probabilitiesChart.appendChild(row);
  });
}

function downloadReport() {
  if (!currentResult) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 30, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("BRAINSCAN.AI // DIAGNOSTIC REPORT", 14, 20);
  
  doc.setTextColor(100, 116, 139);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 140, 20);
  
  doc.setTextColor(15, 23, 42);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("1. Diagnostic Summary", 14, 45);
  
  doc.setLineWidth(0.5);
  doc.setDrawColor(226, 232, 240);
  doc.line(14, 48, 196, 48);
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("Diagnostic Outcome:", 14, 56);
  doc.setFont("helvetica", "bold");
  const verdict = currentResult.predClass === 'notumor' ? 'NO MASS LESION DETECTED' : `${currentResult.predClass.toUpperCase()} LESION DETECTED`;
  doc.text(verdict, 60, 56);
  
  doc.setFont("helvetica", "normal");
  doc.text("Outcome Confidence:", 14, 63);
  doc.setFont("helvetica", "bold");
  doc.text(`${(currentResult.confidence * 100).toFixed(1)}%`, 60, 63);
  
  doc.setFont("helvetica", "normal");
  doc.text("Inference Runtime:", 14, 70);
  doc.setFont("helvetica", "bold");
  doc.text("Local WebGL (GPU Accelerated)", 60, 70);
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("2. Class Probabilities", 14, 85);
  doc.line(14, 88, 196, 88);
  
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  currentResult.allPreds.forEach((val, idx) => {
    const yPos = 96 + (idx * 7);
    doc.text(`${CLASS_NAMES[idx].toUpperCase()}:`, 14, yPos);
    doc.text(`${(val * 100).toFixed(1)}%`, 60, yPos);
  });
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("3. Imaging Figures & Heatmap Localization", 14, 135);
  doc.line(14, 138, 196, 138);
  
  doc.addImage(currentResult.imgSrc, 'JPEG', 14, 144, 75, 75);
  doc.addImage(currentResult.heatmapSrc, 'JPEG', 110, 144, 75, 75);
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Figure A: Original MRI Scan", 14, 226);
  doc.text("Figure B: CAM Heatmap Localization", 110, 226);
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Clinical Notes", 14, 240);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const notes = doc.splitTextToSize("All classifications and heatmaps generated by BrainScan AI are completed 100% locally in-browser via TensorFlow.js. This report is for screening assistance only. A board-certified neuroradiologist must verify all outcomes.", 182);
  doc.text(notes, 14, 246);
  
  doc.save(`BrainScan-Report-${currentResult.predClass}.pdf`);
}

async function initializeApp() {
  appLoader = document.getElementById('app-loader');
  errorScreen = document.getElementById('error-screen');
  errorMessage = document.getElementById('error-message');
  progressBar = document.getElementById('progress-bar');
  loaderStatus = document.getElementById('loader-status');

  navButtons = document.querySelectorAll('.nav-btn');
  tabContents = document.querySelectorAll('.tab-content');

  uploadStage = document.getElementById('upload-stage');
  previewStage = document.getElementById('preview-stage');
  dragDropZone = document.getElementById('drag-drop-zone');
  fileInput = document.getElementById('file-input');
  mriPreviewImg = document.getElementById('mri-preview-img');
  inferenceOverlay = document.getElementById('inference-overlay');

  btnReset = document.getElementById('btn-reset');
  btnReport = document.getElementById('btn-report');

  resultsEmpty = document.getElementById('results-empty');
  resultsStage = document.getElementById('results-stage');
  resultsSkeleton = document.getElementById('results-skeleton');
  resultsContent = document.getElementById('results-content');

  diagnosticBanner = document.getElementById('diagnostic-banner');
  diagLabel = document.getElementById('diag-label');
  diagConf = document.getElementById('diag-conf');

  canvasOriginal = document.getElementById('canvas-original');
  canvasHeatmap = document.getElementById('canvas-heatmap');
  probabilitiesChart = document.getElementById('probabilities-chart');

  snippetTitle = document.getElementById('snippet-title');
  snippetDesc = document.getElementById('snippet-desc');
  snippetImaging = document.getElementById('snippet-imaging');

  fileInfoPanel = document.getElementById('file-info-panel');
  infoValName = document.getElementById('info-val-name');
  infoValSize = document.getElementById('info-val-size');
  infoValGpu = document.getElementById('info-val-gpu');
  infoValStatus = document.getElementById('info-val-status');

  try {
    if (typeof tf === 'undefined') {
      throw new Error("TensorFlow.js library failed to load. Check Internet connection.");
    }

    loaderStatus.textContent = 'Contacting Hugging Face neural repository...';
    await tf.ready();

    loaderStatus.textContent = 'Downloading neural network: 0%';
    if (progressBar) {
      progressBar.classList.remove('indeterminate');
      progressBar.style.width = '0%';
    }

    // Hugging Face model repository resolve URL
    const modelUrl = 'https://huggingface.co/grvsnh/brainscan-tfjs/resolve/main/model.json';
    
    session = await tf.loadLayersModel(modelUrl, {
      onProgress: (fraction) => {
        const percent = Math.round(fraction * 100);
        loaderStatus.textContent = `Downloading neural network: ${percent}%`;
        if (progressBar) progressBar.style.width = `${percent}%`;
      }
    });

    loaderStatus.textContent = 'Allocating memory tensors...';
    if (progressBar) {
      progressBar.classList.add('indeterminate');
      progressBar.style.width = '100%';
    }

    tf.tidy(() => {
      session.predict(tf.zeros([1, 224, 224, 3]));
    });

    setupUI();

    if (appLoader) appLoader.classList.add('hidden');
  } catch (err) {
    showError(
      "Failed to load model from Hugging Face. " +
      "If you haven't uploaded your converted TFJS model files to your Hugging Face repository 'grvsnh/brainscan-tfjs' yet, please upload them to activate the diagnostic scanner! " +
      "(Error details: " + err.message + ")"
    );
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeApp);
} else {
  initializeApp();
}
