<script setup lang="ts">
import { onMounted, ref } from "vue";

import { createNote, fetchHealth, fetchNotes } from "./api";
import type { Note } from "./api";

const notes = ref<Array<Note>>([]);
const title = ref("");
const content = ref("");
const health = ref("checking");
const errorMessage = ref("");
const loading = ref(false);

async function loadPage() {
  loading.value = true;
  errorMessage.value = "";

  try {
    const healthResult = await fetchHealth();
    health.value = healthResult.ok ? "ok" : "down";
  } catch {
    health.value = "down";
  }

  try {
    notes.value = await fetchNotes();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "failed to load";
  } finally {
    loading.value = false;
  }
}

async function submitNote() {
  errorMessage.value = "";

  try {
    await createNote({ title: title.value, content: content.value });
    title.value = "";
    content.value = "";
    await loadPage();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "failed to create note";
  }
}

onMounted(() => {
  void loadPage();
});
</script>

<template>
  <main class="page">
    <header>
      <h1>small-fantasy</h1>
      <p class="health">API health: {{ health }}</p>
    </header>

    <form class="composer" @submit.prevent="submitNote">
      <label>
        Title
        <input v-model="title" name="title" required maxlength="255" />
      </label>
      <label>
        Content
        <textarea v-model="content" name="content" rows="3" />
      </label>
      <button type="submit">Add note</button>
    </form>

    <p v-if="errorMessage" class="error">{{ errorMessage }}</p>
    <p v-else-if="loading">Loading notes...</p>
    <p v-else-if="notes.length === 0">No notes yet.</p>

    <ul v-else class="notes">
      <li v-for="note in notes" :key="note.id">
        <h2>{{ note.title }}</h2>
        <p>{{ note.content || "No content" }}</p>
      </li>
    </ul>
  </main>
</template>
