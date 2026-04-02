# Backend API Tests for DoorDash Ahead
# Tests: Auth, Preferences, Orders, Suggestions, Chat, Restaurants

import pytest
import requests
import os
import time

# Use public backend URL for testing
BASE_URL = "https://predictive-feast.preview.emergentagent.com"

class TestAuth:
    """Authentication endpoint tests"""

    def test_login_with_demo_account(self):
        """Test login with demo credentials"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": "demo@doordash.com",
            "password": "demo"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        
        data = response.json()
        assert "user_id" in data, "Missing user_id in response"
        assert "name" in data, "Missing name in response"
        assert "email" in data, "Missing email in response"
        assert "token" in data, "Missing token in response"
        assert data["email"] == "demo@doordash.com"
        print(f"✓ Login successful: {data['name']} ({data['email']})")

    def test_login_with_new_user(self):
        """Test login creates new user if not exists"""
        test_email = f"test_{int(time.time())}@example.com"
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_email,
            "password": "testpass"
        })
        assert response.status_code == 200, f"Login failed: {response.text}"
        
        data = response.json()
        assert data["email"] == test_email
        assert "user_id" in data
        print(f"✓ New user created: {data['email']}")


class TestRestaurants:
    """Restaurant endpoints tests"""

    def test_get_restaurants(self):
        """Test fetching restaurant list"""
        response = requests.get(f"{BASE_URL}/api/restaurants")
        assert response.status_code == 200, f"Get restaurants failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) > 0, "Should have at least one restaurant"
        
        # Validate restaurant structure
        restaurant = data[0]
        assert "name" in restaurant
        assert "image" in restaurant
        assert "cuisine" in restaurant
        assert "items" in restaurant
        assert len(restaurant["items"]) > 0
        print(f"✓ Fetched {len(data)} restaurants")


class TestPreferences:
    """User preferences endpoints tests"""

    @pytest.fixture
    def test_user(self):
        """Create a test user and return user_id"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": f"test_prefs_{int(time.time())}@example.com",
            "password": "test"
        })
        return response.json()["user_id"]

    def test_get_preferences(self, test_user):
        """Test fetching user preferences"""
        response = requests.get(f"{BASE_URL}/api/preferences/{test_user}")
        assert response.status_code == 200, f"Get preferences failed: {response.text}"
        
        data = response.json()
        assert data["user_id"] == test_user
        assert "budget_min" in data
        assert "budget_max" in data
        assert "autonomy_mode" in data
        assert "is_active" in data
        print(f"✓ Fetched preferences for user {test_user}")

    def test_update_preferences(self, test_user):
        """Test updating user preferences and verify persistence"""
        # Update preferences
        new_prefs = {
            "user_id": test_user,
            "budget_min": 15.0,
            "budget_max": 35.0,
            "dietary_restrictions": ["Vegetarian", "No Peanuts"],
            "cuisine_preferences": ["Italian", "Japanese"],
            "deal_preferences": ["BOGO"],
            "exploration_level": 70,
            "autonomy_mode": "auto",
            "schedule_days": ["Monday", "Wednesday", "Friday"],
            "location_rules": [{"location": "Office", "active": "true"}],
            "is_active": True
        }
        
        response = requests.put(
            f"{BASE_URL}/api/preferences/{test_user}",
            json=new_prefs
        )
        assert response.status_code == 200, f"Update preferences failed: {response.text}"
        
        # Verify persistence with GET
        get_response = requests.get(f"{BASE_URL}/api/preferences/{test_user}")
        assert get_response.status_code == 200
        
        saved_prefs = get_response.json()
        assert saved_prefs["budget_min"] == 15.0
        assert saved_prefs["budget_max"] == 35.0
        assert "Vegetarian" in saved_prefs["dietary_restrictions"]
        assert saved_prefs["autonomy_mode"] == "auto"
        assert saved_prefs["exploration_level"] == 70
        print(f"✓ Preferences updated and verified for user {test_user}")


