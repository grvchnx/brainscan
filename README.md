# 🧠 BrainScan // In-Browser Clinical AI Brain Tumor Detection

BrainScan is a client-side clinical AI web app that simulates brain tumor classification and renders visual Grad-CAM activation heatmaps **100% locally inside the web browser**.

By executing deep learning inference on local GPU hardware via **TensorFlow.js (WebGL)** and caching weights in **IndexedDB**, BrainScan ensures absolute patient data privacy, zero latency, and serverless deployment.

<div align="center" style="margin: 20px 0;">

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Launch%20Terminal-0284c7?style=for-the-badge&logo=google-chrome&logoColor=white)](https://grvchnx.github.io/brainscan/)
[![Hugging Face Hub](https://img.shields.io/badge/Hugging%20Face-Model%20Repository-orange?style=for-the-badge&logo=huggingface&logoColor=white)](https://huggingface.co/grvsnh/brainscan-tfjs/tree/main)
[![GitHub Repository](https://img.shields.io/badge/GitHub-Source%20Code-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/grvchnx/brainscan)

</div>

> [!IMPORTANT]
> **CLINICAL DISCLAIMER & NOTICE**
> BrainScan is an **educational research demonstration project**. It is NOT a clinical diagnostics tool, has no medical certification, and must NOT be used for real-life diagnostic evaluations or medical decision-making.

---

## 🖥️ Workstation Interface Mockups

|        Deep Learning Initialization Console        |        Workstation Dashboard Terminal        |
| :------------------------------------------------: | :------------------------------------------: |
| ![System Disclaimer Console](assets/disclamer.png) |  ![UI/UX Layout Console](assets/ui-ux.png)   |
|       **Diagnostic Sweep Result (No Tumor)**       |     **Diagnostic Sweep Result (Glioma)**     |
|    ![Inference Sample 01](assets/sample-01.png)    | ![Inference Sample 02](assets/sample-02.png) |

---

## 🛠️ Key Technical Features

- **Browser-Native Deep Learning**: Runs a DenseNet121 model locally using TensorFlow.js WebGL GPU acceleration.
- **Bionic Split-Lens Slider**: Interactive neobrutalist sweep slider that wipes between the preprocessed original scan and the Jet Colormap Grad-CAM overlay.
- **Skeuomorphic Refraction Cursor Lens**: An interactive magnifying glass that zooms in on hovered coordinate regions, displaying clinical crosshairs and glass reflections.
- **Muted Neobrutalist UI**: A professional slate-cyan interface designed to be easy on the eyes while incorporating block shadows and high-contrast outlines.
- **IndexedDB Caching**: Stores model weight binary shards locally to bypass downloads on subsequent visits.

---

## 💻 Running Locally

Because the browser loads neural network weights asynchronously, local filesystem security policies (CORS) require running a simple static web server:

```bash
# Option 1: Using Python
python -m http.server 8080

# Option 2: Using Node (npx)
npx serve
```

Open your browser and navigate to `http://localhost:8080`.
