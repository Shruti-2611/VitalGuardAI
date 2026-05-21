from flask import Blueprint, request, jsonify
from distilbert_model import predict_text

bert_bp = Blueprint('bert_bp', __name__)

@bert_bp.route('/predict', methods=['POST'])
def predict_route():

    data = request.json

    symptoms = data.get("symptoms", "")

    result = predict_text(symptoms)

    return jsonify(result)

