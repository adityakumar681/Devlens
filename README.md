<div align="center">
  <img src="client/src/assets/devlens-logo.png" alt="DevLens" width="280" />

  <h1>DevLens</h1>
  <p><strong>AI-powered codebase intelligence for unfamiliar repositories.</strong></p>
  <p>Import a project, explore its structure, ask grounded questions, and generate useful engineering documentation.</p>

  <p>
    <img src="https://img.shields.io/badge/React-19-149eca?style=flat-square" alt="React" />
    <img src="https://img.shields.io/badge/Node.js-Express-339933?style=flat-square" alt="Node.js and Express" />
    <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square" alt="MongoDB Atlas" />
    <img src="https://img.shields.io/badge/Groq-AI-f97316?style=flat-square" alt="Groq" />
    <img src="https://img.shields.io/badge/Gemini-Embeddings-4285F4?style=flat-square" alt="Gemini Embeddings" />
  </p>
</div>

---

## What DevLens does

DevLens helps developers understand a codebase without reading every file first.

- Upload a ZIP project or import a public GitHub repository.
- Scan and safely store useful source files.
- Detect frameworks, databases, authentication, models, routes, components, and entry points.
- Search filenames, source text, and detected symbols.
- Ask semantic questions about the repository.
- Open AI citations at the relevant file and line range.
- Generate and save a README and architecture explanation.
- Generate and save a categorized AI-assisted code review.
- Keep separate chat conversations for each repository.
- Reprocess a repository when embeddings or analysis need refreshing.

## Core features

### Authentication

- User registration and login
- Password hashing with `bcryptjs`
- JWT authentication
- Protected frontend and backend routes
- Repository ownership validation
- Automatic logout when a token expires

### Repository import and processing

- ZIP upload with file-type and size validation
- Public GitHub import using `simple-git`
- Temporary extraction or cloning followed by automatic cleanup
- Protection against ZIP path traversal
- Processing progress with Axios polling
- Clear scanning, chunking, embedding, analysis, ready, and failed states
- Multiple repositories per user

### Codebase intelligence

- Language and line statistics
- Frontend, backend, database, and authentication detection
- Model, component, entry-point, route, and API-call detection
- Deterministic frontend-to-backend API connection mapping
- Repository-specific suggested questions
- Organised codebase map
- Searchable file list and read-only source preview

### AI workspace

- Semantic repository Q&A
- Saved conversation history
- Collapsible chat-history panel
- Markdown answers and syntax-highlighted snippets
- Clickable file citations with exact line highlighting
- README generation
- Architecture explanation with rendered Mermaid diagrams
- AI-assisted code review grouped by security, code quality, architecture, error handling, and maintainability

### Interface

- Responsive React workspace
- Collapsible desktop sidebar and mobile drawer
- Minimal orange visual theme
- Compact bottom-right toast notifications
- Confirmation modal for destructive actions
- Loading, empty, processing, error, and retry states
- Route-based code splitting for smaller initial downloads

## How the application works

```mermaid
flowchart LR
    A["ZIP file or public GitHub repository"] --> B["Express repository service"]
    B --> C["Safe source-file filtering"]
    C --> D["Symbol-aware code chunks"]
    D --> E["Gemini embeddings"]
    E --> F[("MongoDB Atlas")]

    G["Developer question"] --> H["Question embedding"]
    H --> I["Atlas Vector Search"]
    F --> I
    I --> J["Relevant repository chunks"]
    J --> K["Groq grounded generation"]
    K --> L["Answer with file and line citations"]
    L --> M["React repository workspace"]
```

### Repository flow

1. The user uploads a ZIP or submits a public GitHub URL.
2. Express creates a repository record with `processing` status.
3. DevLens extracts or clones the project into temporary storage.
4. The scanner ignores dependencies, generated output, secrets, binaries, and unsupported files.
5. Useful files are stored in MongoDB with language and line metadata.
6. Files are split around functions, classes, components, routes, and Markdown sections where possible.
7. Gemini creates a vector for each chunk.
8. Chunks and vectors are stored in MongoDB Atlas.
9. Deterministic analysis detects the stack, routes, models, components, API calls, and important entry points.
10. Temporary files are deleted and the repository becomes ready.

