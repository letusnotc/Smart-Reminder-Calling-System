require("dotenv").config();
const express = require("express");
const cors = require("cors");
const twilio = require("twilio");
const { v4: uuidv4 } = require("uuid");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const {
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_PHONE,
  GEMINI_API_KEY,
  SERVER_URL,
  PORT = 3001
} = process.env;

const twilioClient = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

const tasks = new Map();
const timers = new Map();

function normalizePhone(phone) {
  if (!phone) return phone;
  const cleaned = phone.replace(/\s+/g, "");
  return cleaned.startsWith("+") ? cleaned : `+91${cleaned}`;
}

async function generateAIMessage(title, userMessage) {
  if (userMessage && userMessage.trim()) return userMessage.trim();
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const prompt = `You are a friendly AI reminder assistant.
Generate a short spoken reminder for: "${title}".
- Under 30 words.
- Start with "Hi, this is your AI assistant".
- Mention the task clearly.
Return only the message text.`;
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text().trim();
  } catch (err) {
    console.error("Gemini Error:", err.message);
    return `Hi, this is your AI assistant reminding you about ${title}.`;
  }
}

async function triggerCall(task) {
  try {
    const message = await generateAIMessage(task.title, task.message);
    task.resolvedMessage = message;
    tasks.set(task.id, task);

    const call = await twilioClient.calls.create({
      to: normalizePhone(task.phone),
      from: TWILIO_PHONE,
      url: `${SERVER_URL}/twiml/${task.id}`,
      method: "POST",
      statusCallback: `${SERVER_URL}/call-status/${task.id}`,
      statusCallbackMethod: "POST"
    });

    task.callSid = call.sid;
    tasks.set(task.id, task);
    console.log(`✅ Call triggered: ${call.sid}`);
  } catch (err) {
    console.error(`❌ Call failed: ${err.message}`);
    task.callError = err.message;
    tasks.set(task.id, task);
  }
}

function scheduleTask(task) {
  const delay = new Date(task.scheduledTime).getTime() - Date.now();
  if (delay <= 0) return;
  const timer = setTimeout(() => {
    triggerCall(task);
    timers.delete(task.id);
  }, delay);
  timers.set(task.id, timer);
  console.log(`⏰ Scheduled "${task.title}" in ${Math.round(delay / 1000)}s`);
}

app.get("/tasks", (req, res) => {
  res.json(Array.from(tasks.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
});

app.post("/tasks", (req, res) => {
  const { title, message, phone, scheduledTime } = req.body;
  if (!title || !phone || !scheduledTime) return res.status(400).json({ error: "Missing fields" });
  const task = {
    id: uuidv4(), title, message: message || "", phone,
    scheduledTime: new Date(scheduledTime).toISOString(),
    createdAt: new Date().toISOString(), completed: false
  };
  tasks.set(task.id, task);
  scheduleTask(task);
  res.status(201).json(task);
});

app.get("/tasks/:id", (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task) return res.status(404).json({ error: "Not found" });
  res.json(task);
});

app.delete("/tasks/:id", (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task) return res.status(404).json({ error: "Not found" });
  const timer = timers.get(task.id);
  if (timer) { clearTimeout(timer); timers.delete(task.id); }
  tasks.delete(task.id);
  res.status(204).end();
});

app.get("/health", (req, res) => res.json({ status: "ok", tasks: tasks.size }));

// ── Twilio Webhooks ───────────────────────────────────────────────────────────

app.post("/twiml/:id", (req, res) => {
  console.log(`📞 /twiml called for id: ${req.params.id}`);
  const task = tasks.get(req.params.id);

  if (!task) {
    const twiml = new twilio.twiml.VoiceResponse();
    twiml.say("Sorry, task not found. Goodbye.");
    twiml.hangup();
    return res.type("text/xml").send(twiml.toString());
  }

  const voiceMsg = task.resolvedMessage || `Hi, this is your AI assistant reminding you about ${task.title}.`;
  const twiml = new twilio.twiml.VoiceResponse();
  const gather = twiml.gather({
    numDigits: 1,
    action: `${SERVER_URL}/keypress/${task.id}`,
    method: "POST",
    timeout: 10
  });

  gather.say({ voice: "Polly.Joanna" }, voiceMsg);
  gather.say({ voice: "Polly.Joanna" }, "Press 1 to hear your reminder. Press 2 to be reminded again in 10 minutes.");

  twiml.say("I did not hear anything. Goodbye!");
  twiml.hangup();

  res.type("text/xml").send(twiml.toString());
});

app.post("/keypress/:id", (req, res) => {
  console.log(`🔢 /keypress called — id: ${req.params.id}, digit: ${req.body.Digits}`);
  const digit = req.body.Digits;
  const task = tasks.get(req.params.id);
  const twiml = new twilio.twiml.VoiceResponse();

  if (!task) {
    twiml.say("Task not found. Goodbye.");
    twiml.hangup();
    return res.type("text/xml").send(twiml.toString());
  }

  if (digit === "1") {
    // Play the Gemini-generated message
    const geminiMsg = task.resolvedMessage || `Hi, this is your AI assistant reminding you about ${task.title}.`;
    task.completed = true;
    task.completedAt = new Date().toISOString();
    tasks.set(task.id, task);
    twiml.say({ voice: "Polly.Joanna" }, geminiMsg);
    twiml.hangup();
  }
  else if (digit === "2") {
    task.scheduledTime = new Date(Date.now() + 10 * 60000).toISOString();
    task.completed = false;
    tasks.set(task.id, task);
    scheduleTask(task);
    twiml.say({ voice: "Polly.Joanna" }, "No problem. I will call you back in 10 minutes. Goodbye.");
    twiml.hangup();
  }
  else {
    twiml.say({ voice: "Polly.Joanna" }, "I did not recognize that. Goodbye.");
    twiml.hangup();
  }

  res.type("text/xml").send(twiml.toString());
});

app.post("/call-status/:id", (req, res) => {
  const task = tasks.get(req.params.id);
  if (task) {
    task.callStatus = req.body.CallStatus;
    tasks.set(req.params.id, task);
    console.log(`📊 Call status for "${task.title}": ${req.body.CallStatus}`);
  }
  res.status(204).end();
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`   SERVER_URL: ${SERVER_URL}`);
});