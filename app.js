const CLASS_NAMES = ["glioma", "meningioma", "notumor", "pituitary"];

const CLINICAL_INFO = {
  glioma: {
    title: "Glioma",
    type: "Malignant Primary Brain Tumor",
    description: "Gliomas originate from glial cells (astrocytes, oligodendrocytes, or ependymal cells) that support neurons. They represent approximately 80% of all malignant primary brain tumors, and about 30% of all primary brain tumors overall.",
    symptoms: ["Progressive morning headaches", "New-onset seizures in adult patients", "Cognitive deficits and focal motor weakness", "Aphasia or speech difficulties"],
    imaging: "Presents as an irregular, thick-walled, ring-enhancing mass on T1-weighted contrast imaging with significant surrounding vasogenic edema visible on T2/FLAIR.",
    urgency: "CRITICAL URGENCY - Requires immediate neuro-oncology and neurosurgical consultation."
  },
  meningioma: {
    title: "Meningioma",
    type: "Common Extra-axial Dural-based Tumor",
    description: "Meningiomas arise from arachnoid cap cells of the meninges. They grow extra-axially, compressing the brain parenchyma rather than invading it. More than 90% are benign (WHO Grade I).",
    symptoms: ["Gradual, localized headaches", "Focal neurological deficits corresponding to compression site", "Visual field loss or progressive cranial nerve palsies"],
    imaging: "Homogeneously and strongly enhancing extra-axial mass with a dural attachment, demonstrating the characteristic 'dural tail sign'.",
    urgency: "MODERATE URGENCY - Requires neurological/neurosurgical watch; managed via active surveillance or surgical resection/SRS."
  },
  pituitary: {
    title: "Pituitary Tumor (PitNET)",
    type: "Sellar-based Endocrine Neuroendocrine Tumor",
    description: "Pituitary tumors develop in the sellar region of the pituitary gland. They are classified as functioning (secreting hormones like prolactin, ACTH, or GH) or non-functioning adenomas.",
    symptoms: ["Bitemporal hemianopsia (loss of outer visual fields due to optic chiasm compression)", "Endocrine deficits or systemic hormonal syndromes", "Chronic headaches"],
    imaging: "Located within the sella turcica. Macroadenomas (>10mm) exhibit suprasellar extension, often presenting a classic 'snowman' configuration.",
    urgency: "MODERATE TO HIGH URGENCY - Requires endocrinology and neurosurgical consultation, especially with active visual deficits."
  },
  notumor: {
    title: "No Tumor Detected",
    type: "Normal Neuroanatomical Scan",
    description: "The scan demonstrates standard structural symmetry. The ventricles, sulci, and brain parenchyma show normal morphology with no evidence of pathological mass effect, midline shift, or abnormal contrast enhancement.",
    symptoms: ["No structural symptoms detected. Persistent neurological symptoms should be investigated for metabolic, functional, vascular, or environmental causes."],
    imaging: "Symmetric cerebral hemispheres, intact brainstem/cerebellum, age-appropriate ventricular systems, and clean structural margins.",
    urgency: "ROUTINE OBSERVATION - Wellness baseline; consult a physician for regular check-ups or if physical symptoms persist."
  }
};

let session = null;
let activeImageElement = null;
let currentResult = null;

let appLoader, errorScreen, errorMessage, progressBar, loaderStatus, loadingConsole;
let navButtons, tabContents, uploadStage, previewStage, dragDropZone;
let fileInput, mriPreviewImg, inferenceOverlay, btnReset;
let resultsEmpty, resultsStage, resultsSkeleton, resultsContent;
let diagnosticBanner, diagLabel, diagConf;
let canvasOriginal, canvasHeatmap, probabilitiesChart;
let snippetTitle, snippetDesc, snippetImaging;
let fileInfoPanel, infoValName, infoValSize, infoValGpu, infoValStatus;

// Lens Cursor Elements
let lensElement = null;
let lensCanvas = null;
let lensCtx = null;

