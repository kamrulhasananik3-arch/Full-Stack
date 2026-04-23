from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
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

movie_bp = Blueprint('movie', __name__)

def serialize(doc):
    if isinstance(doc, list):
        return [serialize(d) for d in doc]
    if isinstance(doc, dict):
        return {k: str(v) if isinstance(v, ObjectId) else serialize(v) for k, v in doc.items()}
    return doc

@movie_bp.route('/movies', methods=['GET'])
def get_movies():
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 20))
    skip = (page - 1) * per_page

    query = {}
    if 'genre' in request.args:
        query["genres"] = request.args['genre']
    if 'year' in request.args:
        query["release_date"] = {"$regex": f"^{request.args['year']}"}
    if 'title' in request.args:
        query["title"] = {"$regex": request.args['title'], "$options": "i"}
    if 'language' in request.args:
        query["original_language"] = request.args['language']

    movies = list(db.movies.find(query).sort("popularity", -1).skip(skip).limit(per_page))
    total = db.movies.count_documents(query)
    movies = serialize(movies)

    return jsonify({
        "movies": movies,
        "total": total,
        "page": page,
        "per_page": per_page
    }), 200

@movie_bp.route('/movies/stats', methods=['GET'])
def get_movie_stats():
    genre_pipeline = [
        {"$unwind": "$genres"},
        {
            "$group": {
                "_id": "$genres",
                "movie_count": {"$sum": 1},
                "avg_vote": {"$avg": "$vote_average"},
                "avg_popularity": {"$avg": "$popularity"}
            }
        },
        {"$sort": {"movie_count": -1}}
    ]
    genre_stats = list(db.movies.aggregate(genre_pipeline))

    top_movies = list(
        db.movies.find({}, {"title": 1, "popularity": 1, "vote_average": 1, "_id": 0})
        .sort("popularity", -1)
        .limit(5)
    )

    language_pipeline = [
        {"$group": {"_id": "$original_language", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}}
    ]
    language_stats = list(db.movies.aggregate(language_pipeline))

    total_movies = db.movies.count_documents({})
    overall_avg_vote = list(db.movies.aggregate([
        {"$group": {"_id": None, "avg": {"$avg": "$vote_average"}}}
    ]))

    return jsonify({
        "total_movies": total_movies,
        "overall_avg_vote": round(overall_avg_vote[0]["avg"], 2) if overall_avg_vote else None,
        "top_5_by_popularity": top_movies,
        "movies_by_genre": genre_stats,
        "movies_by_language": language_stats
    }), 200

@movie_bp.route('/movies/search', methods=['GET'])
def search_movies():
    q = request.args.get('q', '')
    if not q or len(q) < 2:
        return jsonify([])
    # Exact substring match first
    results = list(db.movies.find(
        {"title": {"$regex": q, "$options": "i"}},
        {"title": 1, "_id": 0}
    ).limit(8))
    titles = [r["title"] for r in results]
    # Fuzzy fallback: use first 3 chars of each word so typos in middle/end still match
    # e.g. "balerina" -> "bal" -> matches "Ballerina"
    if len(titles) < 3:
        for word in q.split():
            if len(word) >= 3:
                prefix = word[:3]
                extra = list(db.movies.find(
                    {"title": {"$regex": prefix, "$options": "i"}},
                    {"title": 1, "_id": 0}
                ).limit(6))
                for r in extra:
                    if r["title"] not in titles:
                        titles.append(r["title"])
    return jsonify(titles[:8])

@movie_bp.route('/movies/<title>', methods=['GET'])
def get_movie(title):
    movie = db.movies.find_one({"title": title})
    if not movie:
        return jsonify({"error": "Movie not found"}), 404

    movie = serialize(movie)

    pipeline = [
        {"$match": {"movie_id": title}},
        {"$group": {"_id": None, "avg_rating": {"$avg": "$rating"}}}
    ]
    avg_result = list(db.ratings.aggregate(pipeline))
    avg_rating = avg_result[0]["avg_rating"] if avg_result else None

    return jsonify({
        "movie": movie,
        "average_user_rating": round(avg_rating, 2) if avg_rating else "No ratings yet"
    }), 200


if __name__ == "__main__":
    print("movie blueprint loaded. import it into a Flask app or run \"python -m blueprint.movie.movie\".")


