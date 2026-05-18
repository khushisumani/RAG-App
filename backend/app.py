import os
import tempfile
from flask import Flask, request, jsonify
from flask_cors import CORS
from langchain_community.document_loaders import PyPDFLoader
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_openai import OpenAIEmbeddings, ChatOpenAI
from langchain_community.vectorstores import FAISS
from langchain.chains import ConversationalRetrievalChain
from langchain.memory import ConversationBufferMemory
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

# Global state (per-session in a real app you'd use session IDs)
vectorstore = None
qa_chain = None
chat_history = []
doc_name = None


def build_rag_chain(file_path):
    """Load PDF, chunk it, embed it, build retrieval QA chain."""
    # 1. Load PDF
    loader = PyPDFLoader(file_path)
    documents = loader.load()

    # 2. Chunk documents
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=1000,
        chunk_overlap=150,
        separators=["\n\n", "\n", ".", " "]
    )
    chunks = splitter.split_documents(documents)

    # 3. Embed and store in FAISS
    embeddings = OpenAIEmbeddings(model="text-embedding-3-small")
    vs = FAISS.from_documents(chunks, embeddings)

    # 4. Build conversational retrieval chain
    llm = ChatOpenAI(model="gpt-4o-mini", temperature=0.2)
    memory = ConversationBufferMemory(
        memory_key="chat_history",
        return_messages=True,
        output_key="answer"
    )
    chain = ConversationalRetrievalChain.from_llm(
        llm=llm,
        retriever=vs.as_retriever(search_kwargs={"k": 4}),
        memory=memory,
        return_source_documents=True,
        verbose=False
    )
    return vs, chain


@app.route("/upload", methods=["POST"])
def upload():
    global vectorstore, qa_chain, chat_history, doc_name

    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400

    file = request.files["file"]
    if not file.filename.endswith(".pdf"):
        return jsonify({"error": "Only PDF files are supported"}), 400

    # Save to temp file
    with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as tmp:
        file.save(tmp.name)
        tmp_path = tmp.name

    try:
        vectorstore, qa_chain = build_rag_chain(tmp_path)
        chat_history = []
        doc_name = file.filename
        os.unlink(tmp_path)
        return jsonify({"message": f"Processed '{file.filename}' successfully", "filename": file.filename})
    except Exception as e:
        os.unlink(tmp_path)
        return jsonify({"error": str(e)}), 500


@app.route("/ask", methods=["POST"])
def ask():
    global qa_chain, chat_history

    if qa_chain is None:
        return jsonify({"error": "No document loaded. Please upload a PDF first."}), 400

    data = request.get_json()
    question = data.get("question", "").strip()
    if not question:
        return jsonify({"error": "Question cannot be empty"}), 400

    try:
        result = qa_chain({"question": question})
        answer = result["answer"]

        # Extract source page numbers
        sources = []
        for doc in result.get("source_documents", []):
            page = doc.metadata.get("page", None)
            if page is not None and page + 1 not in sources:
                sources.append(page + 1)
        sources.sort()

        chat_history.append({"role": "user", "content": question})
        chat_history.append({"role": "assistant", "content": answer, "sources": sources})

        return jsonify({
            "answer": answer,
            "sources": sources
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/history", methods=["GET"])
def history():
    return jsonify({"history": chat_history})


@app.route("/reset", methods=["POST"])
def reset():
    global vectorstore, qa_chain, chat_history, doc_name
    vectorstore = None
    qa_chain = None
    chat_history = []
    doc_name = None
    return jsonify({"message": "Session reset"})


@app.route("/status", methods=["GET"])
def status():
    return jsonify({
        "ready": qa_chain is not None,
        "document": doc_name
    })


if __name__ == "__main__":
    app.run(debug=True, port=5001)
