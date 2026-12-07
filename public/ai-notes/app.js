const progressBar = document.querySelector("#reading-progress-bar");
const navLinks = [...document.querySelectorAll(".site-nav a")];
const tocLinks = [...document.querySelectorAll(".toc a")];
const sections = [...document.querySelectorAll("main section[id]")];
const menuButton = document.querySelector(".menu-button");
const siteNav = document.querySelector("#site-nav");

const STORAGE_KEY = "ai-course-notebook-v1";
const categories = ["课堂笔记", "概念卡片", "例题", "复习清单", "项目想法", "其他"];

const newNoteButton = document.querySelector("#new-note-button");
const emptyNewNoteButton = document.querySelector("#empty-new-note-button");
const noteSearch = document.querySelector("#note-search");
const noteFilter = document.querySelector("#note-filter");
const noteList = document.querySelector("#note-list");
const noteEmptyState = document.querySelector("#note-empty-state");
const noteCount = document.querySelector("#note-count");
const noteStatus = document.querySelector("#note-status");
const exportNotesButton = document.querySelector("#export-notes-button");
const exportBackupButton = document.querySelector("#export-backup-button");
const importBackupButton = document.querySelector("#import-backup-button");
const importFile = document.querySelector("#import-file");
const noteDialog = document.querySelector("#note-dialog");
const noteForm = document.querySelector("#note-form");
const noteDialogTitle = document.querySelector("#note-dialog-title");
const closeNoteDialog = document.querySelector("#close-note-dialog");
const cancelNoteButton = document.querySelector("#cancel-note-button");
const deleteNoteButton = document.querySelector("#delete-note-button");
const noteId = document.querySelector("#note-id");
const noteTitle = document.querySelector("#note-title");
const noteCategoryInput = document.querySelector("#note-category");
const noteTags = document.querySelector("#note-tags");
const noteContent = document.querySelector("#note-content");

let storageAvailable = true;
let statusTimer;
let notes = loadNotes();

function updateReadingState() {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  const progress = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
  if (progressBar) {
    progressBar.style.width = `${Math.min(100, Math.max(0, progress))}%`;
  }

  let currentId = sections[0]?.id;
  for (const section of sections) {
    if (section.getBoundingClientRect().top <= 150) {
      currentId = section.id;
    }
  }

  [...navLinks, ...tocLinks].forEach((link) => {
    link.classList.toggle("active", link.getAttribute("href") === `#${currentId}`);
  });
}

function normalizeNote(value) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const title = String(value.title ?? "").trim().slice(0, 120);
  const content = String(value.content ?? "").trim();
  if (!title || !content) {
    return null;
  }

  const createdAt = Number.isNaN(new Date(value.createdAt).getTime())
    ? new Date().toISOString()
    : new Date(value.createdAt).toISOString();
  const updatedAt = Number.isNaN(new Date(value.updatedAt).getTime())
    ? createdAt
    : new Date(value.updatedAt).toISOString();
  const tagsValue = Array.isArray(value.tags) ? value.tags.join(", ") : String(value.tags ?? "");

  return {
    id: String(value.id || createNoteId()),
    title,
    category: categories.includes(value.category) ? value.category : "其他",
    tags: tagsValue.trim().slice(0, 120),
    content,
    createdAt,
    updatedAt
  };
}

function loadNotes() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return [];
    }

    const parsed = JSON.parse(saved);
    const savedNotes = Array.isArray(parsed) ? parsed : parsed.notes;
    if (!Array.isArray(savedNotes)) {
      return [];
    }

    return savedNotes.map(normalizeNote).filter(Boolean);
  } catch (error) {
    storageAvailable = false;
    return [];
  }
}

function persistNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 1,
      notes
    }));
    storageAvailable = true;
    return true;
  } catch (error) {
    storageAvailable = false;
    showStatus("浏览器禁止本地存储，本次修改可能无法保留。", true);
    return false;
  }
}

