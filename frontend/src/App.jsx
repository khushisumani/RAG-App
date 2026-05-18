import { useState, useRef, useEffect } from "react";
import "./App.css";

const API = "http://localhost:5001";

function App() {
  const [status, setStatus] = useState({ ready: false, document: null });
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState(null);
  const fileRef = useRef();
  const bottomRef = useRef();
  const inputRef = useRef();

  useEffect(() => {
    fetch(`${API}/status`)
      .then(r => r.json())
      .then(setStatus)
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const uploadFile = async (file) => {
    if (!file || !file.name.endsWith(".pdf")) {
      setError("Please upload a PDF file.");
      return;
    }
    setError(null);
    setUploading(true);
    setMessages([]);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch(`${API}/upload`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setStatus({ ready: true, document: data.filename });
      setMessages([{
        role: "assistant",
        content: `Document loaded! I've read **${data.filename}** and I'm ready to answer your questions. Ask me anything about it.`,
        sources: []
      }]);
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    uploadFile(e.dataTransfer.files[0]);
  };

  const ask = async () => {
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    setError(null);
    setMessages(prev => [...prev, { role: "user", content: q }]);
    setLoading(true);
    try {
      const res = await fetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages(prev => [...prev, {
        role: "assistant",
        content: data.answer,
        sources: data.sources
      }]);
    } catch (e) {
      setError(e.message);
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const reset = async () => {
    await fetch(`${API}/reset`, { method: "POST" });
    setStatus({ ready: false, document: null });
    setMessages([]);
    setError(null);
    setInput("");
  };

  const renderContent = (text) => {
    return text
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n/g, "<br/>");
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="logo">
            <span className="logo-icon">◈</span>
            <span className="logo-text">DocMind</span>
          </div>
          <p className="logo-sub">RAG-powered document Q&A</p>

          <div
            className={`drop-zone ${dragOver ? "drag-over" : ""} ${uploading ? "uploading" : ""}`}
            onDragOver={e => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current.click()}
          >
            <input
              ref={fileRef}
              type="file"
              accept=".pdf"
              style={{ display: "none" }}
              onChange={e => uploadFile(e.target.files[0])}
            />
            {uploading ? (
              <>
                <div className="spinner" />
                <p>Processing PDF...</p>
              </>
            ) : (
              <>
                <span className="drop-icon">⬆</span>
                <p>{dragOver ? "Drop to upload" : "Upload PDF"}</p>
                <p className="drop-hint">drag & drop or click</p>
              </>
            )}
          </div>

          {status.document && (
            <div className="doc-badge">
              <span className="doc-icon">📄</span>
              <span className="doc-name">{status.document}</span>
            </div>
          )}

          {error && <div className="error-box">{error}</div>}
        </div>

        <div className="sidebar-bottom">
          {status.ready && (
            <button className="reset-btn" onClick={reset}>
              ↺ New document
            </button>
          )}
          <p className="tech-stack">Flask · LangChain · FAISS · OpenAI</p>
        </div>
      </aside>

      <main className="chat-area">
        {messages.length === 0 && !status.ready && (
          <div className="empty-state">
            <div className="empty-icon">◈</div>
            <h2>Upload a document to begin</h2>
            <p>Ask questions about any PDF — research papers,<br />reports, contracts, textbooks, anything.</p>
            <div className="feature-pills">
              <span>Semantic search</span>
              <span>Source citations</span>
              <span>Multi-turn chat</span>
            </div>
          </div>
        )}

        <div className="messages">
          {messages.map((msg, i) => (
            <div key={i} className={`message ${msg.role}`}>
              <div className="message-avatar">
                {msg.role === "user" ? "K" : "◈"}
              </div>
              <div className="message-body">
                <div
                  className="message-text"
                  dangerouslySetInnerHTML={{ __html: renderContent(msg.content) }}
                />
                {msg.sources && msg.sources.length > 0 && (
                  <div className="sources">
                    {msg.sources.map(p => (
                      <span key={p} className="source-pill">p. {p}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="message assistant">
              <div className="message-avatar">◈</div>
              <div className="message-body">
                <div className="typing">
                  <span /><span /><span />
                </div>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="input-row">
          <input
            ref={inputRef}
            className="chat-input"
            type="text"
            placeholder={status.ready ? "Ask anything about your document..." : "Upload a PDF to start asking questions"}
            value={input}
            disabled={!status.ready || loading}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && ask()}
          />
          <button
            className="send-btn"
            onClick={ask}
            disabled={!status.ready || loading || !input.trim()}
          >
            ↑
          </button>
        </div>
      </main>
    </div>
  );
}

export default App;
