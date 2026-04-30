"""
Run once to import movies.json into MongoDB Atlas.
Usage: python import_movies.py
"""
import json, os, sys
from pathlib import Path
from pymongo import MongoClient, UpdateOne
import certifi
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI")
if not MONGO_URI:
    sys.exit("MONGO_URI not set in .env")

print("Connecting to Atlas...")
try:
    client = MongoClient(MONGO_URI, tlsCAFile=certifi.where(), serverSelectionTimeoutMS=10000)
    client.admin.command("ping")
    print("Connected.")
except Exception as e:
    sys.exit(f"Connection failed: {e}")

db = client["movie_api"]
collection = db["movies"]

movies_path = Path(__file__).parent / "movies.json"
movies = json.loads(movies_path.read_text(encoding="utf-8"))

for m in movies:
    m.pop("Unnamed: 0", None)

print(f"Importing {len(movies)} movies (upsert by title — safe to re-run)...")
ops = [
    UpdateOne({"title": m["title"]}, {"$setOnInsert": m}, upsert=True)
    for m in movies
]

result = collection.bulk_write(ops, ordered=False)
print(f"Done. Inserted: {result.upserted_count}  Already existed: {result.matched_count}")
print("All movies now have MongoDB _id fields — reviews and ratings will work.")