function createNoteId() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  return `note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function showStatus(message, isError = false) {
  if (!noteStatus) {
    return;
  }

  window.clearTimeout(statusTimer);
  noteStatus.textContent = message;
  noteStatus.classList.toggle("is-error", isError);
  statusTimer = window.setTimeout(() => {
    noteStatus.textContent = "";
    noteStatus.classList.remove("is-error");
  }, 4000);
}

function formatNoteDate(value) {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(value));
}

function getNoteTags(note) {
  return note.tags
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function noteMatchesSearch(note, query) {
  if (!query) {
    return true;
  }

  const searchable = `${note.title} ${note.content} ${note.tags} ${note.category}`.toLocaleLowerCase("zh-CN");
  return searchable.includes(query.toLocaleLowerCase("zh-CN"));
}

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function createNoteCard(note) {
  const card = createElement("article", "user-note");
  card.dataset.noteId = note.id;

  const cardTop = createElement("div", "note-card-top");
  cardTop.append(
    createElement("span", "note-category", note.category),
    createElement("time", "note-date", formatNoteDate(note.updatedAt))
  );
  cardTop.querySelector("time").dateTime = note.updatedAt;

  const title = createElement("h3", "", note.title);
  const preview = createElement("p", "note-preview", note.content);

  const tagList = createElement("div", "note-tags");
  getNoteTags(note).slice(0, 5).forEach((tag) => {
    tagList.append(createElement("span", "note-tag", `#${tag}`));
  });

  const footer = createElement("div", "note-card-footer");
  const editButton = createElement("button", "note-card-action", "编辑");
  editButton.type = "button";
  editButton.dataset.action = "edit";
  const removeButton = createElement("button", "note-card-action delete", "删除");
  removeButton.type = "button";
  removeButton.dataset.action = "delete";
  footer.append(editButton, removeButton);

  card.append(cardTop, title, preview);
  if (tagList.childElementCount) {
    card.append(tagList);
  }
  card.append(footer);
  return card;
}

function renderNotes() {
  if (!noteList || !noteEmptyState || !noteCount) {
    return;
  }

  const query = noteSearch?.value.trim() ?? "";
  const selectedCategory = noteFilter?.value ?? "全部";
  const filteredNotes = notes
    .filter((note) => selectedCategory === "全部" || note.category === selectedCategory)
    .filter((note) => noteMatchesSearch(note, query))
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

  noteList.replaceChildren(...filteredNotes.map(createNoteCard));
  noteEmptyState.hidden = filteredNotes.length > 0;

  if (!notes.length) {
    noteCount.textContent = "还没有个人笔记";
  } else if (filteredNotes.length === notes.length) {
    noteCount.textContent = `共 ${notes.length} 条笔记`;
  } else {
    noteCount.textContent = `找到 ${filteredNotes.length} 条，共 ${notes.length} 条笔记`;
  }

  if (notes.length && !filteredNotes.length) {
    noteEmptyState.hidden = false;
    noteEmptyState.querySelector("h3").textContent = "没有找到匹配的笔记";
    noteEmptyState.querySelector("p").textContent = "试试更换关键词或分类。";
    document.querySelector("#empty-new-note-button").hidden = true;
  } else {
    noteEmptyState.querySelector("h3").textContent = "从第一条笔记开始";
    noteEmptyState.querySelector("p").textContent = "记下今天课上的一个概念、一道例题，或者还没想明白的问题。";
    document.querySelector("#empty-new-note-button").hidden = false;
  }
}

function openNoteEditor(note = null) {
  if (!noteDialog || !noteForm) {
    return;
  }

  noteForm.reset();
  noteId.value = note?.id ?? "";
  noteTitle.value = note?.title ?? "";
  noteCategoryInput.value = note?.category ?? "课堂笔记";
  noteTags.value = note?.tags ?? "";
  noteContent.value = note?.content ?? "";
  noteDialogTitle.textContent = note ? "编辑笔记" : "新建笔记";
  deleteNoteButton.hidden = !note;

  if (typeof noteDialog.showModal === "function") {
    noteDialog.showModal();
  } else {
    noteDialog.setAttribute("open", "");
  }

  window.setTimeout(() => noteTitle.focus(), 0);
}

function closeNoteEditor() {
  if (!noteDialog) {
    return;
  }

  if (typeof noteDialog.close === "function") {
    noteDialog.close();
  } else {
    noteDialog.removeAttribute("open");
  }
}

function saveNote(event) {
  event.preventDefault();
  const title = noteTitle.value.trim();
  const content = noteContent.value.trim();

  if (!title || !content) {
    showStatus("标题和正文不能为空。", true);
    (!title ? noteTitle : noteContent).focus();
    return;
  }

  const existingIndex = notes.findIndex((note) => note.id === noteId.value);
  const now = new Date().toISOString();
  const savedNote = normalizeNote({
    id: noteId.value || createNoteId(),
    title,
    category: noteCategoryInput.value,
    tags: noteTags.value,
    content,
    createdAt: existingIndex >= 0 ? notes[existingIndex].createdAt : now,
    updatedAt: now
  });

  if (existingIndex >= 0) {
    notes.splice(existingIndex, 1, savedNote);
  } else {
    notes.unshift(savedNote);
  }

  persistNotes();
  renderNotes();
  closeNoteEditor();
  showStatus(existingIndex >= 0 ? "笔记已更新" : "笔记已保存");
}

