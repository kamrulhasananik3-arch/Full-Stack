import pandas as pd
import random

csv_file = "Popular_movies.csv"

try:
    df = pd.read_csv(csv_file)
    print("CSV loaded successfully. Number of rows:", len(df))
except Exception as e:
    print("Error loading CSV:", str(e))
    exit()

if df.columns[0].strip() == '':
    df = df.iloc[:, 1:]

genres_pool = ["Action", "Drama", "Comedy", "Sci-Fi", "Horror", "Adventure", "Fantasy", "Thriller", "Romance", "Animation"]
df['genres'] = df.apply(lambda row: random.sample(genres_pool, random.randint(1, 4)), axis=1)

output_file = "movies.json"
df.to_json(output_file, orient="records", indent=4)

print("Success!")
print(f"Created {output_file} with {len(df)} movies")
print("First movie example:")
print(df.iloc[0].to_dict())