### Question-answering flow

1. The user selects a repository and asks a question.
2. DevLens creates one embedding for the question.
3. MongoDB Atlas Vector Search retrieves only chunks belonging to that repository.
4. The best chunks, file paths, and line ranges are supplied to Groq.
5. Groq is instructed to answer only from the supplied context.
6. DevLens saves the conversation and returns server-created citations.
7. Clicking a citation opens the stored file and highlights the relevant lines.

## Retrieval design

DevLens uses two focused search paths:

- **Workspace search:** filename, content, keyword, and symbol matching for direct navigation.
- **AI retrieval:** Gemini embeddings and MongoDB Atlas Vector Search for semantic context retrieval.

The complete repository is never sent to Groq. Only selected chunks are included in each prompt. Retrieval is filtered by `repositoryId`, so one repository cannot provide context for another repository’s answer.

## Technology stack

### Frontend

- React 19 with Vite
- JavaScript
- Tailwind CSS
- React Router DOM
- Axios
- Context API
- React Icons
- React Toastify
- React Markdown
- React Syntax Highlighter
- Mermaid
- DotLottie React

### Backend

- Node.js and Express
- MongoDB Atlas and Mongoose
- JSON Web Tokens
- bcryptjs
- Multer
- adm-zip
- simple-git
- Axios
- CORS and dotenv

### AI and retrieval

- Groq chat-completions REST API
- Configurable Groq model through `GROQ_MODEL`
- Gemini embedding REST API
- `gemini-embedding-001` with 768 dimensions by default
- MongoDB Atlas Vector Search
- Symbol-aware chunks with file and line metadata

### Deployment

- Vercel for the React client
- Render for the Express API
- MongoDB Atlas for persistent application and vector data

## Project structure

```text
DEVLENS/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── uploads/
│   ├── utils/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── .gitignore
├── package.json
├── render.yaml
└── vercel.json
```

## Supported source files

- JavaScript: `.js`, `.jsx`
- TypeScript: `.ts`, `.tsx`
- Web: `.html`, `.css`, `.scss`
- Data and documentation: `.json`, `.md`
- Python: `.py`
- Java: `.java`
- C and C++: `.c`, `.cpp`, `.h`, `.hpp`

DevLens ignores `node_modules`, `.git`, `dist`, `build`, `coverage`, `.next`, `public/assets`, `vendor`, `venv`, `__pycache__`, package lockfiles, binary content, empty files, and files larger than 500 KB. Every `.env` variant is excluded from repository storage and AI context.

## Local setup

### Requirements

- Node.js 20 or newer
- npm
- Git
- MongoDB Atlas cluster with Vector Search support
- Groq API key
- Gemini API key

### Install

```bash
git clone YOUR_REPOSITORY_URL
cd DEVLENS
npm install
npm run install:all
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### Backend environment

Create `server/.env`:

```env
PORT=3001
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER/devlens
JWT_SECRET=replace_with_a_long_random_secret

GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=llama-3.3-70b-versatile

EMBEDDING_API_KEY=your_gemini_api_key
EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_BASE_URL=https://generativelanguage.googleapis.com/v1beta
EMBEDDING_DIMENSIONS=768
EMBEDDING_REQUESTS_PER_MINUTE=80

RAG_TOP_K=6
VECTOR_SEARCH_INDEX=code_chunks_vector

CLIENT_URL=http://localhost:5173
MAX_FILE_SIZE_MB=20
```

### Frontend environment

Create `client/.env`:

```env
VITE_BACKEND_URL=http://localhost:3001
```

Never place Groq, Gemini, MongoDB, or JWT secrets in the frontend environment.

## MongoDB Atlas Vector Search

Process one repository first so MongoDB creates the `codechunks` collection. Then create a Vector Search index:

- Database: the database selected in `MONGODB_URI`, normally `devlens`
- Collection: `codechunks`
- Index name: `code_chunks_vector`
- Dimensions: the same value as `EMBEDDING_DIMENSIONS`

Use this index definition:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 768,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "repositoryId"
    }
  ]
}
```

