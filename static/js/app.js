const topicForm = document.getElementById("topic-form");
const entryForm = document.getElementById("entry-form");
const habitForm = document.getElementById("habit-form");
const topicCards = document.getElementById("topic-cards");
const habitCards = document.getElementById("habit-cards");
const entryTableBody = document.getElementById("entry-table-body");
const habitTableBody = document.getElementById("habit-table-body");
const topicSelect = document.getElementById("entry-topic");
const topicCount = document.getElementById("topic-count");
const entryCount = document.getElementById("entry-count");
const habitCount = document.getElementById("habit-count");
const todayCount = document.getElementById("today-count");
const scrollButton = document.getElementById("scroll-dashboard");

let state = {
  topics: [],
  entries: [],
  habits: [],
  records: [],
};

const todayDate = new Date().toISOString().slice(0, 10);

function kebabCase(value) {
  return value.toString().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

async function loadState() {
  const response = await fetch("/api/state");
  if (!response.ok) return;
  state = await response.json();
  render();
}

function render() {
  renderMetrics();
  renderTopics();
  renderEntries();
  renderHabits();
  fillTopicSelect();
  fillTodayCount();
}

function renderMetrics() {
  topicCount.textContent = state.topics.length;
  entryCount.textContent = state.entries.length;
  habitCount.textContent = state.habits.length;
  todayCount.textContent = state.records.filter((record) => record.record_date === todayDate && record.completed === 1).length;
}

function calculateAverageProgress(topicId) {
  const entries = state.entries.filter((entry) => entry.topic_id === topicId);
  if (!entries.length) return 0;
  const sum = entries.reduce((acc, entry) => acc + entry.progress, 0);
  return Math.round(sum / entries.length);
}

function renderTopics() {
  topicCards.innerHTML = "";
  state.topics.forEach((topic) => {
    const average = calculateAverageProgress(topic.id);
    const card = document.createElement("article");
    card.className = "topic-card";
    card.innerHTML = `
      <div class="topic-head">
        <div>
          <h3>${topic.name}</h3>
          <span class="tag"><span class="tag-dot" style="background:${topic.color}"></span>${average}% average</span>
        </div>
        <span class="tag" style="border-color: ${topic.color}; color: ${topic.color};">Topic</span>
      </div>
      <div class="topic-info">
        <p class="progress-label">Progress average for ${topic.name}</p>
        <div class="progress-bar"><div class="progress-fill" style="width:${average}%; background:${topic.color};"></div></div>
      </div>
    `;
    topicCards.appendChild(card);
  });
}

function renderEntries() {
  entryTableBody.innerHTML = "";
  if (!state.entries.length) {
    entryTableBody.innerHTML = '<tr><td colspan="4" style="color: var(--muted);">No entries yet. Start by adding progress for a topic.</td></tr>';
    return;
  }
  state.entries.forEach((entry) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${entry.entry_date}</td>
      <td>${entry.topic_name}</td>
      <td>${entry.progress}%</td>
      <td>${entry.note || "—"}</td>
    `;
    entryTableBody.appendChild(row);
  });
}

function renderHabits() {
  habitCards.innerHTML = "";
  if (!state.habits.length) {
    habitCards.innerHTML = `<div class="card"><p style="color: var(--muted); margin: 0;">Add a habit to start building your streak.</p></div>`;
    habitTableBody.innerHTML = "";
    return;
  }
  state.habits.forEach((habit) => {
    const records = state.records.filter((record) => record.habit_id === habit.id);
    const streak = records.filter((record) => record.completed === 1).length;
    const todayRecord = records.find((record) => record.record_date === todayDate);
    const active = todayRecord ? todayRecord.completed === 1 : false;
    const card = document.createElement("article");
    card.className = "habit-card";
    card.innerHTML = `
      <div class="habit-head">
        <div>
          <h3>${habit.name}</h3>
          <p class="progress-label">Streak: ${streak} days</p>
        </div>
        <button class="button ${active ? "button-primary" : "button-secondary"}" onclick="toggleHabit(${habit.id}, ${active ? 0 : 1})">${active ? "Done today" : "Mark done"}</button>
      </div>
      <div class="habit-info">
        <p class="progress-label">Today's status: <strong>${active ? "Completed" : "Pending"}</strong></p>
      </div>
    `;
    habitCards.appendChild(card);
  });

  habitTableBody.innerHTML = "";
  const recent = state.records.slice(0, 12);
  if (!recent.length) {
    habitTableBody.innerHTML = '<tr><td colspan="3" style="color: var(--muted);">No habit records yet.</td></tr>';
    return;
  }
  recent.forEach((record) => {
    const habit = state.habits.find((item) => item.id === record.habit_id);
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${record.record_date}</td>
      <td>${habit ? habit.name : "Unknown"}</td>
      <td>${record.completed === 1 ? "✅ Completed" : "—"}</td>
    `;
    habitTableBody.appendChild(row);
  });
}

function fillTopicSelect() {
  topicSelect.innerHTML = '<option value="">Select a topic</option>';
  state.topics.forEach((topic) => {
    const option = document.createElement("option");
    option.value = topic.id;
    option.textContent = topic.name;
    topicSelect.appendChild(option);
  });
}

function fillTodayCount() {
  document.getElementById("entry-date").value = todayDate;
}

async function submitTopic(event) {
  event.preventDefault();
  const name = document.getElementById("topic-name").value.trim();
  const color = document.getElementById("topic-color").value;
  if (!name) return;
  await fetch("/api/topics", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, color }),
  });
  topicForm.reset();
  document.getElementById("topic-color").value = "#4f46e5";
  loadState();
}

async function submitEntry(event) {
  event.preventDefault();
  const topic_id = Number(topicSelect.value);
  const progress = Number(document.getElementById("entry-progress").value);
  const note = document.getElementById("entry-note").value;
  const entry_date = document.getElementById("entry-date").value || todayDate;
  if (!topic_id) return;
  await fetch("/api/topic-entries", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topic_id, progress, note, entry_date }),
  });
  entryForm.reset();
  document.getElementById("entry-date").value = todayDate;
  loadState();
}

async function submitHabit(event) {
  event.preventDefault();
  const name = document.getElementById("habit-name").value.trim();
  if (!name) return;
  await fetch("/api/habits", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name }),
  });
  habitForm.reset();
  loadState();
}

async function toggleHabit(habit_id, completed) {
  await fetch("/api/habit-record", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ habit_id, record_date: todayDate, completed }),
  });
  loadState();
}

scrollButton.addEventListener("click", () => {
  document.getElementById("dashboard").scrollIntoView({ behavior: "smooth" });
});

topicForm.addEventListener("submit", submitTopic);
entryForm.addEventListener("submit", submitEntry);
habitForm.addEventListener("submit", submitHabit);

window.toggleHabit = toggleHabit;

loadState();
