# 📱 Smart Reminder App — Twilio + Gemini AI

A smart to-do app that **calls your phone** at scheduled times and speaks a custom AI-generated message about your task.

---

## 🏗️ Project Structure

```
smart-todo/
├── backend/       ← Node.js + Express + Twilio + Gemini AI
│   ├── server.js
│   └── package.json
└── frontend/      ← React + Vite UI
    ├── src/App.jsx
    ├── index.html
    └── package.json
```

---

## ⚙️ Setup

### 1. Get Your Credentials

| Service | Where to get it |
|---|---|
| **Twilio Account SID** | twilio.com → Console Dashboard |
| **Twilio Auth Token** | twilio.com → Console Dashboard |
| **Twilio Phone Number** | twilio.com → Phone Numbers → Buy a number |
| **Gemini API Key** | aistudio.google.com → Get API Key |

---

### 2. Install & Run the Backend

```bash
cd backend
npm install
```

Create a `.env` file in the `backend/` folder:

```dotenv
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_PHONE=+1xxxxxxxxxx
GEMINI_API_KEY=your_gemini_api_key
SERVER_URL=https://your-ngrok-url.ngrok-free.app
PORT=3001
```

Then start the server:

```bash
node server.js
```

---

### 3. Expose Your Server with ngrok (Required for Twilio)

Twilio needs a **public URL** to send webhook requests to your local server. Use [ngrok](https://ngrok.com) to create one.

**Install ngrok:**
```bash
# macOS
brew install ngrok

# Or download from https://ngrok.com/download
```

**Run ngrok** (in a separate terminal):
```bash
ngrok http 3001
```

You'll see output like this:
```
Forwarding    https://nondiametral-gema-noncaloric.ngrok-free.app -> http://localhost:3001
```

**Copy that `https://` URL** and set it as your `SERVER_URL` in `.env`:

```dotenv
SERVER_URL=https://nondiametral-gema-noncaloric.ngrok-free.app
```

> ⚠️ **Important:** Every time you restart ngrok, you get a **new URL**. Always update `SERVER_URL` in your `.env` and restart the server after restarting ngrok. Otherwise Twilio webhooks will fail with "application error".

---

### 4. Install & Run the Frontend

```bash
cd frontend
npm install
npm run dev

# Open http://localhost:5173
```

---

## 🔄 How It Works

1. **User creates a task** with a title, optional message, phone number, and scheduled time
2. **Backend schedules a timer** for the exact moment
3. **At task time**, Gemini AI generates a spoken message (or uses your custom one)
4. **Twilio calls the phone number** and speaks the AI message using Amazon Polly voice
5. **You press 1** on your keypad to hear the reminder message
6. **You press 2** to snooze and get called back in 10 minutes

---

## 📞 Call Flow

When the call comes in (on Twilio free trial):

1. 📞 Answer the call
2. Twilio plays: *"This call is from a Twilio trial account. Press any key to execute your message."* → **Press any key**
3. Your AI reminder message plays + prompt to press 1 or 2
4. **Press `1`** → Gemini message plays, task marked complete
5. **Press `2`** → Snoozes, calls back in 10 minutes

> 💡 The free trial intro message is removed when you upgrade to a paid Twilio account.

---

## 🌐 Deploying to Production

For production, deploy the backend to **Railway**, **Render**, or **Heroku**, and set:
- `SERVER_URL` = your production backend URL (no ngrok needed)
- All environment variables in your hosting dashboard

Use a **database** (PostgreSQL, MongoDB) instead of the in-memory Map for persistence.

---

## 📞 Twilio Voice Settings

The app uses **Amazon Polly Joanna** voice. You can change it in `server.js`:

```javascript
gather.say({ voice: "Polly.Joanna" }, message);
// Other options: Polly.Matthew, Polly.Amy, Polly.Brian
```

---

## 🔑 Environment Variables Reference

| Variable | Description |
|---|---|
| `TWILIO_ACCOUNT_SID` | Your Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | Your Twilio Auth Token |
| `TWILIO_PHONE` | Your Twilio phone number (E.164 format: +1234567890) |
| `GEMINI_API_KEY` | Your Google Gemini API key (aistudio.google.com) |
| `SERVER_URL` | Your ngrok public URL (update every time ngrok restarts) |
| `PORT` | Server port (default: 3001) |

---

## 🐛 Common Issues

| Problem | Fix |
|---|---|
| *"Sorry, an application error occurred"* after keypress | Your `SERVER_URL` is outdated — copy the new ngrok URL into `.env` and restart the server |
| *"Cannot find module"* error | Run `npm install` in the `backend/` folder |
| Call comes in but no voice | Check that `TWILIO_PHONE` is in E.164 format (e.g. `+14155552671`) |
| Task never calls | Check server logs — ngrok may have expired or `scheduledTime` was in the past |