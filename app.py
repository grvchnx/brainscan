from flask import Flask, render_template, request, jsonify, send_file
import numpy as np
from keras.models import load_model
from PIL import Image
import tensorflow as tf
import cv2
import base64
from reportlab.platypus import SimpleDocTemplate, Image as RLImage, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
import os

app = Flask(__name__)
model = None


def get_model():
    global model
    if model is None:
        model = load_model("model/brain_tumor_model.h5")
    return model


CLASS_NAMES = ["glioma", "meningioma", "notumor", "pituitary"]


def preprocess(img):
    img = img.resize((224, 224))
    img = np.array(img) / 255.0
    return np.expand_dims(img, axis=0)


def gradcam_overlay(img_array, original_img):
    m = get_model()
    last_conv = None

    for l in m.layers[::-1]:
        try:
            if len(l.output.shape) == 4:
                last_conv = l.name
                break
        except:
            continue

    grad_model = tf.keras.models.Model(
        m.input, [m.get_layer(last_conv).output, m.output]
    )

    with tf.GradientTape() as tape:
        conv, pred = grad_model(img_array)
        idx = tf.argmax(pred[0])
        loss = pred[:, idx]

    grads = tape.gradient(loss, conv)
    pooled = tf.reduce_mean(grads, axis=(0, 1, 2))

    conv = conv[0]
    heatmap = tf.reduce_sum(conv * pooled, axis=-1)

    heatmap = np.maximum(heatmap, 0) / (np.max(heatmap) + 1e-8)

    if hasattr(heatmap, "numpy"):
        heatmap = heatmap.numpy()

    heatmap = cv2.resize(heatmap, (224, 224))
    heatmap = np.uint8(255 * heatmap)
    heatmap = cv2.applyColorMap(heatmap, cv2.COLORMAP_JET)

    original = cv2.resize(np.array(original_img), (224, 224))
    return cv2.addWeighted(original, 0.6, heatmap, 0.4, 0)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    file = request.files["file"]
    img = Image.open(file).convert("RGB")

    processed = preprocess(img)
    preds = get_model().predict(processed)[0]

    overlay = gradcam_overlay(processed, img)

    cv2.imwrite("static/temp_heatmap.png", overlay)
    img.save("static/temp_mri.png")

    _, buf = cv2.imencode(".png", overlay)
    heatmap_b64 = base64.b64encode(buf).decode()

    idx = int(np.argmax(preds))
    sorted_idx = np.argsort(preds)[::-1]

    return jsonify(
        {
            "label": CLASS_NAMES[idx],
            "confidence": float(preds[idx] * 100),
            "top2": [
                (CLASS_NAMES[int(sorted_idx[0])], float(preds[sorted_idx[0]] * 100)),
                (CLASS_NAMES[int(sorted_idx[1])], float(preds[sorted_idx[1]] * 100)),
            ],
            "all_probs": preds.tolist(),
            "heatmap": heatmap_b64,
        }
    )


@app.route("/report", methods=["POST"])
def report():
    data = request.json

    doc = SimpleDocTemplate("report.pdf")
    styles = getSampleStyleSheet()

    content = []

    content.append(Paragraph(f"Prediction: {data['label']}", styles["Normal"]))
    content.append(Paragraph(f"Confidence: {data['confidence']}%", styles["Normal"]))
    content.append(Spacer(1, 10))

    content.append(RLImage("static/temp_mri.png", width=200, height=200))
    content.append(Spacer(1, 10))
    content.append(RLImage("static/temp_heatmap.png", width=200, height=200))

    doc.build(content)

    return send_file("report.pdf", as_attachment=True)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 10000)))