Wait until Atlas reports the index as active before using AI features. If the embedding model or dimension changes, recreate the index and reprocess existing repositories.

## Run locally

Start the client and server together:

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3001`
- Health check: `http://localhost:3001/api/health`

Run them separately when needed:

```bash
npm run server
npm run client
```

## API routes

All repository, AI, and conversation routes require a Bearer JWT.

### Authentication

- `POST /api/auth/register` — create an account
- `POST /api/auth/login` — log in and receive a JWT
- `GET /api/auth/profile` — load the authenticated user

### Repositories

- `POST /api/repositories/upload` — upload a ZIP using the `project` form field
- `POST /api/repositories/import` — import a public GitHub repository
- `GET /api/repositories` — list owned repositories
- `GET /api/repositories/:id` — load repository metadata and progress
- `GET /api/repositories/:id/files` — list files or load one file with `fileId`
- `GET /api/repositories/:id/search?q=...` — search files, code, and symbols
- `POST /api/repositories/:id/reprocess` — refresh chunks, embeddings, and analysis
- `DELETE /api/repositories/:id` — delete the repository and its stored data

### AI

- `POST /api/ai/ask` — ask a grounded repository question
- `POST /api/ai/generate-readme` — generate and save documentation
- `POST /api/ai/explain-architecture` — generate and save an architecture explanation
- `POST /api/ai/review-codebase` — generate and save a categorized review

### Conversations

- `GET /api/conversations/:repositoryId` — load repository conversations
- `DELETE /api/conversations/:id` — delete one conversation

## Deploy

### Backend on Render

The root `render.yaml` describes the Express web service.

1. Push the project to GitHub.
2. Create a Render Blueprint from the repository.
3. Provide `MONGODB_URI`, `GROQ_API_KEY`, `EMBEDDING_API_KEY`, and `CLIENT_URL`.
4. Set `CLIENT_URL` to the deployed Vercel origin. Multiple origins can be comma-separated.
5. Deploy and verify `/api/health`.

For a manually configured Render Web Service, use:

```text
Root Directory: server
Build Command: npm ci && npm run build
Start Command: npm start
Health Check Path: /api/health
```

Repository ZIPs and Git clones use temporary disk storage only. Persistent application data remains in MongoDB Atlas.

### Frontend on Vercel

The root `vercel.json` installs the client, creates the Vite production build, and publishes `client/dist`.

1. Import the same GitHub repository into Vercel.
2. Keep the Vercel project root at the repository root.
3. Add `VITE_BACKEND_URL=https://YOUR-RENDER-SERVICE.onrender.com`.
4. Deploy the application.

The included SPA rewrite sends direct visits and browser refreshes back to `index.html`, preventing 404 responses on `/dashboard`, `/import`, and repository workspace URLs.

## Practical security

- Passwords are hashed and never returned by the API.
- Protected requests require JWT authentication.
- Database queries verify repository ownership.
- CORS accepts only configured client origins.
- Upload size and ZIP extension are validated.
- ZIP extraction rejects unsafe paths.
- Temporary repositories are removed after success or failure.
- Environment files, binary files, media, and oversized source files are excluded.
- AI prompts receive only retrieved repository chunks.
- Deleting a repository also deletes its files, chunks, and conversations.

## Verification

```bash
npm run lint --prefix client
npm run build --prefix client
npm run check --prefix server
```

## Project scope

DevLens intentionally uses a straightforward MERN architecture: React Context for authentication and repository state, normal Express controllers, simple services for processing and AI work, and MongoDB for persistent data. It does not use agents, LangGraph, queues, Redis, microservices, or a full browser-based code editor.

The codebase review is AI-assisted. It helps identify practical issues but does not guarantee security, correctness, or production readiness.
