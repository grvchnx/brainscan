# BrainScan // In-Browser AI Brain Tumor Detection

BrainScan is a client-side clinical AI web app that detects brain tumors and renders visual Grad-CAM heatmaps **100% locally inside the web browser**.

By executing the deep learning model directly on the client using **TensorFlow.js (WebGL GPU)** and streaming the weight binary shards from your **Hugging Face Hub repository**, BrainScan guarantees data privacy, zero lag, and free static hosting.

- **Live Model & Data Card**: [grvsnh/brainscan-tfjs](https://huggingface.co/grvsnh/brainscan-tfjs/tree/main)
- **GitHub Repository**: [github.com/grvchnx/brainscan](https://github.com/grvchnx/brainscan)

---

## Technical Architecture

- **Engine**: [TensorFlow.js](https://js.tensorflow.org) client-side layers API.
- **Model**: DenseNet121 trained on T1/T2 Brain MRI slices.
- **Classes**: `glioma`, `meningioma`, `notumor` (Healthy), `pituitary`.
- **Interpretability**: Real-time mathematical Grad-CAM backpropagated to the last 4D convolutional layer (`relu`).
- **Caching**: IndexedDB caching preserves weights locally after the first download.

---

## File Structure

```
├── app.js        # Core logic: TFJS loading, preprocessing, Grad-CAM, PDF report
├── index.html    # Clean modern HTML UI and CDNs
├── style.css     # Clean light-theme stylesheet
├── LICENSE       # MIT License file
├── samples/      # Base MRI samples for instant testing
└── assets/       # App screenshots & promotional assets
```

---

## How to Run Locally

Because the browser loads weight shards asynchronously, local filesystem security policies (CORS) require running a simple static web server:

```bash
# Using Python
python -m http.server 8080

# Using Node (npx)
npx serve
```

Open `http://localhost:8080` in your web browser.

---
