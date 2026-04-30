from flask import Blueprint, jsonify, request, make_response
from pymongo import MongoClient
from bson import ObjectId
from dotenv import load_dotenv
import os
import jwt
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
reviews_collection = db.reviews

reviews_bp = Blueprint('reviews', __name__)


def serialize(doc):
    if isinstance(doc, list):
        return [serialize(d) for d in doc]
    if isinstance(doc, dict):
        return {k: str(v) if isinstance(v, ObjectId) else serialize(v) for k, v in doc.items()}
    return doc


def get_auth0_identity():
    """
    Decode the Auth0 Bearer token from the Authorization header and return
    the user's nickname (matching what is stored as review username).
    Returns None if the token is missing or cannot be decoded.
    """
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header[7:]
    try:
        payload = jwt.decode(token, options={"verify_signature": False}, algorithms=["RS256"])
        return payload.get("nickname") or payload.get("name") or payload.get("email") or payload.get("sub")
    except Exception:
        return None


@reviews_bp.route('/api/movies/<string:movie_id>/review', methods=['GET'])
def get_all_reviews(movie_id):
    try:
        movie_object_id = ObjectId(movie_id)
    except Exception:
        return make_response(jsonify({"error": "Invalid movie ID"}), 400)

    reviews = list(
        reviews_collection.find({"movie_id": movie_object_id}).sort("created_at", 1)
    )
    return make_response(jsonify(serialize(reviews)), 200)


@reviews_bp.route('/api/movies/<string:movie_id>/review', methods=['POST'])
def create_review(movie_id):
    data = request.get_json()

    if not data or not data.get("username") or not data.get("review") or not data.get("star"):
        return make_response(jsonify({"error": "username, review and star are required fields"}), 400)

    try:
        star_rating = int(data["star"])
        if star_rating < 1 or star_rating > 5:
            return make_response(jsonify({"error": "Star rating must be between 1 and 5"}), 400)
    except ValueError:
        return make_response(jsonify({"error": "Star rating should be only numbers"}), 400)

    try:
        movie_object_id = ObjectId(movie_id)
        movie = db.movies.find_one({"_id": movie_object_id})
        if not movie:
            return make_response(jsonify({"error": "No Movie ID found"}), 404)
    except Exception:
        return make_response(jsonify({"error": "Invalid movie ID format"}), 400)

    new_review = {
        "_id": ObjectId(),
        "movie_id": movie_object_id,
        "username": data["username"],
        "review": data["review"],
        "star": star_rating,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }

    reviews_collection.insert_one(new_review)

    return make_response(jsonify({"message": "Review created successfully", "review_id": str(new_review["_id"])}), 201)


@reviews_bp.route('/api/movies/<string:movie_id>/review/<string:review_id>', methods=['PUT'])
def edit_review(movie_id, review_id):
    data = request.get_json()

    if not data or not data.get("review") or not data.get("star"):
        return make_response(jsonify({"error": "review and star are required"}), 400)

    try:
        star_rating = int(data["star"])
        if star_rating < 1 or star_rating > 5:
            return make_response(jsonify({"error": "Star rating must be between 1 and 5"}), 400)
    except ValueError:
        return make_response(jsonify({"error": "Star rating must be a number"}), 400)

    try:
        movie_object_id = ObjectId(movie_id)
        review_object_id = ObjectId(review_id)
        result = reviews_collection.update_one(
            {"_id": review_object_id, "movie_id": movie_object_id},
            {"$set": {
                "review": data["review"],
                "star": star_rating,
                "updated_at": datetime.utcnow()
            }}
        )
        if result.matched_count == 0:
            return make_response(jsonify({"error": "Review not found"}), 404)
        return make_response(jsonify({"message": "Review updated successfully"}), 200)
    except Exception as e:
        return make_response(jsonify({"error": str(e)}), 400)


@reviews_bp.route('/api/movies/<string:movie_id>/review/<string:review_id>', methods=['DELETE'])
def delete_review(movie_id, review_id):
    current_user = get_auth0_identity()
    if not current_user:
        return make_response(jsonify({"error": "Unauthorised"}), 401)
    try:
        movie_object_id = ObjectId(movie_id)
        review_object_id = ObjectId(review_id)
        review = reviews_collection.find_one({"_id": review_object_id, "movie_id": movie_object_id})
        if not review:
            return make_response(jsonify({"error": "Review not found"}), 404)
        if review.get("username") != current_user:
            return make_response(jsonify({"error": "Unauthorised"}), 403)
        reviews_collection.delete_one({"_id": review_object_id})
        return make_response(jsonify({"message": "Review deleted"}), 200)
    except Exception as e:
        return make_response(jsonify({"error": str(e)}), 400)


@reviews_bp.route('/ratings', methods=['POST'])
def add_rating():
    current_user = get_auth0_identity()
    if not current_user:
        return jsonify({"error": "Unauthorised — sign in to rate"}), 401

    data = request.get_json()
    movie_id = data.get('movie_id')
    rating = data.get('rating')
    review_text = data.get('review_text', '')

    if not movie_id or not rating:
        return jsonify({"error": "movie_id and rating required"}), 400

    if not isinstance(rating, (int, float)) or not (1 <= int(rating) <= 10):
        return jsonify({"error": "Rating must be a number between 1 and 10"}), 400

    rating_doc = {
        "user_id": current_user,
        "movie_id": movie_id,
        "rating": int(rating),
        "review_text": review_text,
        "created_at": datetime.utcnow()
    }

    db.ratings.insert_one(rating_doc)
    return jsonify({"message": "Rating added"}), 201


@reviews_bp.route('/ratings/<string:rating_id>', methods=['DELETE'])
def delete_rating(rating_id):
    current_user = get_auth0_identity()
    if not current_user:
        return jsonify({"error": "Unauthorised"}), 401

    try:
        rating_obj_id = ObjectId(rating_id)
    except Exception:
        return jsonify({"error": "Invalid rating ID format"}), 400

    rating = db.ratings.find_one({"_id": rating_obj_id})

    if not rating:
        return jsonify({"error": "Rating not found"}), 404

    if rating["user_id"] != current_user:
        return jsonify({"error": "Unauthorised - you can only delete your own ratings"}), 403

    db.ratings.delete_one({"_id": rating_obj_id})
    return jsonify({"message": "Rating deleted successfully"}), 200


@reviews_bp.route('/api/reviews/user/<string:username>', methods=['GET'])
def get_reviews_by_user(username):
    reviews = list(reviews_collection.find({"username": username}).sort("created_at", 1))

    if not reviews:
        return jsonify([]), 200

    movie_ids = {review.get("movie_id") for review in reviews if review.get("movie_id")}
    movies = {
        movie["_id"]: movie["title"]
        for movie in db.movies.find({"_id": {"$in": list(movie_ids)}}, {"title": 1})
    }

    grouped_reviews = {}
    for review in reviews:
        movie_id = review.get("movie_id")
        grouped_reviews.setdefault(movie_id, []).append(review)

    result = []
    for movie_id, user_reviews in grouped_reviews.items():
        result.append({
            "movie_id": str(movie_id),
            "title": movies.get(movie_id, "Unknown title"),
            "reviews": serialize(user_reviews)
        })

    return jsonify(result), 200


if __name__ == "__main__":
    print("reviews blueprint loaded. import it into a Flask app or run \"python -m blueprint.reviews.reviews\".")
