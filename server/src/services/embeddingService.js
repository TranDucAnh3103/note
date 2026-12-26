const axios = require('axios');
const { pool } = require('../config/supabase');
const config = require('../config');

// Get embeddings using OpenRouter
const generateEmbedding = async (text) => {
  try {
    const response = await axios.post(
      'https://openrouter.ai/api/v1/embeddings',
      {
        model: config.openrouter.embedModel,
        input: text,
      },
      {
        timeout: 10000,
        headers: {
          'Authorization': `Bearer ${config.openrouter.embedKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:5173', // Your site URL
          'X-Title': 'MemoStack', // Your site name
        },
      }
    );

    // Ensure we have data
    if (response.data && response.data.data && response.data.data.length > 0) {
      return response.data.data[0].embedding;
    }
    
    throw new Error('No embedding returned from OpenRouter');
  } catch (error) {
    console.error('Error generating embedding:', error.response?.data || error.message);
    throw new Error('Failed to generate embedding');
  }
};

// Chunk text into smaller pieces
const chunkText = (text, maxLength = 1000) => {
  if (!text) return [];
  const chunks = [];
  let currentChunk = '';
  
  // Split by paragraphs first
  const paragraphs = text.split(/\n\s*\n/);
  
  for (const p of paragraphs) {
    if (currentChunk.length + p.length > maxLength && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = '';
    }
    currentChunk += p + '\n\n';
  }
  
  if (currentChunk.trim().length > 0) {
    chunks.push(currentChunk.trim());
  }
  
  return chunks;
};

// Save chunks and embeddings to pgvector
const processAndStoreNote = async (note) => {
  if (!note || !config.supabase.host || !config.openrouter.embedKey) return;
  const noteId = String(note._id);
  const userId = String(note.userId);
  const version = note.updatedAt ? new Date(note.updatedAt).toISOString() : '';
  const chunks = chunkText(String(note.content || '')).filter((chunk) => chunk.length >= 10);
  const rows = [];
  for (const chunk of chunks) {
    rows.push({ chunk, vector: `[${(await generateEmbedding(chunk)).join(',')}]` });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [noteId]);
    const latest = await client.query(
      "SELECT max(metadata->>'sourceUpdatedAt') AS version FROM note_embeddings WHERE note_id = $1 AND user_id = $2",
      [noteId, userId],
    );
    if (latest.rows[0]?.version && latest.rows[0].version > version) {
      await client.query('ROLLBACK');
      return;
    }
    await client.query('DELETE FROM note_embeddings WHERE note_id = $1 AND user_id = $2', [noteId, userId]);
    for (const row of rows) {
      await client.query(
        'INSERT INTO note_embeddings (note_id, user_id, content_chunk, embedding, metadata) VALUES ($1, $2, $3, $4, $5)',
        [noteId, userId, row.chunk, row.vector, JSON.stringify({
          title: note.title, tags: note.tags || [], sourceUpdatedAt: version,
        })],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
};

// Search similar notes
const searchSimilarNotes = async (userId, query, limit = 5, { throwOnError = false } = {}) => {
  if (!config.supabase.host || !config.openrouter.embedKey) {
    if (throwOnError) throw new Error('Chưa cấu hình tìm kiếm ngữ nghĩa.');
    return [];
  }
  const client = await pool.connect();
  try {
    const queryEmbedding = await generateEmbedding(query);
    
    // Cosine similarity search using pgvector
    const result = await client.query(
      `SELECT 
        note_id, 
        content_chunk, 
        metadata,
        1 - (embedding <=> $1) AS similarity 
       FROM note_embeddings 
       WHERE user_id = $2
       ORDER BY embedding <=> $1
       LIMIT $3`,
      [`[${queryEmbedding.join(',')}]`, userId.toString(), limit]
    );
    
    return result.rows;
  } catch (error) {
    console.error('Error searching similar notes:', error.message);
    if (throwOnError) throw error;
    return [];
  } finally {
    client.release();
  }
};

// Delete note embeddings
const deleteNoteEmbeddings = async (noteId) => {
  const client = await pool.connect();
  try {
    await client.query('DELETE FROM note_embeddings WHERE note_id = $1', [noteId.toString()]);
  } catch (error) {
    console.error('Error deleting note embeddings:', error);
  } finally {
    client.release();
  }
};

module.exports = {
  processAndStoreNote,
  searchSimilarNotes,
  deleteNoteEmbeddings,
  generateEmbedding
};
