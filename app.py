import os
from flask import Flask, send_from_directory, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai
import json
from datetime import datetime
import uuid
from pymongo import MongoClient


# Load environment variables
load_dotenv()

app = Flask(__name__, static_folder='public', static_url_path='')
CORS(app)

# Initialize MongoDB
mongo_uri = os.environ.get("MONGO_URI")
if mongo_uri:
    try:
        mongo_client = MongoClient(mongo_uri)
        db = mongo_client.get_database("noor_clinic")
        bookings_collection = db.get_collection("bookings")
        print("Connected to MongoDB successfully.")
    except Exception as e:
        print(f"Error connecting to MongoDB: {e}")
        bookings_collection = None
else:
    print("MONGO_URI not found in environment variables. Bookings will not be saved.")
    bookings_collection = None

# Initialize Gemini Client
# The client automatically picks up GEMINI_API_KEY from the environment
try:
    client = genai.Client()
except Exception as e:
    print(f"Error initializing Gemini client: {e}")
    client = None

@app.route('/')
def serve_index():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/api/chat', methods=['POST'])
def chat():
    if not client:
        return jsonify({"error": "Gemini API client not initialized. Check your API key."}), 500

    data = request.json
    user_message = data.get('message', '')

    if not user_message:
        return jsonify({"error": "No message provided"}), 400

    system_prompt = """أنت مساعد ذكي ولطيف جداً لـ "عيادة نور الخير لطب الأسنان" والتجميل بإشراف الدكتور نور.
موقع العيادة: العراق، بغداد، البلديات، شارع الحشد.
رقم الواتساب للحجز والأسئلة: 07780034783.
ساعات العمل: يومياً من 4 مساءً حتى 10 مساءً.
الخدمات المتوفرة: استشارة عامة، حشوات وعلاج عصب، زراعة أسنان تركي وسويسري، تجميل (ابتسامة هوليود)، تقويم أسنان، وتبييض.
أجب باختصار وبطريقة ودية عن سؤال المريض، وإذا سأل عن الحجز وجهه لاستخدام نموذج الحجز أسفل الموقع أو زر الواتساب."""

    try:
        # Generate response using the new google-genai SDK
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=f"{system_prompt}\n\nسؤال المريض: {user_message}",
        )
        
        return jsonify({"reply": response.text})

    except Exception as e:
        print(f"Error making API call: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory(app.static_folder, path)


@app.route('/api/book', methods=['POST'])
def book():
    data = request.json
    if not data:
        return jsonify({"error": "No data provided"}), 400
    
    # Add a timestamp to the booking
    data['timestamp'] = datetime.now().isoformat()
    data['id'] = str(uuid.uuid4())
    
    if bookings_collection is not None:
        try:
            bookings_collection.insert_one(data)
        except Exception as e:
            print(f"MongoDB insert error: {e}")
            return jsonify({"error": "Failed to save booking to database"}), 500
    else:
        return jsonify({"error": "Database not configured. Add MONGO_URI to .env"}), 500
        
    return jsonify({"success": True, "message": "Booking received."})

@app.route('/api/bookings', methods=['GET'])
def get_bookings():
    password = request.args.get('password')
    # كلمة مرور بسيطة للدكتور للوصول إلى الحجوزات
    if password != 'noor2024':
        return jsonify({"error": "غير مصرح لك بالوصول"}), 401

    if bookings_collection is None:
        return jsonify([])
        
    try:
        # Find all, sort by timestamp descending (-1) to show newest first
        # We exclude the MongoDB specific '_id' field from the response
        cursor = bookings_collection.find({}, {'_id': False}).sort('timestamp', -1)
        bookings = list(cursor)
        return jsonify(bookings)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/bookings/<booking_id>', methods=['DELETE'])
def delete_booking(booking_id):
    password = request.headers.get('Authorization') or request.args.get('password')
    if password != 'noor2024':
        return jsonify({"error": "غير مصرح لك بالوصول"}), 401

    if bookings_collection is None:
        return jsonify({"error": "Database not configured"}), 500
        
    try:
        result = bookings_collection.delete_one({"$or": [{"id": booking_id}, {"timestamp": booking_id}]})
        
        if result.deleted_count == 0:
             return jsonify({"error": "Booking not found"}), 404
             
        return jsonify({"success": True, "message": "Booking deleted."})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
