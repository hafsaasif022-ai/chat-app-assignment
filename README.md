# WhatsApp Style Chat App

A real-time one-to-one chat application built with the MERN stack and Socket.IO, made for the Week 8 assignment (Hayyatian Computing Society, University of Gujrat).

**Author:** Hafsa Asif
**Instructor:** Kamran Ahsan

## Features

- Register, login, and logout using JWT stored in an httpOnly cookie
- Protected chat page — redirects to login if not authenticated
- Live user list (excludes yourself)
- Live online user count
- Green online indicator dots
- One-to-one chat with message history loaded from MongoDB
- Instant real-time messaging with Socket.IO — no page refresh
- Unread message badges that update live and clear on open
- Read receipts (double blue ticks)
- Typing indicator (bonus)
- Fully responsive / mobile-friendly layout

## Tech Stack

| Part | Technology |
|------|------------|
| Frontend | React JS (Vite) |
| Backend | Node.js + Express |
| Database | MongoDB with Mongoose |
| Real-time | Socket.IO (server) + socket.io-client (browser) |
| Auth | JWT stored in an httpOnly cookie |

## How to Run Locally

### 1. Clone the repository
```bash
git clone https://github.com/hafsaasif022-ai/chat-app-assignment.git
cd chat-app-assignment
```

### 2. Backend setup
```bash
cd server
npm install
```
Create a `.env` file in `/server` (use `.env.example` as a reference):Run the backend:
```bash
npm run dev
```

### 3. Frontend setup
Open a new terminal:
```bash
cd client
npm install
npm run dev
```

### 4. Open the app
Visit `http://localhost:5173` in your browser. Make sure MongoDB is running locally before starting the backend.

## Socket Events

| Event name | Direction | Data sent | What it does |
|------------|-----------|-----------|---------------|
| `connection` | browser → server (automatic) | Nothing (cookie only) | Authenticates the user via JWT cookie and marks them online |
| `disconnect` | browser → server (automatic) | Nothing | Removes the user from the online list once all their tabs are closed |
| `online:count` | server → all browsers | A number | Broadcasts the current number of online users |
| `chat:history` | browser → server | The other user's id | Server replies with the full message history (oldest first) |
| `chat:send` | browser → server | `{ to, text }` | Saves the message to MongoDB and delivers it |
| `chat:message` | server → both browsers | The saved message | Delivers the new message instantly to sender and receiver |
| `chat:unread` | browser → server | Nothing | Server replies with unread counts as `[{ userId, count }]` |
| `chat:read` | browser → server | The other user's id | Marks that user's messages as read and resets the badge to 0 |
| `chat:unread:update` | server → one browser | `{ userId, count }` | Pushes a live badge update to one browser |
| `chat:typing` (bonus) | browser → server → other browser | `{ to }` | Shows a "typing…" indicator, not saved to the database |

## Screenshots

### Login Page
![Login](screenshots/01-login.png)

### User List
![User List](screenshots/02-userlist.png)

### Chat Window
![Chat](screenshots/03-chat.png)

### Unread Badge
![Unread](screenshots/04-unread.png)

### Mobile View
![Mobile](screenshots/05-mobile.png)

### Two Users Chatting
![Two Users](screenshots/06-two-users.png)