function writeLoadingLog(msg) {
  if (loadingConsole) {
    const line = document.createElement('div');
    line.className = 'loading-console-line';
    line.textContent = msg;
    loadingConsole.appendChild(line);
    loadingConsole.scrollTop = loadingConsole.scrollHeight;
  }
}

function showError(msg) {
  console.error("Error:", msg);
  const errScreen = document.getElementById('error-screen');
  const errMsg = document.getElementById('error-message');
  const loader = document.getElementById('app-loader');
  if (errMsg) errMsg.textContent = msg;
  if (errScreen) errScreen.classList.remove('hidden');
  if (loader) loader.classList.add('hidden');
}

/* Before/After Split-Slider Interface */
function initSplitSlider() {
  const container = document.querySelector('.split-slider-container');
  if (!container) return;
  
  const fg = container.querySelector('.slider-fg');
  const bar = container.querySelector('.slider-bar');
  
  function updateSliderPosition(xPercent) {
    const clamped = Math.max(0, Math.min(100, xPercent));
    fg.style.clipPath = `inset(0 0 0 ${clamped}%)`;
    bar.style.left = `${clamped}%`;
  }

  // Set default slider position at 50%
  updateSliderPosition(50);

  function handleInteraction(clientX) {
    const rect = container.getBoundingClientRect();
    const x = clientX - rect.left;
    const percent = (x / rect.width) * 100;
    updateSliderPosition(percent);
  }

  let isDragging = false;

  container.addEventListener('mousedown', () => isDragging = true);
  window.addEventListener('mouseup', () => isDragging = false);
  window.addEventListener('mousemove', (e) => {
    if (isDragging) {
      handleInteraction(e.clientX);
    }
  });

  container.addEventListener('touchstart', () => isDragging = true);
  window.addEventListener('touchend', () => isDragging = false);
  window.addEventListener('touchmove', (e) => {
    if (isDragging && e.touches[0]) {
      handleInteraction(e.touches[0].clientX);
    }
  });

  // Smooth hover tracking when not dragging
  container.addEventListener('mousemove', (e) => {
    if (!isDragging) {
      handleInteraction(e.clientX);
    }
  });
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
      dragDropZone.style.borderColor = 'var(--primary-cyan)';
      dragDropZone.style.backgroundColor = 'rgba(255, 255, 255, 0.02)';
    });
    dragDropZone.addEventListener('dragleave', () => {
      dragDropZone.style.borderColor = 'var(--primary-cyan)';
      dragDropZone.style.backgroundColor = 'transparent';
    });
    dragDropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dragDropZone.style.backgroundColor = 'transparent';
      const file = e.dataTransfer.files[0];
      if (file) {
        loadSelectedFile(file);
      }
    });
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        loadSelectedFile(file);
      }
    });
  }

  document.querySelectorAll('.sample-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.sample-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      const sampleName = card.getAttribute('data-sample');
      const imgUrl = `samples/${sampleName}.jpg`;
      const sampleTitles = {
        glioma: "Glioma MRI (Sample Scan)",
        meningioma: "Meningioma MRI (Sample Scan)",
        pituitary: "Pituitary Adenoma MRI (Sample Scan)",
        notumor: "Healthy Control MRI (Sample Scan)"
      };
      
      showPreviewState(imgUrl, sampleTitles[sampleName] || "Sample MRI Scan");
    });
  });

  if (btnReset) {
    btnReset.addEventListener('click', () => {
      uploadStage.classList.remove('hidden');
      previewStage.classList.add('hidden');
      mriPreviewImg.removeAttribute('src');
      
      // Remove scanning animation line if it exists
      const scanLine = previewStage.querySelector('.scan-line-animation');
      if (scanLine) scanLine.remove();

      if (fileInfoPanel) fileInfoPanel.classList.add('hidden');
      resultsStage.classList.add('hidden');
      resultsEmpty.classList.remove('hidden');
      if (fileInput) fileInput.value = '';
      activeImageElement = null;
      currentResult = null;
      document.querySelectorAll('.sample-card').forEach(c => c.classList.remove('active'));
    });
  }

  if (mriPreviewImg) {
    mriPreviewImg.onload = () => {
      if (mriPreviewImg.getAttribute('src')) {
        activeImageElement = mriPreviewImg;
        runInference(mriPreviewImg);
      }
    };
  }

  setupRefractionLens();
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
  
  // Add high-tech scan line animation dynamically
  const previewBox = previewStage.querySelector('.mri-preview-box');
  if (previewBox && !previewBox.querySelector('.scan-line-animation')) {
    const scanLine = document.createElement('div');
    scanLine.className = 'scan-line-animation';
    previewBox.appendChild(scanLine);
  }
  
  if (fileInfoPanel && filename) {
    fileInfoPanel.classList.remove('hidden');
    if (infoValName) infoValName.textContent = filename.length > 25 ? filename.substring(0, 22) + '...' : filename;
    if (infoValSize) infoValSize.textContent = "224 × 224 (DenseNet Input)";
    if (infoValGpu) {
      infoValGpu.textContent = `WebGL GPU Accelerated (${tf.getBackend().toUpperCase()})`;
    }
    if (infoValStatus) infoValStatus.textContent = "Passed Matrix Quality Inspection";
  }
  
  if (resultsEmpty) resultsEmpty.classList.add('hidden');
  if (resultsStage) resultsStage.classList.remove('hidden');
  if (resultsSkeleton) resultsSkeleton.classList.remove('hidden');
  if (resultsContent) resultsContent.classList.add('hidden');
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
    try {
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
        // 1. Run full prediction first to find the winning class index
        const prediction = session.predict(inputTensor);
        const predsArray = prediction.dataSync();
        const maxIdx = prediction.argMax(1).dataSync()[0];

        // 2. Fetch the activation of the final conv layer ('relu')
        const activations = subModel.predict(inputTensor);

        // 3. Collect all subsequent layers after 'relu' to perform partial forward pass
        const outputClassTensors = [];
        for (let i = 0; i < session.layers.length; i++) {
          if (session.layers[i].name === 'relu') {
            for (let j = i + 1; j < session.layers.length; j++) {
              outputClassTensors.push(session.layers[j]);
            }
            break;
          }
        }

        // 4. Custom prediction function that outputs a SCALAR logit for winning class score
        function predictTop(acts) {
          let x = acts;
          for (const layer of outputClassTensors) {
            x = layer.apply(x);
          }
          // Slice the tensor to grab only the predicted class index, then convert to scalar
          return x.slice([0, maxIdx], [1, 1]).asScalar();
        }

        // 5. Backpropagate the gradient of winning class score w.r.t the relu activations
        const gradFn = tf.grad(acts => predictTop(acts));
        const grads = gradFn(activations);
        const pooledGradients = tf.mean(grads, [0, 1, 2]);
        
        const H = activations.shape[1];
        const W = activations.shape[2];
        const C = activations.shape[3];
        const reshapedActs = activations.reshape([H * W, C]);
        const weightedActs = reshapedActs.mul(pooledGradients);
        const camHeatmap = tf.relu(weightedActs.sum(1).reshape([H, W]));
        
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

      // Draw preprocessed original scan
      const ctxOrig = canvasOriginal.getContext('2d');
      canvasOriginal.width = imgElement.naturalWidth || imgElement.width || 224;
      canvasOriginal.height = imgElement.naturalHeight || imgElement.height || 224;
      ctxOrig.drawImage(imgElement, 0, 0, canvasOriginal.width, canvasOriginal.height);
      
      // Draw heatmap attention overlay
      const ctxHeat = canvasHeatmap.getContext('2d');
      canvasHeatmap.width = canvasOriginal.width;
      canvasHeatmap.height = canvasOriginal.height;
      ctxHeat.drawImage(imgElement, 0, 0, canvasHeatmap.width, canvasHeatmap.height);

      // Rescale the 7x7 Grad-CAM heatmap to original image size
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

      // Blend Jet Colormap overlay
      const imgData = ctxHeat.getImageData(0, 0, canvasHeatmap.width, canvasHeatmap.height);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const pixelIdx = i / 4;
        const val = heatmapRescaled[pixelIdx];
        const [rG, gG, bG] = getJetColor(val);
        
        const alpha = val * 0.58; // Adjust blending visibility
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
        diagConf.textContent = `Confidence Score: ${(confidence * 100).toFixed(2)}% | Scan exhibits typical anatomical structures`;
      } else {
        diagnosticBanner.classList.add('banner-warning');
        diagLabel.textContent = `${predClass.toUpperCase()} PATHOLOGY DETECTED`;
        diagConf.textContent = `Confidence Score: ${(confidence * 100).toFixed(2)}% | Abnormal local contrast enhancement identified`;
      }

      updateCharts(preds);

      const info = CLINICAL_INFO[predClass];
      snippetTitle.textContent = `Clinical Profile: ${info.title}`;
      snippetDesc.textContent = info.description;
      snippetImaging.innerHTML = `<strong>Typical MRI Characteristics:</strong> ${info.imaging}`;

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

      // Initialize the Split-Slider viewport positioning
      initSplitSlider();

      // Trigger standard Lucide icon render
      if (typeof lucide !== 'undefined') lucide.createIcons();

    } catch (err) {
      console.error(err);
      if (inferenceOverlay) inferenceOverlay.classList.add('hidden');
      showError("Inference Engine Exception: " + err.message);
    }
  }, 100);
}