class TestOrders:
    """Order generation and management tests"""

    @pytest.fixture
    def test_user_with_prefs(self):
        """Create test user with one-tap mode"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": f"test_orders_{int(time.time())}@example.com",
            "password": "test"
        })
        user_id = response.json()["user_id"]
        
        # Set to one-tap mode
        requests.put(f"{BASE_URL}/api/preferences/{user_id}", json={
            "user_id": user_id,
            "autonomy_mode": "one_tap",
            "budget_min": 10.0,
            "budget_max": 30.0
        })
        return user_id

    def test_generate_order_one_tap_mode(self, test_user_with_prefs):
        """Test generating order suggestion in one-tap mode"""
        response = requests.post(f"{BASE_URL}/api/orders/generate/{test_user_with_prefs}")
        assert response.status_code == 200, f"Generate order failed: {response.text}"
        
        data = response.json()
        assert "id" in data
        assert "restaurant_name" in data
        assert "food_name" in data
        assert "total" in data
        assert "eta_minutes" in data
        assert "status" in data
        assert data["status"] == "suggested", "Should be 'suggested' in one-tap mode"
        assert "alternatives" in data
        assert len(data["alternatives"]) > 0, "Should have alternatives"
        print(f"✓ Generated order suggestion: {data['food_name']} from {data['restaurant_name']}")

    def test_generate_order_autonomous_mode(self):
        """Test auto-ordering in autonomous mode"""
        # Create user with autonomous mode
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": f"test_auto_{int(time.time())}@example.com",
            "password": "test"
        })
        user_id = response.json()["user_id"]
        
        # Set to autonomous mode
        requests.put(f"{BASE_URL}/api/preferences/{user_id}", json={
            "user_id": user_id,
            "autonomy_mode": "auto"
        })
        
        # Generate order
        response = requests.post(f"{BASE_URL}/api/orders/generate/{user_id}")
        assert response.status_code == 200
        
        data = response.json()
        assert data["status"] == "auto_confirmed", "Should be auto-confirmed in autonomous mode"
        assert "order" in data, "Should include confirmed order"
        print(f"✓ Auto-ordered: {data['food_name']} from {data['restaurant_name']}")

    def test_confirm_suggestion(self, test_user_with_prefs):
        """Test confirming a suggestion and verify order creation"""
        # Generate suggestion
        gen_response = requests.post(f"{BASE_URL}/api/orders/generate/{test_user_with_prefs}")
        suggestion = gen_response.json()
        suggestion_id = suggestion["id"]
        
        # Confirm suggestion
        confirm_response = requests.post(f"{BASE_URL}/api/orders/confirm/{suggestion_id}")
        assert confirm_response.status_code == 200, f"Confirm order failed: {confirm_response.text}"
        
        order = confirm_response.json()
        assert "id" in order
        assert order["status"] == "confirmed"
        assert order["user_id"] == test_user_with_prefs
        
        # Verify order appears in order history
        orders_response = requests.get(f"{BASE_URL}/api/orders/{test_user_with_prefs}")
        assert orders_response.status_code == 200
        orders = orders_response.json()
        assert len(orders) > 0, "Should have at least one order"
        assert any(o["id"] == order["id"] for o in orders), "Confirmed order should be in history"
        print(f"✓ Confirmed order and verified in history")

    def test_dismiss_suggestion(self, test_user_with_prefs):
        """Test dismissing a suggestion"""
        # Generate suggestion
        gen_response = requests.post(f"{BASE_URL}/api/orders/generate/{test_user_with_prefs}")
        suggestion = gen_response.json()
        suggestion_id = suggestion["id"]
        
        # Dismiss suggestion
        dismiss_response = requests.post(f"{BASE_URL}/api/orders/dismiss/{suggestion_id}")
        assert dismiss_response.status_code == 200
        
        data = dismiss_response.json()
        assert data["status"] == "ok"
        print(f"✓ Dismissed suggestion {suggestion_id}")

    def test_get_orders(self, test_user_with_prefs):
        """Test fetching user order history"""
        response = requests.get(f"{BASE_URL}/api/orders/{test_user_with_prefs}")
        assert response.status_code == 200, f"Get orders failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"✓ Fetched {len(data)} orders")

    def test_get_suggestions(self, test_user_with_prefs):
        """Test fetching pending suggestions"""
        response = requests.get(f"{BASE_URL}/api/suggestions/{test_user_with_prefs}")
        assert response.status_code == 200, f"Get suggestions failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        print(f"✓ Fetched {len(data)} pending suggestions")


class TestChat:
    """AI chatbot endpoint tests"""

    @pytest.fixture
    def test_user(self):
        """Create a test user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": f"test_chat_{int(time.time())}@example.com",
            "password": "test"
        })
        return response.json()["user_id"]

    def test_send_chat_message(self, test_user):
        """Test sending a chat message and receiving AI response"""
        response = requests.post(f"{BASE_URL}/api/chat", json={
            "user_id": test_user,
            "message": "What should I eat for lunch?"
        })
        assert response.status_code == 200, f"Chat failed: {response.text}"
        
        data = response.json()
        assert "response" in data, "Missing AI response"
        assert "message" in data, "Missing message object"
        assert len(data["response"]) > 0, "AI response should not be empty"
        print(f"✓ Chat response: {data['response'][:100]}...")

    def test_get_chat_history(self, test_user):
        """Test fetching chat history"""
        # Send a message first
        requests.post(f"{BASE_URL}/api/chat", json={
            "user_id": test_user,
            "message": "Hello"
        })
        
        # Get history
        response = requests.get(f"{BASE_URL}/api/chat/history/{test_user}")
        assert response.status_code == 200, f"Get chat history failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) >= 2, "Should have at least user message and AI response"
        
        # Verify message structure
        msg = data[0]
        assert "role" in msg
        assert "content" in msg
        assert "created_at" in msg
        print(f"✓ Fetched {len(data)} chat messages")

    def test_clear_chat_history(self, test_user):
        """Test clearing chat history"""
        # Send a message
        requests.post(f"{BASE_URL}/api/chat", json={
            "user_id": test_user,
            "message": "Test message"
        })
        
        # Clear history
        response = requests.delete(f"{BASE_URL}/api/chat/history/{test_user}")
        assert response.status_code == 200
        
        # Verify history is empty
        get_response = requests.get(f"{BASE_URL}/api/chat/history/{test_user}")
        history = get_response.json()
        assert len(history) == 0, "Chat history should be empty after clearing"
        print(f"✓ Cleared chat history")


