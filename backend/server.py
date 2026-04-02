from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

EMERGENT_LLM_KEY = os.getenv('EMERGENT_LLM_KEY', '')

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ============ MODELS ============

class LoginRequest(BaseModel):
    email: str
    password: str

class LoginResponse(BaseModel):
    user_id: str
    name: str
    email: str
    token: str

class Preferences(BaseModel):
    user_id: str = ""
    budget_min: float = 10.0
    budget_max: float = 30.0
    dietary_restrictions: List[str] = []
    cuisine_preferences: List[str] = []
    deal_preferences: List[str] = []
    exploration_level: int = 50
    autonomy_mode: str = "one_tap"  # "auto" or "one_tap"
    schedule_days: List[str] = []
    schedule_times: Dict[str, str] = {}
    location_rules: List[Dict[str, str]] = []
    is_active: bool = True

class OrderItem(BaseModel):
    name: str
    price: float
    quantity: int = 1

class Order(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    restaurant_name: str
    restaurant_image: str = ""
    items: List[OrderItem] = []
    total: float
    status: str = "pending"  # pending, confirmed, preparing, delivering, delivered, cancelled
    eta_minutes: int = 30
    food_image: str = ""
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    confirmed_at: Optional[str] = None
    is_autonomous: bool = False

class OrderSuggestion(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    restaurant_name: str
    restaurant_image: str = ""
    food_name: str
    food_image: str = ""
    total: float
    eta_minutes: int = 30
    description: str = ""
    alternatives: List[Dict[str, Any]] = []
    status: str = "suggested"  # suggested, confirmed, dismissed
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ChatMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    role: str  # "user" or "assistant"
    content: str
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ChatRequest(BaseModel):
    user_id: str
    message: str
    session_id: Optional[str] = None

class Subscription(BaseModel):
    user_id: str
    tier: str = "free"  # "free", "basic", "premium"
    started_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    expires_at: Optional[str] = None

class SubscriptionUpdateRequest(BaseModel):
    tier: str  # "free", "basic", "premium"

SUBSCRIPTION_TIERS = {
    "free": {
        "name": "Free",
        "price": 0,
        "features": ["3 AI suggestions/day", "Basic food chat"],
        "daily_limit": 3,
    },
    "basic": {
        "name": "Ahead Basic",
        "price": 4.99,
        "features": ["Unlimited AI suggestions", "One-tap ordering", "Spending analytics", "Cuisine insights"],
        "daily_limit": 999,
    },
    "premium": {
        "name": "Ahead Premium",
        "price": 9.99,
        "features": ["Everything in Basic", "Autonomous ordering", "Priority delivery", "Advanced analytics", "Meal planning"],
        "daily_limit": 999,
    },
}

# ============ MOCK DATA ============

MOCK_RESTAURANTS = [
    {
        "name": "Chef Mo's Diner",
        "image": "https://images.pexels.com/photos/262978/pexels-photo-262978.jpeg?auto=compress&cs=tinysrgb&w=400",
        "cuisine": "American",
        "items": [
            {"name": "Classic Burger", "price": 14.99, "image": "https://images.pexels.com/photos/28893500/pexels-photo-28893500.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Grilled Chicken Sandwich", "price": 12.99, "image": "https://images.pexels.com/photos/1633578/pexels-photo-1633578.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Caesar Salad", "price": 10.99, "image": "https://images.pexels.com/photos/2097090/pexels-photo-2097090.jpeg?auto=compress&cs=tinysrgb&w=400"},
        ]
    },
    {
        "name": "Sakura Ramen House",
        "image": "https://images.pexels.com/photos/2347311/pexels-photo-2347311.jpeg?auto=compress&cs=tinysrgb&w=400",
        "cuisine": "Japanese",
        "items": [
            {"name": "Tonkotsu Ramen", "price": 16.99, "image": "https://images.pexels.com/photos/6646358/pexels-photo-6646358.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Chicken Katsu Curry", "price": 15.99, "image": "https://images.pexels.com/photos/2474661/pexels-photo-2474661.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Edamame", "price": 5.99, "image": "https://images.pexels.com/photos/3338497/pexels-photo-3338497.jpeg?auto=compress&cs=tinysrgb&w=400"},
        ]
    },
    {
        "name": "Bella Italia",
        "image": "https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=400",
        "cuisine": "Italian",
        "items": [
            {"name": "Margherita Pizza", "price": 13.99, "image": "https://images.pexels.com/photos/365459/pexels-photo-365459.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Pasta Carbonara", "price": 15.99, "image": "https://images.pexels.com/photos/1527603/pexels-photo-1527603.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Tiramisu", "price": 8.99, "image": "https://images.pexels.com/photos/6880219/pexels-photo-6880219.jpeg?auto=compress&cs=tinysrgb&w=400"},
        ]
    },
    {
        "name": "Spice Route",
        "image": "https://images.pexels.com/photos/2474658/pexels-photo-2474658.jpeg?auto=compress&cs=tinysrgb&w=400",
        "cuisine": "Indian",
        "items": [
            {"name": "Butter Chicken", "price": 14.99, "image": "https://images.pexels.com/photos/7625056/pexels-photo-7625056.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Vegetable Biryani", "price": 12.99, "image": "https://images.pexels.com/photos/12737656/pexels-photo-12737656.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Samosa (3 pcs)", "price": 6.99, "image": "https://images.pexels.com/photos/9609838/pexels-photo-9609838.jpeg?auto=compress&cs=tinysrgb&w=400"},
        ]
    },
    {
        "name": "Taco Fiesta",
        "image": "https://images.pexels.com/photos/4958641/pexels-photo-4958641.jpeg?auto=compress&cs=tinysrgb&w=400",
        "cuisine": "Mexican",
        "items": [
            {"name": "Burrito Bowl", "price": 13.49, "image": "https://images.pexels.com/photos/461198/pexels-photo-461198.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Street Tacos (3)", "price": 11.99, "image": "https://images.pexels.com/photos/2092507/pexels-photo-2092507.jpeg?auto=compress&cs=tinysrgb&w=400"},
            {"name": "Churros", "price": 5.99, "image": "https://images.pexels.com/photos/4553027/pexels-photo-4553027.jpeg?auto=compress&cs=tinysrgb&w=400"},
        ]
    },
]

# ============ AUTH ENDPOINTS ============

@api_router.post("/auth/login")
async def login(req: LoginRequest):
    """Mock DoorDash login"""
    # Check if user exists
    user = await db.users.find_one({"email": req.email}, {"_id": 0})
    if not user:
        # Create new user
        user = {
            "id": str(uuid.uuid4()),
            "name": req.email.split("@")[0].title(),
            "email": req.email,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(user)
        user.pop("_id", None)
        # Create default preferences
        prefs = Preferences(user_id=user["id"]).dict()
        await db.preferences.insert_one(prefs)
    return {
        "user_id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "token": f"mock-token-{user['id'][:8]}"
    }

# ============ PREFERENCES ENDPOINTS ============

@api_router.get("/preferences/{user_id}")
async def get_preferences(user_id: str):
    prefs = await db.preferences.find_one({"user_id": user_id}, {"_id": 0})
    if not prefs:
        prefs = Preferences(user_id=user_id).dict()
        await db.preferences.insert_one(prefs)
        prefs.pop("_id", None)
    return prefs

@api_router.put("/preferences/{user_id}")
async def update_preferences(user_id: str, prefs: Preferences):
    prefs.user_id = user_id
    prefs_dict = prefs.dict()
    await db.preferences.update_one(
        {"user_id": user_id},
        {"$set": prefs_dict},
        upsert=True
    )
    return {"status": "ok", "preferences": prefs_dict}

# ============ ORDERS ENDPOINTS ============

@api_router.get("/orders/{user_id}")
async def get_orders(user_id: str):
    orders = await db.orders.find({"user_id": user_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return orders

@api_router.get("/suggestions/{user_id}")
async def get_suggestions(user_id: str):
    suggestions = await db.suggestions.find(
        {"user_id": user_id, "status": "suggested"}, {"_id": 0}
    ).sort("created_at", -1).to_list(10)
    return suggestions

@api_router.post("/orders/generate/{user_id}")
async def generate_order(user_id: str):
    """AI agent generates an order suggestion based on user preferences"""
    prefs = await db.preferences.find_one({"user_id": user_id}, {"_id": 0})
    if not prefs:
        prefs = Preferences(user_id=user_id).dict()

    import random
    restaurant = random.choice(MOCK_RESTAURANTS)
    item = random.choice(restaurant["items"])

    delivery_fee = round(random.uniform(1.99, 4.99), 2)
    tax = round(item["price"] * 0.08, 2)
    total = round(item["price"] + delivery_fee + tax, 2)
    eta = random.randint(20, 45)

    # Generate alternatives
    alternatives = []
    other_restaurants = [r for r in MOCK_RESTAURANTS if r["name"] != restaurant["name"]]
    for alt_r in random.sample(other_restaurants, min(2, len(other_restaurants))):
        alt_item = random.choice(alt_r["items"])
        alt_total = round(alt_item["price"] + delivery_fee + tax, 2)
        alternatives.append({
            "restaurant_name": alt_r["name"],
            "food_name": alt_item["name"],
            "food_image": alt_item["image"],
            "total": alt_total,
            "eta_minutes": random.randint(20, 45),
        })

    suggestion = OrderSuggestion(
        user_id=user_id,
        restaurant_name=restaurant["name"],
        restaurant_image=restaurant["image"],
        food_name=item["name"],
        food_image=item["image"],
        total=total,
        eta_minutes=eta,
        description=f"{item['name']} from {restaurant['name']}",
        alternatives=alternatives,
    )

    suggestion_dict = suggestion.dict()
    await db.suggestions.insert_one(suggestion_dict)
    suggestion_dict.pop("_id", None)

    # If autonomous mode, auto-confirm
    if prefs.get("autonomy_mode") == "auto":
        order = Order(
            user_id=user_id,
            restaurant_name=restaurant["name"],
            restaurant_image=restaurant["image"],
            items=[OrderItem(name=item["name"], price=item["price"])],
            total=total,
            status="confirmed",
            eta_minutes=eta,
            food_image=item["image"],
            confirmed_at=datetime.now(timezone.utc).isoformat(),
            is_autonomous=True,
        )
        order_dict = order.dict()
        await db.orders.insert_one(order_dict)
        order_dict.pop("_id", None)
        suggestion_dict["status"] = "auto_confirmed"
        suggestion_dict["order"] = order_dict
        await db.suggestions.update_one({"id": suggestion.id}, {"$set": {"status": "auto_confirmed"}})

    return suggestion_dict

@api_router.post("/orders/confirm/{suggestion_id}")
async def confirm_order(suggestion_id: str):
    """Confirm a suggested order"""
    suggestion = await db.suggestions.find_one({"id": suggestion_id}, {"_id": 0})
    if not suggestion:
        raise HTTPException(status_code=404, detail="Suggestion not found")

    order = Order(
        user_id=suggestion["user_id"],
        restaurant_name=suggestion["restaurant_name"],
        restaurant_image=suggestion.get("restaurant_image", ""),
        items=[OrderItem(name=suggestion["food_name"], price=suggestion["total"])],
        total=suggestion["total"],
        status="confirmed",
        eta_minutes=suggestion["eta_minutes"],
        food_image=suggestion.get("food_image", ""),
        confirmed_at=datetime.now(timezone.utc).isoformat(),
    )
    order_dict = order.dict()
    await db.orders.insert_one(order_dict)
    order_dict.pop("_id", None)

    await db.suggestions.update_one({"id": suggestion_id}, {"$set": {"status": "confirmed"}})

    return order_dict

@api_router.post("/orders/dismiss/{suggestion_id}")
async def dismiss_suggestion(suggestion_id: str):
    """Dismiss a suggested order"""
    await db.suggestions.update_one({"id": suggestion_id}, {"$set": {"status": "dismissed"}})
    return {"status": "ok"}

# ============ CHAT ENDPOINTS ============

chat_sessions: Dict[str, LlmChat] = {}

@api_router.post("/chat")
async def chat(req: ChatRequest):
    session_id = req.session_id or f"chat-{req.user_id}"

    # Get or create chat session
    if session_id not in chat_sessions:
        prefs = await db.preferences.find_one({"user_id": req.user_id}, {"_id": 0})
        pref_context = ""
        if prefs:
            dietary = ", ".join(prefs.get("dietary_restrictions", [])) or "None"
            cuisines = ", ".join(prefs.get("cuisine_preferences", [])) or "Any"
            budget = f"${prefs.get('budget_min', 10)}-${prefs.get('budget_max', 30)}"
            pref_context = f"\nUser preferences: Budget {budget}, Dietary: {dietary}, Cuisines: {cuisines}"

        system_msg = f"""You are DoorDash Ahead, an AI food ordering assistant. You help users decide what to eat based on their preferences and mood. Be friendly, concise, and suggest specific dishes from restaurants. Keep responses short (2-3 sentences max).{pref_context}

Available restaurants: {', '.join(r['name'] + ' (' + r['cuisine'] + ')' for r in MOCK_RESTAURANTS)}"""

        chat_instance = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message=system_msg,
        )
        chat_instance.with_model("openai", "gpt-5.2")
        chat_sessions[session_id] = chat_instance

    # Save user message
    user_msg = ChatMessage(user_id=req.user_id, role="user", content=req.message)
    user_msg_dict = user_msg.dict()
    await db.chat_messages.insert_one(user_msg_dict)
    user_msg_dict.pop("_id", None)

    # Send to LLM
    try:
        response_text = await chat_sessions[session_id].send_message(
            UserMessage(text=req.message)
        )
    except Exception as e:
        logger.error(f"Chat error: {e}")
        response_text = "I'm having trouble connecting right now. Try again in a moment!"

    # Save assistant message
    assistant_msg = ChatMessage(user_id=req.user_id, role="assistant", content=response_text)
    assistant_msg_dict = assistant_msg.dict()
    await db.chat_messages.insert_one(assistant_msg_dict)
    assistant_msg_dict.pop("_id", None)

    return {"response": response_text, "message": assistant_msg_dict}

@api_router.get("/chat/history/{user_id}")
async def get_chat_history(user_id: str):
    messages = await db.chat_messages.find(
        {"user_id": user_id}, {"_id": 0}
    ).sort("created_at", 1).to_list(100)
    return messages

@api_router.delete("/chat/history/{user_id}")
async def clear_chat_history(user_id: str):
    await db.chat_messages.delete_many({"user_id": user_id})
    session_key = f"chat-{user_id}"
    if session_key in chat_sessions:
        del chat_sessions[session_key]
    return {"status": "ok"}

# ============ SUBSCRIPTION ENDPOINTS ============

@api_router.get("/subscription/tiers")
async def get_subscription_tiers():
    return SUBSCRIPTION_TIERS

@api_router.get("/subscription/{user_id}")
async def get_subscription(user_id: str):
    sub = await db.subscriptions.find_one({"user_id": user_id}, {"_id": 0})
    if not sub:
        sub = Subscription(user_id=user_id).dict()
        await db.subscriptions.insert_one(sub)
        sub.pop("_id", None)
    tier_info = SUBSCRIPTION_TIERS.get(sub.get("tier", "free"), SUBSCRIPTION_TIERS["free"])
    return {**sub, "tier_info": tier_info}

@api_router.put("/subscription/{user_id}")
async def update_subscription(user_id: str, req: SubscriptionUpdateRequest):
    if req.tier not in SUBSCRIPTION_TIERS:
        raise HTTPException(status_code=400, detail="Invalid tier")
    sub_data = {
        "user_id": user_id,
        "tier": req.tier,
        "started_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.subscriptions.update_one(
        {"user_id": user_id}, {"$set": sub_data}, upsert=True
    )
    tier_info = SUBSCRIPTION_TIERS[req.tier]
    return {"status": "ok", "subscription": {**sub_data, "tier_info": tier_info}}

# ============ ANALYTICS ENDPOINTS ============

@api_router.get("/analytics/{user_id}")
async def get_analytics(user_id: str):
    """Get spending analytics for a user"""
    orders = await db.orders.find(
        {"user_id": user_id, "status": {"$in": ["confirmed", "delivered"]}},
        {"_id": 0}
    ).sort("created_at", -1).to_list(500)

    if not orders:
        return {
            "total_spent": 0,
            "order_count": 0,
            "avg_order_value": 0,
            "spending_by_restaurant": [],
            "spending_by_week": [],
            "top_items": [],
            "monthly_trend": [],
        }

    total_spent = sum(o.get("total", 0) for o in orders)
    order_count = len(orders)
    avg_order_value = round(total_spent / order_count, 2) if order_count else 0

    # Spending by restaurant
    restaurant_spending: Dict[str, Dict[str, Any]] = {}
    for o in orders:
        rname = o.get("restaurant_name", "Unknown")
        if rname not in restaurant_spending:
            restaurant_spending[rname] = {"name": rname, "total": 0, "count": 0, "image": o.get("restaurant_image", "")}
        restaurant_spending[rname]["total"] = round(restaurant_spending[rname]["total"] + o.get("total", 0), 2)
        restaurant_spending[rname]["count"] += 1
    spending_by_restaurant = sorted(restaurant_spending.values(), key=lambda x: x["total"], reverse=True)

    # Top items
    item_counts: Dict[str, Dict[str, Any]] = {}
    for o in orders:
        for item in o.get("items", []):
            iname = item.get("name", "Unknown")
            if iname not in item_counts:
                item_counts[iname] = {"name": iname, "count": 0, "total_spent": 0}
            item_counts[iname]["count"] += item.get("quantity", 1)
            item_counts[iname]["total_spent"] = round(item_counts[iname]["total_spent"] + item.get("price", 0), 2)
    top_items = sorted(item_counts.values(), key=lambda x: x["count"], reverse=True)[:5]

    # Monthly trend (group by month)
    from collections import defaultdict
    monthly: Dict[str, float] = defaultdict(float)
    weekly: Dict[str, float] = defaultdict(float)
    for o in orders:
        created = o.get("created_at", "")
        if created:
            try:
                dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
                month_key = dt.strftime("%Y-%m")
                monthly[month_key] = round(monthly[month_key] + o.get("total", 0), 2)
                # Week number
                week_key = dt.strftime("%Y-W%W")
                weekly[week_key] = round(weekly[week_key] + o.get("total", 0), 2)
            except Exception:
                pass

    monthly_trend = [{"month": k, "total": v} for k, v in sorted(monthly.items())]
    spending_by_week = [{"week": k, "total": v} for k, v in sorted(weekly.items())]

    return {
        "total_spent": round(total_spent, 2),
        "order_count": order_count,
        "avg_order_value": avg_order_value,
        "spending_by_restaurant": spending_by_restaurant,
        "spending_by_week": spending_by_week,
        "top_items": top_items,
        "monthly_trend": monthly_trend,
    }

# ============ SEED DATA ============

@api_router.post("/seed")
async def seed_data():
    """Seed some sample orders for demo purposes"""
    # Check if demo user exists
    demo_user = await db.users.find_one({"email": "demo@doordash.com"}, {"_id": 0})
    if not demo_user:
        demo_user = {
            "id": "demo-user-001",
            "name": "Alex Johnson",
            "email": "demo@doordash.com",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        await db.users.insert_one(demo_user)

    uid = demo_user["id"]

    # Default preferences
    await db.preferences.update_one(
        {"user_id": uid},
        {"$set": Preferences(
            user_id=uid,
            budget_min=10,
            budget_max=25,
            dietary_restrictions=["No Peanuts"],
            cuisine_preferences=["Japanese", "Italian"],
            deal_preferences=["BOGO"],
            exploration_level=60,
            autonomy_mode="one_tap",
            schedule_days=["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
            location_rules=[{"location": "Office", "active": "true"}],
            is_active=True,
        ).dict()},
        upsert=True,
    )

    # Sample past orders - varied for analytics
    from datetime import timedelta
    now = datetime.now(timezone.utc)
    sample_orders = [
        Order(user_id=uid, restaurant_name="Sakura Ramen House",
              restaurant_image="https://images.pexels.com/photos/2347311/pexels-photo-2347311.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Tonkotsu Ramen", price=16.99)], total=20.48, status="delivered", eta_minutes=25,
              food_image="https://images.pexels.com/photos/6646358/pexels-photo-6646358.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=1)).isoformat(), confirmed_at=(now - timedelta(days=1)).isoformat()),
        Order(user_id=uid, restaurant_name="Bella Italia",
              restaurant_image="https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Margherita Pizza", price=13.99)], total=17.26, status="delivered", eta_minutes=35,
              food_image="https://images.pexels.com/photos/365459/pexels-photo-365459.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=3)).isoformat(), confirmed_at=(now - timedelta(days=3)).isoformat()),
        Order(user_id=uid, restaurant_name="Chef Mo's Diner",
              restaurant_image="https://images.pexels.com/photos/262978/pexels-photo-262978.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Classic Burger", price=14.99)], total=19.47, status="delivered", eta_minutes=20,
              food_image="https://images.pexels.com/photos/28893500/pexels-photo-28893500.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=5)).isoformat(), confirmed_at=(now - timedelta(days=5)).isoformat()),
        Order(user_id=uid, restaurant_name="Spice Route",
              restaurant_image="https://images.pexels.com/photos/2474658/pexels-photo-2474658.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Butter Chicken", price=14.99)], total=19.47, status="delivered", eta_minutes=30,
              food_image="https://images.pexels.com/photos/7625056/pexels-photo-7625056.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=7)).isoformat(), confirmed_at=(now - timedelta(days=7)).isoformat()),
        Order(user_id=uid, restaurant_name="Taco Fiesta",
              restaurant_image="https://images.pexels.com/photos/4958641/pexels-photo-4958641.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Burrito Bowl", price=13.49)], total=17.97, status="delivered", eta_minutes=25,
              food_image="https://images.pexels.com/photos/461198/pexels-photo-461198.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=10)).isoformat(), confirmed_at=(now - timedelta(days=10)).isoformat()),
        Order(user_id=uid, restaurant_name="Sakura Ramen House",
              restaurant_image="https://images.pexels.com/photos/2347311/pexels-photo-2347311.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Chicken Katsu Curry", price=15.99)], total=20.47, status="delivered", eta_minutes=30,
              food_image="https://images.pexels.com/photos/2474661/pexels-photo-2474661.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=14)).isoformat(), confirmed_at=(now - timedelta(days=14)).isoformat()),
        Order(user_id=uid, restaurant_name="Bella Italia",
              restaurant_image="https://images.pexels.com/photos/67468/pexels-photo-67468.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Pasta Carbonara", price=15.99)], total=20.47, status="delivered", eta_minutes=30,
              food_image="https://images.pexels.com/photos/1527603/pexels-photo-1527603.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=18)).isoformat(), confirmed_at=(now - timedelta(days=18)).isoformat()),
        Order(user_id=uid, restaurant_name="Chef Mo's Diner",
              restaurant_image="https://images.pexels.com/photos/262978/pexels-photo-262978.jpeg?auto=compress&cs=tinysrgb&w=400",
              items=[OrderItem(name="Grilled Chicken Sandwich", price=12.99)], total=17.47, status="delivered", eta_minutes=22,
              food_image="https://images.pexels.com/photos/1633578/pexels-photo-1633578.jpeg?auto=compress&cs=tinysrgb&w=400",
              created_at=(now - timedelta(days=21)).isoformat(), confirmed_at=(now - timedelta(days=21)).isoformat()),
    ]

    # Clear old seed orders and insert fresh
    await db.orders.delete_many({"user_id": uid})
    for order in sample_orders:
        await db.orders.insert_one(order.dict())

    # Default subscription for demo
    await db.subscriptions.update_one(
        {"user_id": uid},
        {"$set": Subscription(user_id=uid, tier="basic").dict()},
        upsert=True,
    )

    return {"status": "seeded", "user_id": uid}

@api_router.get("/restaurants")
async def get_restaurants():
    return MOCK_RESTAURANTS

@api_router.get("/")
async def root():
    return {"message": "DoorDash Ahead API"}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
