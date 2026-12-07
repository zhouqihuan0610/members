import { useEffect, useMemo, useState, type ReactNode } from "react";
import DOMPurify from "dompurify";
import { marked } from "marked";
import type { Assignment, SiteContent, Submission } from "./types";

marked.setOptions({ gfm: true, breaks: false });

const DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  month: "short",
  day: "numeric",
});

type Filter = "all" | "open" | "closed";
type Route = { page: "home" } | { page: "assignment" | "submit"; id: string };

function Icon({
  name,
  size = 18,
  strokeWidth = 1.8,
}: {
  name:
    | "arrow"
    | "book"
    | "check"
    | "chevron"
    | "clock"
    | "file"
    | "github"
    | "pr"
    | "search"
    | "users"
    | "x";
  size?: number;
  strokeWidth?: number;
}) {
  const paths: Record<typeof name, ReactNode> = {
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    book: (
      <>
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    file: (
      <>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
        <path d="M14 2v6h6M8 13h8M8 17h6" />
      </>
    ),
    github: (
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3.3-.4 6.8-1.6 6.8-7.3A5.7 5.7 0 0 0 19.3 3 5.3 5.3 0 0 0 19.1 0S18.4-.2 15 1.5a13.4 13.4 0 0 0-7 0C4.6-.2 3.9 0 3.9 0a5.3 5.3 0 0 0-.2 3A5.7 5.7 0 0 0 2.2 7c0 5.7 3.5 6.9 6.8 7.3A4.8 4.8 0 0 0 8 18v4" />
    ),
    pr: (
      <>
        <circle cx="6" cy="5" r="2" />
        <circle cx="6" cy="19" r="2" />
        <circle cx="18" cy="19" r="2" />
        <path d="M6 7v10M18 17V9a3 3 0 0 0-3-3h-4" />
        <path d="m13 8-2-2 2-2" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    x: <path d="m6 6 12 12M18 6 6 18" />,
  };

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function Markdown({ source }: { source: string }) {
  const html = useMemo(() => {
    const parsed = marked.parse(source) as string;
    return DOMPurify.sanitize(parsed, { USE_PROFILES: { html: true } });
  }, [source]);

  return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}

function formatDate(value: string) {
  return DATE_FORMATTER.format(new Date(value));
}

function formatShortDate(value: string) {
  return SHORT_DATE_FORMATTER.format(new Date(value));
}

function isAssignmentOpen(assignment: Assignment, now = Date.now()) {
  return assignment.status === "open" && new Date(assignment.due).getTime() >= now;
}

function isLate(submission: Submission, assignment: Assignment) {
  return new Date(submission.submittedAt).getTime() > new Date(assignment.due).getTime();
}

function encodePath(filePath: string) {
  return filePath.split("/").map(encodeURIComponent).join("/");
}

function parseRoute(): Route {
  const match = /^#\/(assignment|submit)\/([a-z0-9-]+)$/u.exec(window.location.hash);
  if (!match) {
    return { page: "home" };
  }
  return { page: match[1] as "assignment" | "submit", id: match[2] };
}

function goHome() {
  window.location.hash = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function App() {
  const [content, setContent] = useState<SiteContent | null>(null);
  const [error, setError] = useState("");
  const [route, setRoute] = useState(parseRoute);
  const [activeSubmission, setActiveSubmission] = useState<Submission | null>(null);

  useEffect(() => {
    const onRouteChange = () => {
      setRoute(parseRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onRouteChange);
    return () => window.removeEventListener("hashchange", onRouteChange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch(`${import.meta.env.BASE_URL}content.json`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`无法加载课程内容（HTTP ${response.status}）`);
        }
        return response.json() as Promise<SiteContent>;
      })
      .then((data) => {
        if (!cancelled) {
          setContent(data);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "课程内容加载失败");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("modal-open", Boolean(activeSubmission));
    return () => document.body.classList.remove("modal-open");
  }, [activeSubmission]);

  useEffect(() => {
    if (!content) {
      return;
    }
    const assignment =
      route.page === "home"
        ? undefined
        : content.assignments.find((item) => item.id === route.id);
    document.title = assignment
      ? `${route.page === "submit" ? "提交" : assignment.title} · ${content.config.title}`
      : `${content.config.title} · ${content.config.subtitle}`;
  }, [content, route]);

  if (error) {
    return (
      <div className="status-page">
        <div className="status-mark">!</div>
        <h1>页面暂时无法加载</h1>
        <p>{error}</p>
        <button className="button button-dark" onClick={() => window.location.reload()}>
          重新加载
        </button>
      </div>
    );
  }

  if (!content) {
    return (
      <div className="status-page loading-page">
        <div className="loading-mark">
          <span />
          <span />
          <span />
        </div>
        <p>正在整理课程作业…</p>
      </div>
    );
  }

  const assignment =
    route.page === "home"
      ? undefined
      : content.assignments.find((item) => item.id === route.id);
  const repositoryUrl = `https://github.com/${content.config.repository}`;

  return (
    <div className="app-shell">
      <SiteHeader content={content} repositoryUrl={repositoryUrl} />
      {route.page === "submit" ? (
        <SubmissionComposer
          assignment={assignment}
          submissions={content.submissions}
          repositoryUrl={repositoryUrl}
        />
      ) : route.page === "assignment" ? (
        <AssignmentPage
          assignment={assignment}
          content={content}
          repositoryUrl={repositoryUrl}
          onOpenSubmission={setActiveSubmission}
        />
      ) : (
        <Home content={content} repositoryUrl={repositoryUrl} />
      )}
      <SiteFooter content={content} repositoryUrl={repositoryUrl} />
      {activeSubmission && (
        <SubmissionModal
          submission={activeSubmission}
          assignment={content.assignments.find(
            (item) => item.id === activeSubmission.assignment,
          )}
          repositoryUrl={repositoryUrl}
          onClose={() => setActiveSubmission(null)}
        />
      )}
    </div>
  );
}

function SiteHeader({
  content,
  repositoryUrl,
}: {
  content: SiteContent;
  repositoryUrl: string;
}) {
  const goToGuide = () => {
    if (window.location.hash && window.location.hash !== "#submit-guide") {
      window.location.hash = "";
    }
    window.setTimeout(() => {
      document.getElementById("submit-guide")?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={goHome} aria-label="返回首页">
          <span className="brand-mark">D2</span>
          <span className="brand-copy">
            <strong>{content.config.shortTitle}</strong>
            <small>{content.config.subtitle}</small>
          </span>
        </button>
        <nav className="main-nav" aria-label="主导航">
          <button onClick={goHome}>作业列表</button>
          <button onClick={goToGuide}>提交指南</button>
          <a href="ai-notes/">AI 笔记</a>
          <a
            href={repositoryUrl}
            target="_blank"
            rel="noreferrer"
            className="repo-link"
            aria-label="打开 GitHub 仓库"
          >
            <Icon name="github" size={17} />
            <span>GitHub</span>
          </a>
        </nav>
      </div>
    </header>
  );
}

function Home({ content, repositoryUrl }: { content: SiteContent; repositoryUrl: string }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const now = Date.now();
  const openCount = content.assignments.filter((assignment) =>
    isAssignmentOpen(assignment, now),
  ).length;
  const contributorCount = new Set(content.submissions.map((item) => item.github)).size;
  const filteredAssignments = content.assignments.filter((assignment) => {
    const matchesSearch = `${assignment.title} ${assignment.description}`
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const open = isAssignmentOpen(assignment, now);
    const matchesFilter =
      filter === "all" || (filter === "open" && open) || (filter === "closed" && !open);
    return matchesSearch && matchesFilter;
  });

  return (
    <main>
      <section className="hero">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">
              <span />
              {content.config.semester} · HOMEWORK
            </p>
            <h1>
              把每次思考，
              <br />
              <em>认真交给世界。</em>
            </h1>
            <p className="hero-lead">{content.config.description}</p>
            <div className="hero-actions">
              <a className="button button-primary" href="#assignments">
                查看课程作业
                <Icon name="arrow" size={17} />
              </a>
              <a className="text-link" href="#submit-guide">
                了解提交流程
              </a>
            </div>
          </div>
          <WorkflowIllustration />
        </div>
        <div className="hero-stats">
          <Stat value={String(content.assignments.length).padStart(2, "0")} label="课程作业" />
          <Stat value={String(openCount).padStart(2, "0")} label="正在开放" />
          <Stat value={String(content.submissions.length).padStart(2, "0")} label="已合并提交" />
          <Stat value={String(contributorCount).padStart(2, "0")} label="参与同学" />
        </div>
      </section>

      <section className="content-section assignments-section" id="assignments">
        <div className="section-heading">
          <div>
            <p className="section-kicker">ASSIGNMENTS</p>
            <h2>课程作业</h2>
          </div>
          <p>选择一个作业，阅读要求后通过 Pull Request 提交。</p>
        </div>
        <div className="assignment-toolbar">
          <div className="filter-tabs" role="tablist" aria-label="作业状态筛选">
            {(
              [
                ["all", "全部"],
                ["open", "进行中"],
                ["closed", "已截止"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                role="tab"
                aria-selected={filter === value}
                className={filter === value ? "active" : ""}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="search-field">
            <Icon name="search" size={18} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="搜索作业…"
              aria-label="搜索作业"
            />
          </label>
        </div>
        {filteredAssignments.length ? (
          <div className="assignment-grid">
            {filteredAssignments.map((assignment, index) => (
              <AssignmentCard key={assignment.id} assignment={assignment} index={index} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Icon name="book" size={28} />
            <h3>没有找到匹配的作业</h3>
            <p>换一个关键词或状态试试。</p>
          </div>
        )}
      </section>

      <SubmitGuide repositoryUrl={repositoryUrl} />
    </main>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function WorkflowIllustration() {
  return (
    <div className="workflow-art" aria-label="提交步骤：编写 Markdown、发起 PR、自动校验、合并发布">
      <div className="workflow-orbit" />
      <div className="workflow-card workflow-card-main">
        <div className="file-window-head">
          <span className="window-dots">
            <i />
            <i />
            <i />
          </span>
          <span>homework.md</span>
          <Icon name="file" size={14} />
        </div>
        <div className="code-lines">
          <span className="code-line line-label"># 我的作业</span>
          <span className="code-line" />
          <span className="code-line short" />
          <span className="code-line tiny" />
        </div>
        <div className="file-window-foot">
          <span>Markdown</span>
          <span className="commit-ready">
            <i />
            Ready to commit
          </span>
        </div>
      </div>
      <div className="workflow-card workflow-card-pr">
        <div className="pr-icon">
          <Icon name="pr" size={20} />
        </div>
        <div>
          <strong>Pull Request</strong>
          <span>提交作业更改</span>
        </div>
        <div className="pr-status">Open</div>
      </div>
      <div className="workflow-note">
        <span className="check-round">
          <Icon name="check" size={14} strokeWidth={2.4} />
        </span>
        <div>
          <strong>自动检查通过</strong>
          <span>可以合并并发布</span>
        </div>
      </div>
    </div>
  );
}

function AssignmentCard({ assignment, index }: { assignment: Assignment; index: number }) {
  const open = isAssignmentOpen(assignment);
  return (
    <a className="assignment-card" href={`#/assignment/${assignment.id}`}>
      <div className="card-number">{String(index + 1).padStart(2, "0")}</div>
      <div className="card-topline">
        <span className={`status-pill ${open ? "status-open" : "status-closed"}`}>
          <i />
          {open ? "进行中" : "已截止"}
        </span>
        <span className="submission-count">
          <Icon name="users" size={15} />
          {assignment.submissionCount} 份提交
        </span>
      </div>
      <h3>{assignment.title}</h3>
      <p>{assignment.description}</p>
      <div className="card-footer">
        <span>
          <Icon name="clock" size={15} />
          {formatShortDate(assignment.due)} 截止
        </span>
        <span className="round-arrow">
          <Icon name="arrow" size={17} />
        </span>
      </div>
    </a>
  );
}

function SubmitGuide({ repositoryUrl }: { repositoryUrl: string }) {
  const steps = [
    {
      number: "01",
      title: "选择作业并在线填写",
      text: "在作业页点击“在线填写”，网站会实时检查用户名、标题和正文。",
    },
    {
      number: "02",
      title: "一键打开 GitHub 编辑器",
      text: "登录 GitHub 后，文件路径和内容会自动带入，无需自己创建目录。",
    },
    {
      number: "03",
      title: "点击 Propose changes",
      text: "按页面提示提交修改，并创建 Pull Request。",
    },
    {
      number: "04",
      title: "查看检查与 AI 建议",
      text: "自动校验通过、教师审核合并后，网站会自动发布作品。",
    },
  ];

  return (
    <section className="submit-guide" id="submit-guide">
      <div className="guide-inner">
        <div className="guide-heading">
          <p className="section-kicker">HOW TO SUBMIT</p>
          <h2>不用学命令，也能提交</h2>
          <p>
            推荐先使用网页编辑器和实时检查。如果不想操作文件，也可以直接填写 Issue
            表单，由机器人自动创建 PR。
          </p>
          <div className="guide-actions">
            <a className="button button-light" href={repositoryUrl} target="_blank" rel="noreferrer">
              <Icon name="github" size={17} />
              前往 GitHub 仓库
            </a>
            <a
              className="guide-issue-link"
              href={`${repositoryUrl}/issues/new?template=homework-submission.yml`}
              target="_blank"
              rel="noreferrer"
            >
              使用极简 Issue 提交
              <Icon name="arrow" size={15} />
            </a>
            <a
              className="guide-issue-link"
              href={`${repositoryUrl}/issues/new?template=student-registration.yml`}
              target="_blank"
              rel="noreferrer"
            >
              第一次使用？登记课程成员
              <Icon name="arrow" size={15} />
            </a>
          </div>
        </div>
        <ol className="guide-steps">
          {steps.map((step) => (
            <li key={step.number}>
              <span>{step.number}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function AssignmentPage({
  assignment,
  content,
  repositoryUrl,
  onOpenSubmission,
}: {
  assignment?: Assignment;
  content: SiteContent;
  repositoryUrl: string;
  onOpenSubmission: (submission: Submission) => void;
}) {
  if (!assignment) {
    return (
      <main className="not-found">
        <p className="section-kicker">404 / NOT FOUND</p>
        <h1>这个作业不存在</h1>
        <p>它可能尚未发布，或者链接已经失效。</p>
        <button className="button button-dark" onClick={goHome}>
          返回作业列表
        </button>
      </main>
    );
  }

  const submissions = content.submissions.filter(
    (submission) => submission.assignment === assignment.id,
  );
  const open = isAssignmentOpen(assignment);
  const pathHint = `submissions/<你的GitHub用户名>/${assignment.id}.md`;

  return (
    <main className="assignment-page">
      <div className="assignment-hero">
        <button className="back-link" onClick={goHome}>
          <span>←</span>
          全部作业
        </button>
        <div className="assignment-heading-row">
          <div>
            <span className={`status-pill ${open ? "status-open" : "status-closed"}`}>
              <i />
              {open ? "正在开放" : "已截止"}
            </span>
            <h1>{assignment.title}</h1>
            <p>{assignment.description}</p>
          </div>
          <div className="due-card">
            <span>截止时间</span>
            <strong>{formatDate(assignment.due)}</strong>
            <small>
              北京时间 · UTC+8
              {assignment.maxCharacters ? ` · 正文 ≤ ${assignment.maxCharacters} 字` : ""}
            </small>
          </div>
        </div>
      </div>

      <div className="assignment-layout">
        <article className="instruction-panel">
          <div className="panel-title">
            <Icon name="book" size={19} />
            <span>作业说明</span>
          </div>
          <Markdown source={assignment.instructionsMarkdown} />
        </article>

        <aside className="submission-panel">
          <div className="panel-title">
            <Icon name="users" size={19} />
            <span>已提交作品</span>
            <b>{submissions.length}</b>
          </div>
          <div className="submission-list">
            {submissions.length ? (
              submissions.map((submission) => (
                <button
                  key={submission.path}
                  className="submission-item"
                  onClick={() => onOpenSubmission(submission)}
                >
                  <span className="avatar">{submission.studentName.slice(0, 1)}</span>
                  <span className="submission-copy">
                    <strong>{submission.studentName}</strong>
                    <small>@{submission.github} · 学号 {submission.studentId}</small>
                  </span>
                  <span className="submission-time">
                    {formatShortDate(submission.submittedAt)}
                    {isLate(submission, assignment) && <i>迟交</i>}
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              ))
            ) : (
              <div className="submission-empty">
                <div>
                  <Icon name="file" size={24} />
                </div>
                <h3>等待第一份提交</h3>
                <p>合并 PR 后，作品会自动出现在这里。</p>
              </div>
            )}
          </div>
          <div className="submit-card">
            <span>零命令行提交</span>
            <p>在线填写、实时检查，再跳到 GitHub 网页编辑器。</p>
            <a className="submit-card-primary" href={`#/submit/${assignment.id}`}>
              在线填写并提交
              <Icon name="arrow" size={16} />
            </a>
            <code>{pathHint}</code>
            <a
              className="submit-card-secondary"
              href={`${repositoryUrl}/issues/new?template=homework-submission.yml`}
              target="_blank"
              rel="noreferrer"
            >
              不想操作文件？用 Issue 提交
              <Icon name="arrow" size={14} />
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}

const GITHUB_USERNAME_PATTERN = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const STUDENT_ID_PATTERN = /^2026\d{9}$/;
const DRAFT_INTRO = `## 研究问题

## 检索与核验

## 关键发现与课题启示

`;

function countSubmissionCharacters(value: string) {
  const visibleText = value
    .replace(/!\[([^\]]*)\]\([^)]*\)/gu, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/gu, "$1")
    .replace(/<[^>]+>/gu, "")
    .replace(/^[ \t]{0,3}(?:#{1,6}|[-+*]|\d+\.)[ \t]+/gmu, "")
    .replace(/[>*_~`|]/gu, "")
    .replace(/-{3,}/gu, "")
    .replace(/\s/gu, "");
  return Array.from(visibleText).length;
}

function buildSubmissionMarkdown({
  assignmentId,
  github,
  studentId,
  studentName,
  title,
  submittedAt,
  body,
}: {
  assignmentId: string;
  github: string;
  studentId: string;
  studentName: string;
  title: string;
  submittedAt: string;
  body: string;
}) {
  return [
    "---",
    `assignment: ${assignmentId}`,
    `github: ${github.trim()}`,
    `studentId: ${JSON.stringify(studentId.trim())}`,
    `studentName: ${JSON.stringify(studentName.trim())}`,
    `title: ${JSON.stringify(title.trim())}`,
    `submittedAt: ${JSON.stringify(submittedAt)}`,
    "---",
    "",
    body.trim(),
    "",
  ].join("\n");
}

function readDraft(assignmentId: string) {
  try {
    const raw = localStorage.getItem(`d2rs:draft:${assignmentId}`);
    return raw
      ? (JSON.parse(raw) as {
          github?: string;
          studentId?: string;
          studentName?: string;
          title?: string;
          body?: string;
        })
      : {};
  } catch {
    return {};
  }
}

function SubmissionComposer({
  assignment,
  submissions,
  repositoryUrl,
}: {
  assignment?: Assignment;
  submissions: Submission[];
  repositoryUrl: string;
}) {
  const draft = useMemo(
    () => (assignment ? readDraft(assignment.id) : {}),
    [assignment?.id],
  );
  const [github, setGithub] = useState(draft.github ?? "");
  const [studentId, setStudentId] = useState(draft.studentId ?? "");
  const [studentName, setStudentName] = useState(draft.studentName ?? "");
  const [title, setTitle] = useState(draft.title ?? "");
  const [body, setBody] = useState(draft.body ?? DRAFT_INTRO);
  const [submittedAt] = useState(() => new Date().toISOString());
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!assignment) {
      return;
    }
    localStorage.setItem(
      `d2rs:draft:${assignment.id}`,
      JSON.stringify({ github, studentId, studentName, title, body }),
    );
  }, [assignment, github, studentId, studentName, title, body]);

  if (!assignment) {
    return (
      <main className="not-found">
        <p className="section-kicker">404 / NOT FOUND</p>
        <h1>无法创建这份提交</h1>
        <p>作业可能尚未发布，或者链接已经失效。</p>
        <button className="button button-dark" onClick={goHome}>
          返回作业列表
        </button>
      </main>
    );
  }

  const usernameValid = GITHUB_USERNAME_PATTERN.test(github.trim());
  const studentIdFormatValid = STUDENT_ID_PATTERN.test(studentId.trim());
  const normalizedGithub = github.trim().toLowerCase();
  const studentIdOwner = submissions.find((submission) =>
    submission.studentId === studentId.trim()
    && submission.github.toLowerCase() !== normalizedGithub,
  );
  const githubStudentId = submissions.find((submission) =>
    submission.github.toLowerCase() === normalizedGithub
    && submission.studentId !== studentId.trim(),
  );
  const studentIdUnique = !studentIdOwner && !githubStudentId;
  const studentIdValid = studentIdFormatValid && studentIdUnique;
  const nameValid = studentName.trim().length >= 2;
  const titleValid = title.trim().length >= 2;
  const characterCount = countSubmissionCharacters(body);
  const withinCharacterLimit =
    !assignment.maxCharacters || characterCount <= assignment.maxCharacters;
  const bodyValid = characterCount >= 50 && withinCharacterLimit;
  const filePath = usernameValid
    ? `submissions/${github.trim()}/${assignment.id}.md`
    : `submissions/<你的GitHub用户名>/${assignment.id}.md`;
  const markdown = buildSubmissionMarkdown({
    assignmentId: assignment.id,
    github,
    studentId,
    studentName,
    title,
    submittedAt,
    body,
  });
  const fileBytes = new Blob([markdown]).size;
  const sizeValid = fileBytes <= 200 * 1024;
  const valid =
    usernameValid
    && studentIdValid
    && nameValid
    && titleValid
    && bodyValid
    && sizeValid
    && confirmed;
  const encodedFile = encodeURIComponent(markdown);
  const encodedPath = encodeURIComponent(filePath);
  const canPrefill = encodedFile.length <= 12000;
  const editorUrl = canPrefill
    ? `${repositoryUrl}/new/main?filename=${encodedPath}&value=${encodedFile}`
    : `${repositoryUrl}/new/main?filename=${encodedPath}`;

  const copyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const downloadMarkdown = () => {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${assignment.id}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const checks = [
    {
      label: "GitHub 用户名",
      detail: usernameValid ? `将使用 @${github.trim()}` : "填写你登录 GitHub 使用的用户名",
      complete: usernameValid,
    },
    {
      label: "学号唯一用户 ID",
      detail: !studentIdFormatValid
        ? "请输入 2026 开头的 13 位学号"
        : studentIdOwner
          ? `已绑定 GitHub 账号 @${studentIdOwner.github}`
          : githubStudentId
            ? `你的账号已使用学号 ${githubStudentId.studentId}`
            : `学号 ${studentId.trim()}`,
      complete: studentIdValid,
    },
    {
      label: "姓名与标题",
      detail: nameValid && titleValid ? "信息完整" : "姓名和标题至少各 2 个字符",
      complete: nameValid && titleValid,
    },
    {
      label: "作业正文",
      detail: !withinCharacterLimit
        ? `已写 ${characterCount}/${assignment.maxCharacters} 字，超过上限`
        : characterCount >= 50
          ? `${characterCount}${assignment.maxCharacters ? `/${assignment.maxCharacters}` : ""} 字`
          : "有效内容至少需要 50 字",
      complete: bodyValid,
    },
    {
      label: "文件大小",
      detail: sizeValid ? `${(fileBytes / 1024).toFixed(1)} KB / 200 KB` : "文件超过 200 KB",
      complete: sizeValid,
    },
    {
      label: "公开提交确认",
      detail: confirmed ? "已确认可以公开" : "请先阅读并确认公开说明",
      complete: confirmed,
    },
  ];
  const completedChecks = checks.filter((check) => check.complete).length;

  return (
    <main className="composer-page">
      <div className="composer-heading">
        <a className="back-link" href={`#/assignment/${assignment.id}`}>
          <span>←</span>
          返回作业说明
        </a>
        <div className="composer-title-row">
          <div>
            <p className="section-kicker">WEB SUBMISSION</p>
            <h1>在线填写作业</h1>
            <p>
              边写边检查格式。完成后，一键进入 GitHub 网页编辑器创建 Pull Request。
            </p>
          </div>
          <div className="composer-progress">
            <strong>
              {completedChecks}/{checks.length}
            </strong>
            <span>检查项完成</span>
          </div>
        </div>
        <div className="composer-assignment">
          <span>当前作业</span>
          <strong>{assignment.title}</strong>
          <small>
            {formatDate(assignment.due)} 截止
            {assignment.maxCharacters ? ` · 正文不超过 ${assignment.maxCharacters} 字` : ""}
          </small>
        </div>
      </div>

      <div className="composer-layout">
        <section className="composer-editor">
          <div className="composer-section-head">
            <div>
              <span>01</span>
              <h2>填写内容</h2>
            </div>
            <small>草稿自动保存在当前浏览器</small>
          </div>

          <div className="composer-fields three-columns">
            <label className="composer-field">
              <span>GitHub 用户名</span>
              <input
                value={github}
                onChange={(event) => setGithub(event.target.value)}
                placeholder="例如 octocat"
                autoComplete="username"
                spellCheck={false}
                maxLength={39}
              />
              <small>必须与你的 GitHub 账户一致，不需要写 @。</small>
            </label>
            <label className="composer-field">
              <span>学号（唯一用户 ID）</span>
              <input
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
                placeholder="例如 2026000000000"
                inputMode="numeric"
                pattern="2026[0-9]{9}"
                maxLength={13}
                spellCheck={false}
              />
              <small>必须是真实学号：2026 开头的 13 位数字。</small>
            </label>
            <label className="composer-field">
              <span>姓名或公开昵称</span>
              <input
                value={studentName}
                onChange={(event) => setStudentName(event.target.value)}
                placeholder="会显示在作业网站上"
                maxLength={80}
              />
              <small>不要填写电话、邮箱等敏感信息。</small>
            </label>
          </div>

          <label className="composer-field">
            <span>本次提交标题</span>
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="例如：从问题到可重复记录"
              maxLength={120}
            />
          </label>

          <label className="composer-field body-field">
            <span>Markdown 正文</span>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              spellCheck={false}
              aria-label="Markdown 正文"
            />
            <small>{body.trim().length} 个字符 · 支持标题、列表、表格和代码块</small>
            {assignment.maxCharacters && (
              <small className={withinCharacterLimit ? "" : "field-error"}>
                有效字数 {characterCount}/{assignment.maxCharacters}
              </small>
            )}
          </label>

          <label className="public-confirm">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>
              我确认学号会公开显示，且内容不包含手机号、邮箱、密钥或未脱敏数据。
            </span>
          </label>
        </section>

        <aside className="composer-side">
          <div className="live-check-card">
            <div className="composer-section-head compact">
              <div>
                <span>02</span>
                <h2>实时检查</h2>
              </div>
              <b className={valid ? "check-ready" : ""}>{valid ? "可以提交" : "还需完善"}</b>
            </div>
            <ul className="live-checks">
              {checks.map((check) => (
                <li key={check.label} className={check.complete ? "complete" : ""}>
                  <span className="live-check-icon">
                    {check.complete ? <Icon name="check" size={13} strokeWidth={2.5} /> : "·"}
                  </span>
                  <div>
                    <strong>{check.label}</strong>
                    <small>{check.detail}</small>
                  </div>
                </li>
              ))}
            </ul>
            <div className="file-path-card">
              <span>将创建的文件</span>
              <code>{filePath}</code>
            </div>
            {valid ? (
              <a className="button button-primary publish-button" href={editorUrl} target="_blank" rel="noreferrer">
                在 GitHub 中继续
                <Icon name="arrow" size={17} />
              </a>
            ) : (
              <span className="button publish-button disabled">完成检查后继续</span>
            )}
            {!canPrefill && (
              <p className="prefill-warning">
                正文较长，GitHub 不会自动带入内容。请先点击下方“复制 Markdown”，再粘贴到网页编辑器。
              </p>
            )}
            <div className="composer-secondary-actions">
              <button onClick={copyMarkdown}>
                {copied ? "已复制" : "复制 Markdown"}
              </button>
              <button onClick={downloadMarkdown}>下载 .md</button>
            </div>
          </div>

          <div className="github-steps-card">
            <span>打开 GitHub 后</span>
            <ol>
              <li>点击 <strong>Commit changes</strong></li>
              <li>再点击 <strong>Propose changes</strong></li>
              <li>填写标题并创建 <strong>Pull Request</strong></li>
            </ol>
            <p>不需要 Fork，也不需要输入 Git 命令。</p>
          </div>

          <div className="issue-fallback-card">
            <Icon name="file" size={21} />
            <div>
              <strong>还是觉得复杂？</strong>
              <p>直接填写 Issue 表单，机器人会自动创建 PR。</p>
              <a
                href={`${repositoryUrl}/issues/new?template=homework-submission.yml`}
                target="_blank"
                rel="noreferrer"
              >
                使用极简提交
                <Icon name="arrow" size={14} />
              </a>
            </div>
          </div>
        </aside>
      </div>

      <section className="composer-preview-section">
        <div className="composer-section-head">
          <div>
            <span>03</span>
            <h2>发布后的预览</h2>
          </div>
          <small>仅预览正文，文件头信息会自动生成</small>
        </div>
        <div className="preview-paper">
          <div className="preview-meta">
            <span className="avatar">{studentName.trim().slice(0, 1) || "?"}</span>
            <div>
              <strong>{studentName.trim() || "你的姓名"}</strong>
              <small>
                @{github.trim() || "github-username"}
                {studentId.trim() ? ` · 学号 ${studentId.trim()}` : ""}
              </small>
            </div>
          </div>
          <h2>{title.trim() || "你的提交标题"}</h2>
          {bodyValid ? (
            <Markdown source={body} />
          ) : (
            <div className="preview-empty">
              正文至少填写 50 字且不超过{assignment.maxCharacters ? ` ${assignment.maxCharacters} 字` : "限制"}
              后，这里会显示最终效果。
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

function SubmissionModal({
  submission,
  assignment,
  repositoryUrl,
  onClose,
}: {
  submission: Submission;
  assignment?: Assignment;
  repositoryUrl: string;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <article
        className="submission-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p>
              @{submission.github}
              <span>·</span>
              学号 {submission.studentId}
              <span>·</span>
              {formatDate(submission.submittedAt)}
            </p>
            <h2 id="submission-title">{submission.title}</h2>
            {assignment && <small>课程作业：{assignment.title}</small>}
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭">
            <Icon name="x" size={20} />
          </button>
        </div>
        <div className="modal-body">
          <Markdown source={submission.bodyMarkdown} />
        </div>
        <div className="modal-foot">
          <span>提交者：{submission.studentName}</span>
          <a
            href={`${repositoryUrl}/blob/main/${encodePath(submission.path)}`}
            target="_blank"
            rel="noreferrer"
          >
            在 GitHub 查看源文件
            <Icon name="arrow" size={15} />
          </a>
        </div>
      </article>
    </div>
  );
}

function SiteFooter({
  content,
  repositoryUrl,
}: {
  content: SiteContent;
  repositoryUrl: string;
}) {
  return (
    <footer className="site-footer">
      <div>
        <span className="footer-mark">D2</span>
        <p>
          <strong>{content.config.title}</strong>
          <span>{content.config.subtitle}</span>
        </p>
      </div>
      <p>Markdown × Git × GitHub Pages</p>
      <a href={repositoryUrl} target="_blank" rel="noreferrer">
        <Icon name="github" size={16} />
        {content.config.repository}
      </a>
    </footer>
  );
}

export default App;
