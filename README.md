# DevCollab

DevCollab is a full-stack developer collaboration platform where developers can share project ideas, discover projects, find teammates, and collaborate through project applications and task management.

## Tech Stack

**Frontend**
- HTML
- CSS
- JavaScript
- Tailwind CSS (CDN)

**Backend**
- Node.js
- Express.js
- TypeScript
- MongoDB
- Mongoose
- JWT Authentication

## Features

- User registration and login
- Developer profiles
- Create, edit, and delete projects
- Explore projects posted by other developers
- Apply to join projects
- Accept or reject collaboration requests
- Project collaborator management
- Task management with Kanban workflow
- Project-specific task assignments

## Project Structure

```text
DevCollab/
├── client/          # Frontend application
│   ├── app.js
│   ├── dev.js
│   └── ...
├── server/          # Express + TypeScript backend
│   ├── src/
│   └── ...
├── package.json
└── README.md
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/karizcloud/DevCollab.git
cd DevCollab
```

### 2. Install dependencies

```bash
npm install
```

Install backend dependencies:

```bash
cd server
npm install
```

### 3. Configure environment variables

Create `server/.env` using `server/.env.example` and configure the required MongoDB connection string and JWT secret.

### 4. Start the application

Run the frontend from the project root:

```bash
npm run dev
```

Run the backend separately:

```bash
cd server
npm start
```

Frontend: `http://localhost:3000`

Backend: `http://localhost:4000`

## Security

- Environment files containing secrets are excluded from Git.
- JWT-based authentication.
- Password hashing using bcrypt.

## Author

**Karishma Kale**

GitHub: [@karizcloud](https://github.com/karizcloud)