function deleteNoteById(id) {
  const note = notes.find((item) => item.id === id);
  if (!note || !window.confirm(`确定删除“${note.title}”吗？此操作无法撤销。`)) {
    return;
  }

  notes = notes.filter((item) => item.id !== id);
  persistNotes();
  renderNotes();
  closeNoteEditor();
  showStatus("笔记已删除");
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportMarkdown() {
  if (!notes.length) {
    showStatus("还没有可以导出的笔记。", true);
    return;
  }

  const orderedNotes = [...notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  const markdown = [
    "# 人工智能课程 · 我的笔记",
    "",
    `> 导出时间：${new Date().toLocaleString("zh-CN")}`,
    "",
    ...orderedNotes.flatMap((note) => [
      `## ${note.title}`,
      "",
      `- 分类：${note.category}`,
      note.tags ? `- 标签：${note.tags}` : null,
      `- 更新时间：${formatNoteDate(note.updatedAt)}`,
      "",
      note.content,
      "",
      "---",
      ""
    ].filter((line) => line !== null))
  ].join("\n");

  downloadFile(`ai-course-notes-${new Date().toISOString().slice(0, 10)}.md`, markdown, "text/markdown;charset=utf-8");
  showStatus("Markdown 笔记已导出");
}

function exportBackup() {
  if (!notes.length) {
    showStatus("还没有可以备份的笔记。", true);
    return;
  }

  const backup = JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), notes }, null, 2);
  downloadFile(`ai-course-notes-backup-${new Date().toISOString().slice(0, 10)}.json`, backup, "application/json;charset=utf-8");
  showStatus("笔记备份已导出");
}

async function importBackup(file) {
  try {
    const parsed = JSON.parse(await file.text());
    const rawNotes = Array.isArray(parsed) ? parsed : parsed.notes;
    if (!Array.isArray(rawNotes)) {
      throw new Error("backup-format");
    }

    const importedNotes = rawNotes.map(normalizeNote).filter(Boolean);
    if (!importedNotes.length) {
      throw new Error("empty-backup");
    }

    const shouldReplace = !notes.length || window.confirm(
      `备份中有 ${importedNotes.length} 条笔记，导入后会替换当前 ${notes.length} 条笔记。是否继续？`
    );
    if (!shouldReplace) {
      return;
    }

    notes = importedNotes;
    persistNotes();
    renderNotes();
    showStatus(`已导入 ${notes.length} 条笔记`);
  } catch (error) {
    showStatus("导入失败：请选择由本网站导出的 JSON 备份。", true);
  }
}

menuButton?.addEventListener("click", () => {
  const isOpen = siteNav.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
});

siteNav?.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    siteNav.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
  }
});

newNoteButton?.addEventListener("click", () => openNoteEditor());
emptyNewNoteButton?.addEventListener("click", () => openNoteEditor());
closeNoteDialog?.addEventListener("click", closeNoteEditor);
cancelNoteButton?.addEventListener("click", closeNoteEditor);
noteDialog?.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeNoteEditor();
});
noteDialog?.addEventListener("click", (event) => {
  if (event.target === noteDialog) {
    closeNoteEditor();
  }
});
noteForm?.addEventListener("submit", saveNote);
noteContent?.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    noteForm.requestSubmit();
  }
});
deleteNoteButton?.addEventListener("click", () => deleteNoteById(noteId.value));
noteSearch?.addEventListener("input", renderNotes);
noteFilter?.addEventListener("change", renderNotes);
noteList?.addEventListener("click", (event) => {
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) {
    return;
  }

  const card = actionButton.closest("[data-note-id]");
  const note = notes.find((item) => item.id === card?.dataset.noteId);
  if (!note) {
    return;
  }

  if (actionButton.dataset.action === "edit") {
    openNoteEditor(note);
  } else if (actionButton.dataset.action === "delete") {
    deleteNoteById(note.id);
  }
});
exportNotesButton?.addEventListener("click", exportMarkdown);
exportBackupButton?.addEventListener("click", exportBackup);
importBackupButton?.addEventListener("click", () => importFile?.click());
importFile?.addEventListener("change", async () => {
  const [file] = importFile.files;
  if (file) {
    await importBackup(file);
  }
  importFile.value = "";
});

window.addEventListener("scroll", updateReadingState, { passive: true });
window.addEventListener("resize", updateReadingState);
renderNotes();
if (!storageAvailable) {
  showStatus("浏览器禁止本地存储，请导出备份保存笔记。", true);
}
updateReadingState();
