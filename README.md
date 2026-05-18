# DocMind — RAG-Powered Document Q&A

A full-stack AI application that lets you upload any PDF and have a conversation with it using Retrieval-Augmented Generation (RAG).

![DocMind](https://img.shields.io/badge/LangChain-RAG-blue) ![Flask](https://img.shields.io/badge/Backend-Flask-green) ![React](https://img.shields.io/badge/Frontend-React-61DAFB) ![FAISS](https://img.shields.io/badge/VectorStore-FAISS-orange)

## How It Works

```
PDF Upload → Text Extraction → Chunking → OpenAI Embeddings → FAISS Vector Store
                                                                        ↓
User Question → Embed Query → Semantic Search → Top-K Chunks → GPT-4o-mini → Answer + Sources
```

1. **Ingestion**: PDF is loaded, split into overlapping chunks (1000 tokens, 150 overlap)
2. **Embedding**: Each chunk is embedded using OpenAI's `text-embedding-3-small` model
3. **Storage**: Embeddings stored in a FAISS in-memory vector index
4. **Retrieval**: User queries are embedded, top-4 semantically similar chunks are retrieved
5. **Generation**: GPT-4o-mini generates a grounded answer from retrieved context
6. **Memory**: LangChain `ConversationBufferMemory` maintains multi-turn chat history

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite |
| Backend | Python, Flask |
| RAG Framework | LangChain |
| Vector Store | FAISS (Facebook AI Similarity Search) |
| Embeddings | OpenAI text-embedding-3-small |
| LLM | OpenAI GPT-4o-mini |
| PDF Parsing | PyPDF |

## Setup

### Prerequisites
- Python 3.10+
- Node.js 18+
- OpenAI API key

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Add your OpenAI key
echo "OPENAI_API_KEY=your_key_here" > .env

python app.py
# Server runs at http://localhost:5001
```

### Frontend

```bash
cd frontend
npm install
npm run dev
# App runs at http://localhost:3000
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/upload` | Upload a PDF file (multipart/form-data) |
| `POST` | `/ask` | Ask a question `{ "question": "..." }` |
| `GET` | `/history` | Retrieve full chat history |
| `GET` | `/status` | Check if a document is loaded |
| `POST` | `/reset` | Clear current session |

## Features

- **Semantic search** — finds relevant chunks by meaning, not just keywords
- **Source citations** — every answer cites the page numbers it drew from
- **Multi-turn memory** — follow-up questions maintain conversation context
- **Drag & drop upload** — clean UI for PDF ingestion
- **REST API** — fully decoupled backend, easy to swap frontends

## Example Use Cases

- Ask questions about research papers
- Query legal documents or contracts
- Study from textbooks interactively
- Analyze company reports

## Project Structure

```
rag-app/
├── backend/
│   ├── app.py              # Flask API + RAG pipeline
│   ├── requirements.txt
│   └── .env                # OPENAI_API_KEY
└── frontend/
    ├── src/
    │   ├── App.jsx         # Main React component
    │   ├── App.css         # Styling
    │   └── main.jsx        # Entry point
    ├── index.html
    ├── package.json
    └── vite.config.js
```

## Author

Khushi Sumani — [GitHub](https://github.com/khushisumani) · [LinkedIn](https://linkedin.com/in/khushisumani)