class TestSeed:
    """Seed data endpoint test"""

    def test_seed_data(self):
        """Test seeding demo data"""
        response = requests.post(f"{BASE_URL}/api/seed")
        assert response.status_code == 200, f"Seed failed: {response.text}"
        
        data = response.json()
        assert data["status"] == "seeded"
        assert "user_id" in data
        print(f"✓ Seeded demo data for user {data['user_id']}")


class TestSubscription:
    """Subscription tier endpoints tests"""

    @pytest.fixture
    def test_user(self):
        """Create a test user"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": f"test_sub_{int(time.time())}@example.com",
            "password": "test"
        })
        return response.json()["user_id"]

    def test_get_subscription_tiers(self):
        """Test fetching all subscription tiers"""
        response = requests.get(f"{BASE_URL}/api/subscription/tiers")
        assert response.status_code == 200, f"Get tiers failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, dict), "Response should be a dict"
        
        # Verify all 3 tiers exist
        assert "free" in data, "Missing 'free' tier"
        assert "basic" in data, "Missing 'basic' tier"
        assert "premium" in data, "Missing 'premium' tier"
        
        # Verify free tier structure and price
        free_tier = data["free"]
        assert free_tier["name"] == "Free"
        assert free_tier["price"] == 0, f"Free tier price should be 0, got {free_tier['price']}"
        assert "features" in free_tier
        assert isinstance(free_tier["features"], list)
        
        # Verify basic tier structure and price
        basic_tier = data["basic"]
        assert basic_tier["name"] == "Ahead Basic"
        assert basic_tier["price"] == 4.99, f"Basic tier price should be 4.99, got {basic_tier['price']}"
        assert "features" in basic_tier
        
        # Verify premium tier structure and price
        premium_tier = data["premium"]
        assert premium_tier["name"] == "Ahead Premium"
        assert premium_tier["price"] == 9.99, f"Premium tier price should be 9.99, got {premium_tier['price']}"
        assert "features" in premium_tier
        
        print(f"✓ Fetched 3 subscription tiers: Free ($0), Basic ($4.99), Premium ($9.99)")

    def test_get_user_subscription(self, test_user):
        """Test fetching user's current subscription"""
        response = requests.get(f"{BASE_URL}/api/subscription/{test_user}")
        assert response.status_code == 200, f"Get subscription failed: {response.text}"
        
        data = response.json()
        assert "user_id" in data
        assert data["user_id"] == test_user
        assert "tier" in data
        assert data["tier"] in ["free", "basic", "premium"], f"Invalid tier: {data['tier']}"
        assert "tier_info" in data, "Missing tier_info"
        assert "started_at" in data
        
        # Verify tier_info structure
        tier_info = data["tier_info"]
        assert "name" in tier_info
        assert "price" in tier_info
        assert "features" in tier_info
        
        print(f"✓ Fetched subscription for user {test_user}: {tier_info['name']} (${tier_info['price']})")

    def test_update_subscription_to_basic(self, test_user):
        """Test upgrading subscription to basic tier"""
        response = requests.put(
            f"{BASE_URL}/api/subscription/{test_user}",
            json={"tier": "basic"}
        )
        assert response.status_code == 200, f"Update subscription failed: {response.text}"
        
        data = response.json()
        assert data["status"] == "ok"
        assert "subscription" in data
        
        subscription = data["subscription"]
        assert subscription["tier"] == "basic"
        assert subscription["tier_info"]["name"] == "Ahead Basic"
        assert subscription["tier_info"]["price"] == 4.99
        
        # Verify persistence with GET
        get_response = requests.get(f"{BASE_URL}/api/subscription/{test_user}")
        assert get_response.status_code == 200
        saved_sub = get_response.json()
        assert saved_sub["tier"] == "basic", "Subscription tier not persisted"
        
        print(f"✓ Updated subscription to Basic and verified persistence")

    def test_update_subscription_to_premium(self, test_user):
        """Test upgrading subscription to premium tier"""
        response = requests.put(
            f"{BASE_URL}/api/subscription/{test_user}",
            json={"tier": "premium"}
        )
        assert response.status_code == 200, f"Update subscription failed: {response.text}"
        
        data = response.json()
        subscription = data["subscription"]
        assert subscription["tier"] == "premium"
        assert subscription["tier_info"]["name"] == "Ahead Premium"
        assert subscription["tier_info"]["price"] == 9.99
        
        # Verify persistence
        get_response = requests.get(f"{BASE_URL}/api/subscription/{test_user}")
        saved_sub = get_response.json()
        assert saved_sub["tier"] == "premium", "Premium subscription not persisted"
        
        print(f"✓ Updated subscription to Premium and verified persistence")

    def test_update_subscription_invalid_tier(self, test_user):
        """Test updating subscription with invalid tier returns error"""
        response = requests.put(
            f"{BASE_URL}/api/subscription/{test_user}",
            json={"tier": "invalid_tier"}
        )
        assert response.status_code == 400, "Should return 400 for invalid tier"
        print(f"✓ Invalid tier correctly rejected with 400 error")


