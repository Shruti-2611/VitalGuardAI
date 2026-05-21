from transformers import pipeline

MODEL_NAME = "microsoft/BioGPT"

chatbot = pipeline(
    "text-generation",
    model=MODEL_NAME,
    max_new_tokens=200
)


def generate_medical_response(prompt):
    response = chatbot(prompt)
    return response[0]["generated_text"]