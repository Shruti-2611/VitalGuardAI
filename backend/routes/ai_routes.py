from flask import Blueprint, request, jsonify
from services.ai_service import generate_medical_response

ai_bp = Blueprint("ai", __name__)


@ai_bp.route("/ask-ai", methods=["POST"])
def ask_ai():
    data = request.json
    prompt = data.get("prompt")

    result = generate_medical_response(prompt)

    return jsonify({"response": result})