from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from pymongo import MongoClient
from dotenv import load_dotenv
import os
import bcrypt
from datetime import datetime

load_dotenv()

import certifi

mongo_kwargs = {}
if os.getenv("MONGO_INSECURE"):
    mongo_kwargs["tlsAllowInvalidCertificates"] = True
else:
    mongo_kwargs["tlsCAFile"] = certifi.where()

client = MongoClient(os.getenv("MONGO_URI"), **mongo_kwargs)
db = client["movie_api"]

auth_bp = Blueprint('auth', __name__)

@auth_bp.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    if not username or not password:
        return jsonify({"error": "Username and password required"}), 400

    if db.users.find_one({"username": username}):
        return jsonify({"error": "Username already exists"}), 400

    hashed = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt())
    user = {
        "username": username,
        "password_hash": hashed.decode('utf-8'),
        "created_at": datetime.utcnow()
    }
    db.users.insert_one(user)

    return jsonify({"message": "User registered"}), 201

@auth_bp.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    user = db.users.find_one({"username": username})
    if not user:
        return jsonify({"error": "Invalid credentials"}), 401
    stored = user["password_hash"]
    try:
        valid = bcrypt.checkpw(password.encode('utf-8'), stored.encode('utf-8'))
    except Exception:
        valid = (stored == password)
    if not valid:
        return jsonify({"error": "Invalid credentials"}), 401

    access_token = create_access_token(identity=username)
    return jsonify({"access_token": access_token}), 200


if __name__ == "__main__":
    print("auth blueprint loaded. import it into a Flask app or run \"python -m blueprint.auth.auth\".")
