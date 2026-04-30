from collections import Counter
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from pymongo import MongoClient
from pymongo.errors import PyMongoError
from bson import ObjectId
from dotenv import load_dotenv
import os
import json
from pathlib import Path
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
BASE_DIR = Path(__file__).resolve().parents[2]
LOCAL_MOVIES_PATH = BASE_DIR / "movies.json"


def load_local_movies():
    try:
        with LOCAL_MOVIES_PATH.open("r", encoding="utf-8") as handle:
            return json.load(handle)
    except Exception:
        return []


LOCAL_MOVIES = load_local_movies()

movie_bp = Blueprint('movie', __name__)

def serialize(doc):
    if isinstance(doc, list):
        return [serialize(d) for d in doc]
    if isinstance(doc, dict):
        return {k: str(v) if isinstance(v, ObjectId) else serialize(v) for k, v in doc.items()}
    return doc


def matches_movie_filters(movie, genre=None, year=None, title=None, language=None):
    if genre and genre not in movie.get("genres", []):
        return False
    if year and not str(movie.get("release_date", "")).startswith(year):
        return False
    if title and title.lower() not in str(movie.get("title", "")).lower():
        return False
    if language and movie.get("original_language") != language:
        return False
    return True


def local_movie_query(page, per_page, genre=None, year=None, title=None, language=None):
    filtered = [
        movie for movie in LOCAL_MOVIES
        if matches_movie_filters(movie, genre, year, title, language)
    ]
    filtered.sort(key=lambda movie: float(movie.get("popularity", 0) or 0), reverse=True)
    skip = (page - 1) * per_page
    return filtered[skip:skip + per_page], len(filtered)


def local_movie_stats():
    total_movies = len(LOCAL_MOVIES)
    votes = [float(movie.get("vote_average", 0) or 0) for movie in LOCAL_MOVIES if movie.get("vote_average") is not None]
    overall_avg_vote = round(sum(votes) / len(votes), 2) if votes else None

    top_movies = sorted(
        LOCAL_MOVIES,
        key=lambda movie: float(movie.get("popularity", 0) or 0),
        reverse=True,
    )[:5]

    genre_counts = Counter()
    language_counts = Counter()
    for movie in LOCAL_MOVIES:
        for genre in movie.get("genres", []) or []:
            genre_counts[genre] += 1
        if movie.get("original_language"):
            language_counts[movie["original_language"]] += 1

    return {
        "total_movies": total_movies,
        "overall_avg_vote": overall_avg_vote,
        "top_5_by_popularity": top_movies,
        "movies_by_genre": [
            {"_id": genre, "movie_count": count, "avg_vote": None, "avg_popularity": None}
            for genre, count in genre_counts.most_common()
        ],
        "movies_by_language": [
            {"_id": language, "count": count}
            for language, count in language_counts.most_common()
        ],
    }

@movie_bp.route('/movies', methods=['GET'])
def get_movies():
    page = int(request.args.get('page', 1))
    per_page = int(request.args.get('per_page', 20))
    genre = request.args.get('genre')
    year = request.args.get('year')
    title = request.args.get('title')
    language = request.args.get('language')

    try:
        skip = (page - 1) * per_page
        query = {}
        if genre:
            query["genres"] = genre
        if year:
            query["release_date"] = {"$regex": f"^{year}"}
        if title:
            query["title"] = {"$regex": title, "$options": "i"}
        if language:
            query["original_language"] = language

        movies = list(db.movies.find(query).sort("popularity", -1).skip(skip).limit(per_page))
        total = db.movies.count_documents(query)
        movies = serialize(movies)
    except PyMongoError:
        movies, total = local_movie_query(page, per_page, genre, year, title, language)

    return jsonify({
        "movies": movies,
        "total": total,
        "page": page,
        "per_page": per_page
    }), 200

@movie_bp.route('/movies/stats', methods=['GET'])
def get_movie_stats():
    try:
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

        payload = {
            "total_movies": total_movies,
            "overall_avg_vote": round(overall_avg_vote[0]["avg"], 2) if overall_avg_vote else None,
            "top_5_by_popularity": top_movies,
            "movies_by_genre": genre_stats,
            "movies_by_language": language_stats
        }
    except PyMongoError:
        payload = local_movie_stats()

    return jsonify(payload), 200

@movie_bp.route('/movies/search', methods=['GET'])
def search_movies():
    q = request.args.get('q', '')
    if not q or len(q) < 2:
        return jsonify([])
    try:
        results = list(db.movies.find(
            {"title": {"$regex": q, "$options": "i"}},
            {"title": 1, "_id": 0}
        ).limit(8))
        titles = [r["title"] for r in results]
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
    except PyMongoError:
        titles = [
            movie["title"]
            for movie in LOCAL_MOVIES
            if q.lower() in str(movie.get("title", "")).lower()
        ]
    return jsonify(titles[:8])

@movie_bp.route('/movies/<title>', methods=['GET'])
def get_movie(title):
    try:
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
    except PyMongoError:
        movie = next((m for m in LOCAL_MOVIES if m.get("title") == title), None)
        if not movie:
            return jsonify({"error": "Movie not found"}), 404
        avg_rating = None

    return jsonify({
        "movie": movie,
        "average_user_rating": round(avg_rating, 2) if avg_rating else "No ratings yet"
    }), 200


@movie_bp.route('/movies/by-decade', methods=['GET'])
def get_movies_by_decade():
    try:
        pipeline = [
            {"$match": {"release_date": {"$regex": r"^\d{4}"}}},
            {"$project": {
                "decade": {
                    "$concat": [
                        {"$toString": {
                            "$multiply": [
                                {"$floor": {"$divide": [{"$toInt": {"$substr": ["$release_date", 0, 4]}}, 10]}},
                                10
                            ]
                        }},
                        "s"
                    ]
                }
            }},
            {"$group": {"_id": "$decade", "count": {"$sum": 1}}},
            {"$sort": {"_id": 1}}
        ]
        results = list(db.movies.aggregate(pipeline))
        payload = [{"decade": r["_id"], "count": r["count"]} for r in results]
    except PyMongoError:
        decade_counts = Counter()
        for movie in LOCAL_MOVIES:
            release_date = str(movie.get("release_date", ""))
            if release_date[:4].isdigit():
                decade = f'{int(release_date[:4]) // 10 * 10}s'
                decade_counts[decade] += 1
        payload = [{"decade": decade, "count": count} for decade, count in sorted(decade_counts.items())]

    return jsonify(payload), 200


if __name__ == "__main__":
    print("movie blueprint loaded. import it into a Flask app or run \"python -m blueprint.movie.movie\".")