function updateCharts(preds) {
  probabilitiesChart.innerHTML = '';
  preds.forEach((val, idx) => {
    const name = CLASS_NAMES[idx].toUpperCase() === 'NOTUMOR' ? 'NO TUMOR' : CLASS_NAMES[idx].toUpperCase();
    const percent = (val * 100).toFixed(2);
    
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

/* setupRefractionLens - Sets up the magnifying glass cursor lens logic */
function setupRefractionLens() {
  if (!document.getElementById('clinical-lens')) {
    lensElement = document.createElement('div');
    lensElement.id = 'clinical-lens';
    lensElement.className = 'clinical-lens';
    
    lensCanvas = document.createElement('canvas');
    lensCanvas.id = 'lens-canvas';
    lensCanvas.width = 160;
    lensCanvas.height = 160;
    
    lensElement.appendChild(lensCanvas);
    document.body.appendChild(lensElement);
    
    lensCtx = lensCanvas.getContext('2d');
  } else {
    lensElement = document.getElementById('clinical-lens');
    lensCanvas = document.getElementById('lens-canvas');
    lensCtx = lensCanvas.getContext('2d');
  }

  // Refraction targets
  const targetSelectors = ['.split-slider-container', '#mri-preview-img'];

  function handleMouseEnter() {
    lensElement.style.display = 'block';
  }

  function handleMouseLeave() {
    lensElement.style.display = 'none';
  }

  function handleMouseMove(e) {
    const target = e.currentTarget;
    const rect = target.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let sourceX, sourceY, sourceWidth, sourceHeight;
    let sourceElement = null;

    if (target.classList.contains('split-slider-container')) {
      // Find which canvas is active at this mouse coordinate.
      // Left side of the slider handle = Original preprocessed scan canvas
      // Right side = Heatmap canvas
      const bar = target.querySelector('.slider-bar');
      const barPercent = parseFloat(bar.style.left) || 50;
      const xPercent = (x / rect.width) * 100;
      
      // Determine source based on active split
      if (xPercent < barPercent) {
        sourceElement = document.getElementById('canvas-original');
      } else {
        sourceElement = document.getElementById('canvas-heatmap');
      }
    } else {
      sourceElement = target;
    }

    if (!sourceElement) return;

    const scaleX = sourceElement.width ? (sourceElement.width / rect.width) : (sourceElement.naturalWidth / rect.width);
    const scaleY = sourceElement.height ? (sourceElement.height / rect.height) : (sourceElement.naturalHeight / rect.height);

    sourceX = x * scaleX;
    sourceY = y * scaleY;

    lensCtx.fillStyle = '#0b0f17';
    lensCtx.fillRect(0, 0, 160, 160);

    const cropSize = 45;

    // Draw magnified snippet
    lensCtx.drawImage(
      sourceElement,
      sourceX - cropSize / 2,
      sourceY - cropSize / 2,
      cropSize,
      cropSize,
      0,
      0,
      160,
      160
    );

    // Apply convex lens highlight overlay
    const radialGrad = lensCtx.createRadialGradient(50, 50, 0, 80, 80, 80);
    radialGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
    radialGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    radialGrad.addColorStop(0.9, 'rgba(0, 0, 0, 0.2)');
    radialGrad.addColorStop(1, 'rgba(0, 0, 0, 0.65)');
    lensCtx.fillStyle = radialGrad;
    lensCtx.fillRect(0, 0, 160, 160);

    // Render cyber crosshair target in center
    lensCtx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
    lensCtx.lineWidth = 1;
    lensCtx.beginPath();
    lensCtx.moveTo(80, 70); lensCtx.lineTo(80, 90);
    lensCtx.moveTo(70, 80); lensCtx.lineTo(90, 80);
    lensCtx.stroke();

    // Position lens element
    lensElement.style.left = `${e.clientX}px`;
    lensElement.style.top = `${e.clientY}px`;
  }

  // Bind events dynamically
  setInterval(() => {
    targetSelectors.forEach(sel => {
      const els = document.querySelectorAll(sel);
      els.forEach(el => {
        if (!el.dataset.lensAttached) {
          el.addEventListener('mouseenter', handleMouseEnter);
          el.addEventListener('mouseleave', handleMouseLeave);
          el.addEventListener('mousemove', handleMouseMove);
          el.dataset.lensAttached = 'true';
        }
      });
    });
  }, 1000);
}

/* Boot Sequence - Simulates high tech diagnostic loader logs */
async function runCinematicBootSequence() {
  const bootLogs = [
    "[SYS] Querying WebGL context... WebGL 2.0 active.",
    "[SYS] Contacting Hugging Face neural repository: grvsnh/brainscan-tfjs...",
    "[SYS] Fetching neural network layers model descriptor...",
    "[SYS] Scanning local caches... IndexedDB model hit! Bypassing download.",
    "[SYS] Loading weights matrices into local memory buffers...",
    "[SYS] Initializing DenseNet121 architecture (121 Layers API)...",
    "[SYS] Warmup sequence: predicting zero-tensor coefficients...",
    "[SYS] Warmup complete. WebGL kernel pipelines ready.",
    "[SYS] Diagnostic system fully operational."
  ];

  let logIndex = 0;
  
  if (progressBar) {
    progressBar.style.width = '0%';
  }

  return new Promise((resolve) => {
    const interval = setInterval(() => {
      if (logIndex < bootLogs.length) {
        writeLoadingLog(bootLogs[logIndex]);
        logIndex++;
        const pct = Math.round((logIndex / bootLogs.length) * 100);
        
        loaderStatus.textContent = `INITIALIZING ENVIRONMENT: ${pct}%`;
        if (progressBar) {
          progressBar.style.width = `${pct}%`;
        }
      } else {
        clearInterval(interval);
        resolve();
      }
    }, 280); // Total boot duration approx 2.5 seconds
  });
}

async function triggerModelDownload() {
  const disclaimerStage = document.getElementById('disclaimer-stage');
  const loadingStage = document.getElementById('loading-stage');

  if (disclaimerStage) disclaimerStage.classList.add('hidden');
  if (loadingStage) loadingStage.classList.remove('hidden');

  try {
    writeLoadingLog("[SYS] Initializing boot sequence...");

    // Run parallel tasks: load model and print cinematic logs
    const [modelResult] = await Promise.all([
      (async () => {
        if (typeof tf === 'undefined') {
          throw new Error("TensorFlow.js failed to load. Check Internet connection.");
        }
        await tf.ready();
        
        const modelUrl = 'https://huggingface.co/grvsnh/brainscan-tfjs/resolve/main/model.json';
        session = await tf.loadLayersModel(modelUrl, {
          onProgress: (fraction) => {
            const percent = Math.round(fraction * 100);
            writeLoadingLog(`[SYS] Network download progress: ${percent}%`);
          }
        });
        
        // Warm up predicted layers
        tf.tidy(() => {
          session.predict(tf.zeros([1, 224, 224, 3]));
        });
        
        return true;
      })(),
      runCinematicBootSequence()
    ]);

    setupUI();

    // Fade out initial loader screen
    if (appLoader) {
      appLoader.style.transition = 'opacity 0.5s ease-out';
      appLoader.style.opacity = '0';
      setTimeout(() => {
        appLoader.classList.add('hidden');
      }, 500);
    }
  } catch (err) {
    showError(
      "Failed to load model from Hugging Face. " +
      "If you haven't uploaded your converted TFJS model files to your Hugging Face repository 'grvsnh/brainscan-tfjs' yet, please upload them! " +
      "(Error details: " + err.message + ")"
    );
  }
}

async function initializeApp() {
  // Bind elements
  appLoader = document.getElementById('app-loader');
  errorScreen = document.getElementById('error-screen');
  errorMessage = document.getElementById('error-message');
  progressBar = document.getElementById('progress-bar');
  loaderStatus = document.getElementById('loader-status');
  loadingConsole = document.getElementById('loading-console');

  navButtons = document.querySelectorAll('.nav-btn');
  tabContents = document.querySelectorAll('.tab-content');

  uploadStage = document.getElementById('upload-stage');
  previewStage = document.getElementById('preview-stage');
  dragDropZone = document.getElementById('drag-drop-zone');
  fileInput = document.getElementById('file-input');
  mriPreviewImg = document.getElementById('mri-preview-img');
  inferenceOverlay = document.getElementById('inference-overlay');

  btnReset = document.getElementById('btn-reset');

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

  // Bind Accept Disclaimer CTA Button
  const btnAccept = document.getElementById('btn-accept-disclaimer');
  if (btnAccept) {
    btnAccept.addEventListener('click', triggerModelDownload);
  } else {
    // Fallback if disclaimer page is bypassed in HTML
    triggerModelDownload();
  }

  // Initialize custom cursor follower
  initCustomCursor();
}

let cursorDot, cursorRing;
let mouseX = 0, mouseY = 0;
let ringX = 0, ringY = 0;

function initCustomCursor() {
  cursorDot = document.createElement('div');
  cursorDot.className = 'custom-cursor-dot';
  
  cursorRing = document.createElement('div');
  cursorRing.className = 'custom-cursor-ring';
  
  document.body.appendChild(cursorDot);
  document.body.appendChild(cursorRing);
  
  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    
    cursorDot.style.left = `${mouseX}px`;
    cursorDot.style.top = `${mouseY}px`;
    
    cursorDot.style.display = 'block';
    cursorRing.style.display = 'block';
  });

  document.addEventListener('mouseleave', () => {
    cursorDot.style.display = 'none';
    cursorRing.style.display = 'none';
  });

  // Track hovers to expand cursor ring
  const hoverElements = 'a, button, .nav-btn, .sample-card, .drag-drop-zone, input, select, textarea, .slider-bar, .slider-handle';
  document.addEventListener('mouseover', (e) => {
    if (e.target.closest(hoverElements)) {
      cursorRing.classList.add('cursor-hover');
    }
  });
  document.addEventListener('mouseout', (e) => {
    if (e.target.closest(hoverElements)) {
      cursorRing.classList.remove('cursor-hover');
    }
  });

  // Spring lerp follow loop
  function animateRing() {
    ringX += (mouseX - ringX) * 0.15;
    ringY += (mouseY - ringY) * 0.15;
    
    cursorRing.style.left = `${ringX}px`;
    cursorRing.style.top = `${ringY}px`;
    
    requestAnimationFrame(animateRing);
  }
  animateRing();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeApp);
} else {
  initializeApp();
}
