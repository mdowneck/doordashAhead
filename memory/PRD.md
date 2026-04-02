# DoorDash Ahead - Product Requirements Document

## Overview
DoorDash Ahead is an AI-powered feature within the DoorDash app that predicts, prepares, and executes food orders autonomously. It uses GPT-5.2 to provide intelligent food recommendations based on user preferences.

## Architecture
- **Backend**: FastAPI + MongoDB (Motor async driver)
- **Frontend**: Expo React Native with file-based routing (expo-router)
- **AI**: OpenAI GPT-5.2 via Emergent LLM key for chatbot

## Features

### 1. Mock DoorDash Login
- Email/password login (any credentials work)
- Demo account: demo@doordash.com / demo
- Auto-creates user and default preferences on first login

### 2. DoorDash Home Tab
- Delivery address selector
- Search bar
- Food category quick filters (Pizza, Sushi, Burger, etc.)
- Promotional banners
- Nearby restaurant cards with ratings, ETA, delivery fee

### 3. Ahead Tab (Core Feature)
**Sub-tabs:**
- **Orders**: Generate AI Order button, pending suggestions with confirm/dismiss, order history
- **Settings**: Full preference configuration
- **Chat**: AI-powered food discussion chatbot (GPT-5.2)

### 4. Ahead Settings
- **Autonomy Level**: One-Tap (confirm before ordering) vs Autonomous (auto-order)
- **Ahead Active**: Master on/off toggle
- **Budget per Meal**: Min/Max dollar amounts
- **Exploration Level**: Familiar to Adventurous scale
- **Dietary Restrictions**: Vegetarian, Vegan, Halal, Kosher, No Peanuts, No Gluten, No Dairy, No Shellfish
- **Cuisine Preferences**: American, Japanese, Italian, Indian, Mexican, Chinese, Thai, Korean, Mediterranean
- **Deal Preferences**: BOGO, Free Delivery, 20% Off, Loyalty Rewards, New Restaurant Deals
- **Active Days**: Mon-Sun schedule selector
- **Location Rules**: Home, Office, Gym toggles

### 5. Notification System
- **One-Tap Mode**: Animated overlay notification showing food image, price, ETA, restaurant. "Tap to Confirm" CTA and "View Details & Alternatives" link
- **Autonomous Mode**: Auto-confirms order and shows alert notification

### 6. Order Detail Screen
- Full order summary with food image
- Alternative restaurant/food suggestions
- Confirm order CTA
- "Discuss options with AI" link to chatbot

### 7. AI Chatbot
- Multi-turn conversation with GPT-5.2
- Context-aware (knows user preferences and available restaurants)
- Chat history persistence in MongoDB
- Clear chat functionality

### 8. Dark Mode
- Toggle in Account tab
- Full app theme switching (light/dark)
- DoorDash brand colors maintained in both modes

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/login | Mock login |
| POST | /api/seed | Seed demo data |
| GET | /api/restaurants | List mock restaurants |
| GET | /api/preferences/{user_id} | Get user preferences |
| PUT | /api/preferences/{user_id} | Update preferences |
| GET | /api/orders/{user_id} | Get order history |
| GET | /api/suggestions/{user_id} | Get pending suggestions |
| POST | /api/orders/generate/{user_id} | AI generates order suggestion |
| POST | /api/orders/confirm/{suggestion_id} | Confirm a suggestion |
| POST | /api/orders/dismiss/{suggestion_id} | Dismiss a suggestion |
| POST | /api/chat | Send chat message |
| GET | /api/chat/history/{user_id} | Get chat history |
| DELETE | /api/chat/history/{user_id} | Clear chat history |

## Tech Stack
- **Frontend**: Expo SDK 54, React Native, expo-router, @expo/vector-icons (Ionicons)
- **Backend**: FastAPI, Motor (MongoDB async), emergentintegrations (LLM)
- **Database**: MongoDB (users, preferences, orders, suggestions, chat_messages)
- **AI**: OpenAI GPT-5.2 via Emergent LLM key
