"use client";

import {
  Bell,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  Film,
  FolderOpen,
  Gauge,
  Layers3,
  LoaderCircle,
  LayoutDashboard,
  Minimize2,
  Maximize2,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Volume2,
  WandSparkles,
  X,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const activeGenerationKey = "stickman-active-generation";

function subscribeToActiveGeneration(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("stickman-generation-job", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("stickman-generation-job", callback);
  };
}

function getActiveGeneration() {
  return window.localStorage.getItem(activeGenerationKey);
}

function getServerActiveGeneration() {
  return null;
}

const projects = [
  { title: "Why ships still use oil", category: "Science", duration: "56.2s", status: "Rendering", progress: 72, color: "#f2a05c" },
  { title: "The pink prison experiment", category: "Psychology", duration: "58.1s", status: "Review", progress: 100, color: "#b18ce6" },
  { title: "Why perfect railroads wobble", category: "Engineering", duration: "54.8s", status: "Draft", progress: 38, color: "#69b89c" },
];

const shots = [
  { id: "01", label: "Storm hook", time: "0:00", accent: "#e8a15e" },
  { id: "02", label: "Rolling sea", time: "0:04", accent: "#69a9c7" },
  { id: "03", label: "Storm oil", time: "0:09", accent: "#e0bd74" },
  { id: "04", label: "Mechanism", time: "0:18", accent: "#7cae8a" },
];

const generationSteps = [
  { id: "script", label: "Write script" },
  { id: "narration", label: "Generate narration" },
  { id: "captions", label: "Build captions & timeline" },
  { id: "render", label: "Render vertical video" },
  { id: "verification", label: "Verify final export" },
  { id: "complete", label: "Ready to watch" },
] as const;

type GenerationStatus = {
  id: string;
  status: "queued" | "running" | "completed" | "failed";
  stage: string;
  progress: number;
  message: string;
  error?: string;
  result?: { title: string; duration: number; videoUrl: string };
};

export default function Home() {
  const [activeNav, setActiveNav] = useState("Studio");
  const [selectedProject, setSelectedProject] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [topic, setTopic] = useState("");
  const [showTopic, setShowTopic] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");
  const [generatedVideo, setGeneratedVideo] = useState<{ videoUrl: string; title: string; duration: number } | null>(null);
  const [provider, setProvider] = useState("openrouter");
  const [scriptModel, setScriptModel] = useState("openrouter/free");
  const [freeModels, setFreeModels] = useState<Array<{ id: string; name: string }>>([]);
  const [ttsProvider, setTtsProvider] = useState("kokoro");
  const generationJobId = useSyncExternalStore(
    subscribeToActiveGeneration,
    getActiveGeneration,
    getServerActiveGeneration,
  );
  const [generationStatus, setGenerationStatus] = useState<GenerationStatus | null>(null);
  const [jobCollapsed, setJobCollapsed] = useState(false);

  useEffect(() => {
    fetch("/api/studio/models")
      .then((response) => response.json())
      .then((result: {
        models?: Array<{ id: string; name: string }>;
        defaultProvider?: string;
        defaultTtsProvider?: string;
      }) => {
        setFreeModels(result.models ?? []);
        if (result.defaultProvider === "openai" || result.defaultProvider === "openrouter") {
          setProvider(result.defaultProvider);
        }
        if (result.defaultTtsProvider === "gemini" || result.defaultTtsProvider === "kokoro") {
          setTtsProvider(result.defaultTtsProvider);
        }
      })
      .catch(() => setFreeModels([]));
  }, []);

  useEffect(() => {
    if (!generationJobId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let failedPolls = 0;
    const poll = async () => {
      try {
        const response = await fetch(`/api/studio/jobs/${generationJobId}`, { cache: "no-store" });
        const job = await response.json() as GenerationStatus & { error?: string };
        if (!response.ok) throw new Error(job.error ?? "Could not read generation status.");
        if (cancelled) return;

        failedPolls = 0;
        setGenerationStatus(job);
        if (job.status === "completed" && job.result) {
          setGeneratedVideo(job.result);
          setIsGenerating(false);
          window.localStorage.removeItem(activeGenerationKey);
          window.dispatchEvent(new Event("stickman-generation-job"));
          return;
        }
        if (job.status === "failed") {
          setGenerationError(job.error ?? "Video generation failed.");
          setIsGenerating(false);
          window.localStorage.removeItem(activeGenerationKey);
          window.dispatchEvent(new Event("stickman-generation-job"));
          return;
        }
        timer = setTimeout(poll, 1200);
      } catch (error) {
        if (cancelled) return;
        failedPolls += 1;
        if (failedPolls >= 5) {
          setGenerationError(error instanceof Error ? error.message : "Could not read generation status.");
          setIsGenerating(false);
          return;
        }
        timer = setTimeout(poll, 2500);
      }
    };

    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [generationJobId]);

  async function generateVideo() {
    if (!topic.trim()) return;
    setIsGenerating(true);
    setGenerationError("");
    try {
      const response = await fetch("/api/studio/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, provider, model: scriptModel, ttsProvider }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Generation failed.");
      if (!result.jobId) throw new Error("Generation job was not created.");
      const jobId = String(result.jobId);
      setGenerationStatus({
        id: jobId,
        status: "queued",
        stage: "queued",
        progress: 0,
        message: "Waiting for a generation worker.",
      });
      window.localStorage.setItem(activeGenerationKey, jobId);
      window.dispatchEvent(new Event("stickman-generation-job"));
      setShowTopic(false);
      setTopic("");
    } catch (error) {
      setGenerationError(error instanceof Error ? error.message : "Generation failed.");
    } finally {
      setIsGenerating(false);
    }
  }

  const nav = [
    { label: "Studio", icon: LayoutDashboard },
    { label: "Projects", icon: FolderOpen },
    { label: "Assets", icon: Box },
    { label: "Timeline", icon: Clock3 },
  ];

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div>
          <div className="brand">
            <div className="brand-mark"><span /></div>
            <span>Stickman</span>
          </div>

          <nav className="nav-list" aria-label="Main navigation">
            {nav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  className={`nav-item ${activeNav === item.label ? "active" : ""}`}
                  onClick={() => setActiveNav(item.label)}
                >
                  <Icon size={18} strokeWidth={1.8} />
                  <span>{item.label}</span>
                  {item.label === "Projects" && <b>8</b>}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-section">
            <p>WORKSPACE</p>
            <button className="workspace-row">
              <span className="workspace-avatar">S</span>
              <span>Studio space</span>
              <ChevronDown size={14} />
            </button>
          </div>
        </div>

        <div className="sidebar-footer">
          <button><CircleHelp size={18} /><span>Help center</span></button>
          <button><Settings size={18} /><span>Settings</span></button>
          <div className="profile">
            <div className="avatar">EA</div>
            <div><strong>Emil Alvaro</strong><span>Creator plan</span></div>
            <MoreHorizontal size={17} />
          </div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Studio</span>
            <ChevronRight size={14} />
            <strong>Overview</strong>
          </div>
          <div className="top-actions">
            <button className="icon-btn" aria-label="Search"><Search size={18} /></button>
            <button className="icon-btn notification" aria-label="Notifications"><Bell size={18} /></button>
            <button className="new-project" onClick={() => setShowTopic(true)}>
              <Plus size={17} /> New project
            </button>
          </div>
        </header>

        <div className="content">
          <div className="page-heading">
            <div>
              <p className="eyebrow">MONDAY, NOVEMBER 30</p>
              <h1>Good morning, Emil</h1>
            </div>
            <button className="generate-btn" onClick={() => setShowTopic(true)}>
              <WandSparkles size={17} /> Generate video
            </button>
          </div>

          <div className="metrics">
            <div className="metric-card">
              <div className="metric-icon coral"><Film size={18} /></div>
              <div><span>Total projects</span><strong>24</strong></div>
              <em>+3 this week</em>
            </div>
            <div className="metric-card">
              <div className="metric-icon mint"><Gauge size={18} /></div>
              <div><span>Avg. watch rate</span><strong>82%</strong></div>
              <em>+6.4%</em>
            </div>
            <div className="metric-card">
              <div className="metric-icon lilac"><Layers3 size={18} /></div>
              <div><span>Renders this month</span><strong>12</strong></div>
              <em>96.8 min</em>
            </div>
          </div>

          <div className="workspace-grid">
            <section className="panel projects-panel">
              <div className="panel-heading">
                <div><h2>Recent projects</h2><p>Your latest productions</p></div>
                <button>View all <ChevronRight size={14} /></button>
              </div>

              <div className="project-list">
                {projects.map((project, index) => (
                  <button
                    key={project.title}
                    className={`project-row ${selectedProject === index ? "selected" : ""}`}
                    onClick={() => setSelectedProject(index)}
                  >
                    <div className="project-thumb" style={{ "--thumb": project.color } as React.CSSProperties}>
                      <div className="mini-character"><i /><b /></div>
                      <span>{project.duration}</span>
                    </div>
                    <div className="project-info">
                      <strong>{project.title}</strong>
                      <span>{project.category} · {project.status}</span>
                    </div>
                    {project.status === "Rendering" ? (
                      <div className="progress"><i style={{ width: `${project.progress}%` }} /></div>
                    ) : (
                      <MoreHorizontal size={18} className="row-more" />
                    )}
                  </button>
                ))}
              </div>
            </section>

            <section className="panel preview-panel">
              <div className="preview-heading">
                <div><h2>Live preview</h2><p>{generatedVideo?.title ?? "Why perfect railroads wobble"}</p></div>
                {generatedVideo ? (
                  <a className="download-video" href={generatedVideo.videoUrl} download>
                    <Download size={14} /> MP4
                  </a>
                ) : (
                  <span className="live-dot">LIVE</span>
                )}
              </div>

              <div className="phone-stage">
                {generatedVideo ? (
                  <video
                    className="generated-video"
                    src={generatedVideo.videoUrl}
                    controls
                    autoPlay
                    muted
                    playsInline
                  />
                ) : (
                  <div className="phone">
                  <div className="scene">
                    <div className="scene-sky"><span /><i /></div>
                    <div className="cloud cloud-a" />
                    <div className="cloud cloud-b" />
                    <div className="mountain mountain-a" />
                    <div className="mountain mountain-b" />
                    <div className="track">
                      <div className="rail rail-a" /><div className="rail rail-b" />
                      {Array.from({ length: 8 }).map((_, i) => <b key={i} style={{ left: `${i * 12}%` }} />)}
                    </div>
                    <div className="train">
                      <div className="train-cabin"><i /><b /></div>
                      <div className="train-nose" /><div className="wheel w1" /><div className="wheel w2" />
                    </div>
                    <div className="stickman">
                      <div className="head"><i /><b /></div>
                      <div className="body" /><div className="arm left" /><div className="arm right" />
                      <div className="leg left" /><div className="leg right" />
                    </div>
                    <div className="caption">A PERFECT TRACK<br /><strong>ISN&apos;T PERFECT</strong></div>
                  </div>
                  <div className="player">
                    <button onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
                      {playing ? <span className="pause-icon">Ⅱ</span> : <Play size={13} fill="currentColor" />}
                    </button>
                    <div className="timeline"><i style={{ width: playing ? "46%" : "31%" }} /><b /></div>
                    <span>0:18 / 0:54</span>
                    <Volume2 size={14} />
                  </div>
                  </div>
                )}
              </div>
            </section>

            <section className="panel timeline-panel">
              <div className="panel-heading">
                <div><h2>Production timeline</h2><p>Shot sequence</p></div>
                <button className="timeline-menu"><MoreHorizontal size={18} /></button>
              </div>
              <div className="shots">
                {shots.map((shot) => (
                  <div className="shot-card" key={shot.id}>
                    <div className="shot-frame" style={{ "--shot": shot.accent } as React.CSSProperties}>
                      <div className="shot-figure"><i /><b /></div>
                    </div>
                    <div className="shot-meta"><span>{shot.id}</span><strong>{shot.label}</strong><em>{shot.time}</em></div>
                  </div>
                ))}
                <button className="add-shot"><Plus size={16} /></button>
              </div>
            </section>
          </div>
        </div>
      </section>

      {showTopic && (
        <div className="modal-backdrop" onMouseDown={() => setShowTopic(false)}>
          <div className="topic-modal" onMouseDown={(event) => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowTopic(false)}><X size={18} /></button>
            <div className="modal-icon"><Sparkles size={21} /></div>
            <h2>Create a new video</h2>
            <p>Start with a topic, question, or production command.</p>
            <label>
              <span>Topic or idea</span>
              <input
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                placeholder="e.g. Why ships carried storm oil"
                autoFocus
                disabled={isGenerating}
              />
            </label>
            <div className="model-options">
              <label>
                <span>Script provider</span>
                <select
                  value={provider}
                  onChange={(event) => {
                    const nextProvider = event.target.value;
                    setProvider(nextProvider);
                    setScriptModel(nextProvider === "openrouter" ? "openrouter/free" : "gpt-4o-mini");
                  }}
                  disabled={isGenerating}
                >
                  <option value="openrouter">OpenRouter</option>
                  <option value="openai">OpenAI-compatible</option>
                </select>
              </label>
              {provider === "openrouter" ? (
                <label>
                  <span>Free model</span>
                  <select
                    value={scriptModel}
                    onChange={(event) => setScriptModel(event.target.value)}
                    disabled={isGenerating}
                  >
                    <option value="openrouter/free">OpenRouter free (auto-select)</option>
                    {freeModels.map((model) => (
                      <option key={model.id} value={model.id}>{model.name}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="provider-note">
                  OpenAI Responses API · prompt configured in <code>.env.local</code>
                </div>
              )}
            </div>
            <div className="tts-options">
              <label>
                <span>Narration voice engine</span>
                <select
                  value={ttsProvider}
                  onChange={(event) => setTtsProvider(event.target.value)}
                  disabled={isGenerating}
                >
                  <option value="kokoro">Kokoro JS · local</option>
                  <option value="gemini">Gemini TTS · { "gemini-3.8-flash-lite-tts" }</option>
                </select>
              </label>
              <p>{ttsProvider === "gemini"
                ? "Gemini narration · voice and model configured in .env.local"
                : "Kokoro runs locally with the configured voice."}</p>
            </div>
            {generationError && <p className="generation-error">{generationError}</p>}
            <button className="create-button" onClick={generateVideo} disabled={isGenerating}>
              <WandSparkles size={16} /> {isGenerating ? "Generating script, voice & video..." : "Start production"}
            </button>
          </div>
        </div>
      )}

      {generationStatus && (
        <section className={`generation-card ${generationStatus.status}`} aria-live="polite">
          <header className="generation-card-header">
            <div className="generation-card-icon">
              {generationStatus.status === "completed" ? (
                <Check size={16} />
              ) : generationStatus.status === "failed" ? (
                <X size={16} />
              ) : (
                <LoaderCircle className="spin" size={16} />
              )}
            </div>
            <div className="generation-card-title">
              <strong>
                {generationStatus.status === "completed"
                  ? "Your Short is ready"
                  : generationStatus.status === "failed"
                    ? "Generation failed"
                    : "Generating your Short"}
              </strong>
              <span>{generationStatus.result?.title ?? generationStatus.message}</span>
            </div>
            <div className="generation-card-actions">
              {generationStatus.status === "queued" || generationStatus.status === "running" ? (
                <button
                  aria-label={jobCollapsed ? "Expand progress" : "Minimize progress"}
                  onClick={() => setJobCollapsed(!jobCollapsed)}
                >
                  {jobCollapsed ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
                </button>
              ) : (
                <button
                  aria-label="Dismiss generation status"
                  onClick={() => {
                    setGenerationStatus(null);
                    window.localStorage.removeItem(activeGenerationKey);
                    window.dispatchEvent(new Event("stickman-generation-job"));
                    setGenerationError("");
                  }}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </header>

          {!jobCollapsed && (
            <>
              {generationStatus.status !== "failed" && (
                <>
                  <div className="generation-progress-track">
                    <i style={{ width: `${generationStatus.progress}%` }} />
                  </div>
                  <ol className="generation-stage-list">
                    {generationSteps.map((step) => {
                      const currentIndex = generationSteps.findIndex((item) => item.id === generationStatus.stage);
                      const stepIndex = generationSteps.findIndex((item) => item.id === step.id);
                      const complete = generationStatus.status === "completed" || stepIndex < currentIndex;
                      const active = stepIndex === currentIndex && generationStatus.status !== "completed";
                      return (
                        <li key={step.id} className={`${complete ? "done" : ""} ${active ? "current" : ""}`}>
                          <span>{complete ? <Check size={11} /> : active ? <LoaderCircle className="spin" size={11} /> : null}</span>
                          <span>{step.label}</span>
                        </li>
                      );
                    })}
                  </ol>
                </>
              )}
              {generationStatus.status === "failed" && (
                <p className="generation-card-error">{generationStatus.error ?? generationError}</p>
              )}
              {generationStatus.status === "completed" && generationStatus.result && (
                <a className="generation-preview-link" href={generationStatus.result.videoUrl} target="_blank" rel="noreferrer">
                  Open vertical video <ChevronRight size={14} />
                </a>
              )}
            </>
          )}
        </section>
      )}
    </main>
  );
}
