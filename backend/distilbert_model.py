import torch
from transformers import DistilBertTokenizer, DistilBertForSequenceClassification

MODEL_NAME = "distilbert-base-uncased-finetuned-sst-2-english"

tokenizer = DistilBertTokenizer.from_pretrained(MODEL_NAME)
model = DistilBertForSequenceClassification.from_pretrained(MODEL_NAME)

def predict_text(text):

    inputs = tokenizer(text, return_tensors="pt", truncation=True, padding=True)

    with torch.no_grad():
        outputs = model(**inputs)

    prediction = torch.nn.functional.softmax(outputs.logits, dim=-1)

    predicted_class = torch.argmax(prediction).item()

    labels = ["NEGATIVE", "POSITIVE"]

    confidence = prediction[0][predicted_class].item() * 100

    return {
        "prediction": labels[predicted_class],
        "confidence": round(confidence, 2)
    }









# from transformers import pipeline

# # Load DistilBERT sentiment/text classification pipeline
# classifier = pipeline(
#     "text-classification",
#     model="distilbert-base-uncased-finetuned-sst-2-english",
#     use_fast=False
# )

# def predict_text(text):
#     result = classifier(text)

#     label = result[0]['label']
#     score = result[0]['score']

#     return {
#         "prediction": result[0]["label"],
#         "confidence": round(result[0]["score"] * 100, 2)
#     }