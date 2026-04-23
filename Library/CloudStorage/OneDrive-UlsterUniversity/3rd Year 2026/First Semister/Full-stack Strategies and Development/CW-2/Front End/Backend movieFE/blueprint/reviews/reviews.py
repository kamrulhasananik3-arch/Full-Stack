from flask import Blueprint, jsonify, request, make_response
from flask_jwt_extended import jwt_required, get_jwt_identity, verify_jwt_in_request
from pymongo import MongoClient
from bson import ObjectId
from dotenv import load_dotenv
import os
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

reviews_bp = Blueprint('reviews', __name__)

def serialize(doc):
    if isinstance(doc, list):
        return [serialize(d) for d in doc]
    if isinstance(doc, dict):
        return {k: str(v) if isinstance(v, ObjectId) else serialize(v) for k, v in doc.items()}
    return doc

@reviews_bp.route('/api/movies/<string:movie_id>/review', methods=['GET'])
def get_all_reviews(movie_id):
    try:
        movie = db.movies.find_one({"_id": ObjectId(movie_id)}, {"reviews": 1, "_id": 0})

        if not movie or "reviews" not in movie:
            return make_response(jsonify({"error": "No reviews found"}), 404)

        data_to_return = serialize(movie["reviews"])
        return make_response(jsonify(data_to_return), 200)
    except Exception:
        return make_response(jsonify({"error": "Invalid movie ID"}), 400)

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
        movie = db.movies.find_one({"_id": ObjectId(movie_id)})
        if not movie:
            return make_response(jsonify({"error": "No Movie ID found"}), 404)
    except Exception:
        return make_response(jsonify({"error": "Invalid movie ID format"}), 400)

    new_review = {
        "_id": ObjectId(),
        "username": data["username"],
        "review": data["review"],
        "star": star_rating
    }

    db.movies.update_one(
        {"_id": ObjectId(movie_id)},
        {"$push": {"reviews": new_review}}
    )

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
        result = db.movies.update_one(
            {"_id": ObjectId(movie_id)},
            {"$set": {
                "reviews.$[r].review": data["review"],
                "reviews.$[r].star": star_rating
            }},
            array_filters=[{"r._id": ObjectId(review_id)}]
        )
        if result.modified_count == 0:
            return make_response(jsonify({"error": "Review not found"}), 404)
        return make_response(jsonify({"message": "Review updated successfully"}), 200)
    except Exception as e:
        return make_response(jsonify({"error": str(e)}), 400)

@reviews_bp.route('/api/movies/<string:movie_id>/review/<string:review_id>', methods=['DELETE'])
@jwt_required()
def delete_review(movie_id, review_id):
    current_user = get_jwt_identity()
    try:
        movie = db.movies.find_one({"_id": ObjectId(movie_id)})
        if not movie:
            return make_response(jsonify({"error": "Movie not found"}), 404)
        review = next(
            (r for r in movie.get("reviews", []) if str(r.get("_id")) == review_id),
            None
        )
        if not review:
            return make_response(jsonify({"error": "Review not found"}), 404)
        if review.get("username") != current_user:
            return make_response(jsonify({"error": "Unauthorised"}), 403)
        db.movies.update_one(
            {"_id": ObjectId(movie_id)},
            {"$pull": {"reviews": {"_id": ObjectId(review_id)}}}
        )
        return make_response(jsonify({"message": "Review deleted"}), 200)
    except Exception as e:
        return make_response(jsonify({"error": str(e)}), 400)

@reviews_bp.route('/ratings', methods=['POST'])
@jwt_required()
def add_rating():
    current_user = get_jwt_identity()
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
@jwt_required()
def delete_rating(rating_id):
    current_user = get_jwt_identity()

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
    movies = list(db.movies.find(
        {"reviews.username": username},
        {"title": 1, "reviews": 1, "_id": 1}
    ))

    result = []
    for movie in movies:
        user_reviews = [r for r in movie.get("reviews", []) if r.get("username") == username]
        result.append({
            "movie_id": str(movie["_id"]),
            "title": movie["title"],
            "reviews": serialize(user_reviews)
        })

    return jsonify(result), 200

if __name__ == "__main__":
    print("reviews blueprint loaded. import it into a Flask app or run \"python -m blueprint.reviews.reviews\".")