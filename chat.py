import json
import pickle
import random
from datetime import datetime

# load files
model = pickle.load(open("model.pkl", "rb"))
 vectorizer = TfidfVectorizer(ngram_range=(1,2))

with open("intents.json") as file:
    data = json.load(file)

def get_response(tag):
    for intent in data["intents"]:
        if intent["tag"] == tag:
            return random.choice(intent["responses"])

while True:
    user_input = input("You: ")

    if user_input.lower() == "quit":
        break

    # dynamic response
    if "time" in user_input.lower():
        print("Bot:", datetime.now().strftime("%H:%M:%S"))
        continue
   
    X = vectorizer.transform([user_input])
    tag = model.predict(X)[0]

    response = get_response(tag)
    print("Bot:", response)

    probs = model.predict_proba(X)
    confidence = max(probs[0])

    if confidence < 0.6:
        print("Bot: I didn't understand that")
    else:
        tag = model.predict(X)[0]
        response = get_response(tag)
        print("Bot:", response)
    
    user_name = ""

    if "my name is" in user_input.lower():
        user_name = user_input.split("is")[-1].strip()
        print(f"Bot: Nice to meet you {user_name}")
        continue

    if "what is my name" in user_input.lower():
        print(f"Bot: Your name is {user_name}")
        continue