class TestAnalytics:
    """Spending analytics endpoint tests"""

    @pytest.fixture
    def demo_user(self):
        """Use demo user with seeded orders"""
        # Seed demo data first
        seed_response = requests.post(f"{BASE_URL}/api/seed")
        assert seed_response.status_code == 200
        return seed_response.json()["user_id"]

    def test_get_analytics_with_orders(self, demo_user):
        """Test fetching analytics for user with order history"""
        response = requests.get(f"{BASE_URL}/api/analytics/{demo_user}")
        assert response.status_code == 200, f"Get analytics failed: {response.text}"
        
        data = response.json()
        
        # Verify all required fields exist
        assert "total_spent" in data
        assert "order_count" in data
        assert "avg_order_value" in data
        assert "spending_by_restaurant" in data
        assert "top_items" in data
        
        # Verify data types and values
        assert isinstance(data["total_spent"], (int, float))
        assert isinstance(data["order_count"], int)
        assert isinstance(data["avg_order_value"], (int, float))
        assert isinstance(data["spending_by_restaurant"], list)
        assert isinstance(data["top_items"], list)
        
        # Demo user should have 8 seeded orders
        assert data["order_count"] == 8, f"Expected 8 orders, got {data['order_count']}"
        assert data["total_spent"] > 0, "Total spent should be greater than 0"
        assert data["avg_order_value"] > 0, "Avg order value should be greater than 0"
        
        # Verify spending_by_restaurant structure
        if len(data["spending_by_restaurant"]) > 0:
            restaurant = data["spending_by_restaurant"][0]
            assert "name" in restaurant
            assert "total" in restaurant
            assert "count" in restaurant
            assert isinstance(restaurant["total"], (int, float))
            assert isinstance(restaurant["count"], int)
        
        # Verify top_items structure
        if len(data["top_items"]) > 0:
            item = data["top_items"][0]
            assert "name" in item
            assert "count" in item
            assert "total_spent" in item
            assert isinstance(item["count"], int)
            assert isinstance(item["total_spent"], (int, float))
        
        print(f"✓ Analytics: ${data['total_spent']:.2f} spent, {data['order_count']} orders, ${data['avg_order_value']:.2f} avg")
        print(f"  - {len(data['spending_by_restaurant'])} restaurants, {len(data['top_items'])} top items")

    def test_get_analytics_no_orders(self):
        """Test fetching analytics for user with no orders"""
        # Create new user with no orders
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": f"test_analytics_empty_{int(time.time())}@example.com",
            "password": "test"
        })
        user_id = response.json()["user_id"]
        
        # Get analytics
        analytics_response = requests.get(f"{BASE_URL}/api/analytics/{user_id}")
        assert analytics_response.status_code == 200
        
        data = analytics_response.json()
        assert data["total_spent"] == 0
        assert data["order_count"] == 0
        assert data["avg_order_value"] == 0
        assert len(data["spending_by_restaurant"]) == 0
        assert len(data["top_items"]) == 0
        
        print(f"✓ Analytics for user with no orders: all zeros")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
