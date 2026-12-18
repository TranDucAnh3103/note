const mongoose = require('mongoose');
const Note = require('./models/Note');

async function migrateNoteTextIndex(db) {
  const [keys, options] = Note.schema.indexes().find(([keys]) => keys.title === 'text');
  const notes = db.collection(Note.collection.name);
  const indexes = await notes.indexes().catch((error) => {
    if (error.code === 26) return [];
    throw error;
  });
  const current = indexes.find((index) => index.textIndexVersion);
  if (!current) {
    await notes.createIndex(keys, options);
    return;
  }

  const fields = Object.keys(keys);
  if (
    Object.keys(current.weights).length !== fields.length ||
    fields.some((field) => current.weights[field] !== 1) ||
    current.default_language !== 'english'
  ) {
    throw new Error('Unexpected notes text index configuration');
  }
  if (current.name === options.name && current.language_override === options.language_override) return;
  if (
    current.name !== 'title_text_content_text_tags_text' ||
    !['language', options.language_override].includes(current.language_override)
  ) {
    throw new Error('Unexpected notes text index name or language override');
  }

  // The replacement has a distinct name, so a concurrent starter can only drop the old index.
  const dropped = await notes.dropIndex(current.name).then(() => true).catch((error) => {
    if (error.code === 27) return false;
    throw error;
  });
  try {
    await notes.createIndex(keys, options);
  } catch (error) {
    if (dropped) {
      try {
        await notes.createIndex(keys, {
          name: current.name,
          default_language: current.default_language,
          language_override: current.language_override,
          textIndexVersion: current.textIndexVersion,
        });
      } catch (rollbackError) {
        throw new AggregateError([error, rollbackError], 'Failed to replace or restore notes text index');
      }
    }
    throw error;
  }
}

async function prepareNoteTextIndex(uri) {
  // The application connection must stay closed until the legacy index has been replaced.
  const client = new mongoose.mongo.MongoClient(uri);
  try {
    await client.connect();
    await migrateNoteTextIndex(client.db());
  } finally {
    await client.close();
  }
}

if (require.main === module) {
  if (process.env.NODE_ENV !== 'production') require('dotenv').config();
  prepareNoteTextIndex(process.env.MONGO_URI).then(() => {
    console.log('MemoStack text index is ready');
  }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { migrateNoteTextIndex, prepareNoteTextIndex };
