"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState, useRef, useEffect } from "react";
import { ideas } from "./ideas";
const Context = createContext<{
  connected: boolean;
  focusRequest: number;
  consumeTopicFocus: () => boolean;
  requestTopicFocus: () => void;
  topic: string;
  setTopic: (s: string) => void;
  voice: string;
  setVoice: (s: string) => void;
  saved: string[];
  toggle: (id: string) => void;
}>({
  connected: false,
  focusRequest: 0,
  consumeTopicFocus: () => false,
  requestTopicFocus: () => {},
  topic: "",
  setTopic: () => {},
  voice: "male",
  setVoice: () => {},
  saved: [],
  toggle: () => {},
});
export function StudioShell({
  children,
  connected = false,
  email,
}: {
  children: React.ReactNode;
  connected?: boolean;
  email?: string | undefined;
}) {
  const path = usePathname();
  const navigation = useRouter();
  const pendingFocus = useRef(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [topic, setTopic] = useState("");
  const [voice, setVoice] = useState("male");
  const [saved, setSaved] = useState<string[]>([]);
  return (
    <Context.Provider
      value={{
        connected,
        focusRequest,
        consumeTopicFocus: () => {
          const pending = pendingFocus.current;
          pendingFocus.current = false;
          return pending;
        },
        requestTopicFocus: () => {
          pendingFocus.current = true;
          setFocusRequest((n) => n + 1);
        },
        topic,
        setTopic,
        voice,
        setVoice,
        saved,
        toggle: (id) =>
          setSaved((s) =>
            s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
          ),
      }}
    >
      <div className="studio-shell">
        <a className="skip" href="#content">
          Skip to content
        </a>
        <header className="topbar glass">
          <Link className="brand" href="/">
            <span className="brand-icon">▤</span>
            <span>
              craft<small>AI VIDEO</small>
            </span>
          </Link>
          <nav aria-label="Main navigation">
            {[
              ["/", "Studio"],
              ["/projects", "Projects"],
              ["/saved-ideas", "Saved ideas"],
              ["/schedule", "Schedule"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href!}
                aria-current={path === href ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="account">
            <Link
              href="/settings"
              aria-label="Settings"
              className={path === "/settings" ? "active" : ""}
            >
              ⚙
            </Link>
            <span className="avatar">YS</span>
            <span>{email ?? "@yourstudio"}</span>
            {connected && (
              <button
                onClick={async () => {
                  try {
                    const result = await fetch("/api/auth/sign-out", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: "{}",
                    });
                    if (result.ok) {
                      navigation.replace("/sign-in");
                      navigation.refresh();
                    } else window.alert("Could not sign out. Please retry.");
                  } catch {
                    window.alert("Could not sign out. Please retry.");
                  }
                }}
              >
                Sign out
              </button>
            )}
          </div>
        </header>
        <div className="preview-note">
          {connected
            ? "Private workspace · Projects saved securely · Suggested ideas are examples"
            : "UI preview · Sample content · Changes last until refresh"}
        </div>
        <main id="content">{children}</main>
      </div>
    </Context.Provider>
  );
}
function Cards({ savedOnly = false }: { savedOnly?: boolean }) {
  const { setTopic, saved, toggle, requestTopicFocus } = useContext(Context);
  const router = useRouter();
  const [category, setCategory] = useState("All");
  const filtered = ideas.filter(
    (x) =>
      (!savedOnly || saved.includes(x.id)) &&
      (category === "All" || x.category === category),
  );
  return (
    <>
      <div className="filters" aria-label="Idea categories">
        {["All", "Everyday Science", "How It Works", "Engineering"].map((c) => (
          <button
            key={c}
            aria-pressed={category === c}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="idea-grid">
        {filtered.map((idea) => (
          <article className="idea-card glass" key={idea.id}>
            <div className="thumbnail">
              <Image
                src={idea.image}
                alt={`${idea.category} illustration for ${idea.title}`}
                fill
                unoptimized
                sizes="(max-width: 700px) 100vw, 33vw"
              />
              <div className="image-labels">
                <span>{idea.category}</span>
                <span>~{idea.duration} sec</span>
              </div>
            </div>
            <div className="card-copy">
              <h3>{idea.title}</h3>
              <div className="card-actions">
                <button
                  onClick={() => {
                    setTopic(idea.title);
                    requestTopicFocus();
                    router.push("/");
                  }}
                >
                  Use this idea <span>→</span>
                </button>
                <button
                  aria-label={`${saved.includes(idea.id) ? "Unsave" : "Save"} ${idea.title}`}
                  aria-pressed={saved.includes(idea.id)}
                  onClick={() => toggle(idea.id)}
                >
                  {saved.includes(idea.id) ? "♥" : "♡"}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty glass">
          <h2>No saved ideas here yet</h2>
          <p>Save a question from Studio to keep it in this preview.</p>
          <Link href="/">Explore ideas →</Link>
        </div>
      )}
    </>
  );
}
export function Dashboard() {
  const {
    topic,
    setTopic,
    voice,
    setVoice,
    focusRequest,
    consumeTopicFocus,
    connected,
  } = useContext(Context);
  const router = useRouter();
  const topicInput = useRef<HTMLTextAreaElement>(null);
  const [topicError, setTopicError] = useState("");
  const [saving, setSaving] = useState(false);
  const requestKey = useRef<{ payload: string; key: string } | null>(null);
  useEffect(() => {
    if (consumeTopicFocus()) {
      topicInput.current?.focus();
    }
  }, [focusRequest, consumeTopicFocus]);
  const audio = useRef<HTMLAudioElement>(null);
  const [notice, setNotice] = useState("");
  const [playing, setPlaying] = useState(false);
  const playbackRequested = useRef(false);
  useEffect(() => {
    const element = audio.current;
    return () => {
      playbackRequested.current = false;
      element?.pause();
    };
  }, [voice]);
  return (
    <>
      <section className="composer-section">
        <h1>What will you explain today?</h1>
        <form
          className="composer glass"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!topic.trim()) {
              setTopicError("Enter a topic before creating a storyboard.");
              topicInput.current?.focus();
              return;
            }
            setTopicError("");
            setTopic(topic.trim());
            if (!connected) {
              router.push("/new");
              return;
            }
            if (saving) return;
            setSaving(true);
            const payload = JSON.stringify({
              topic: topic.trim(),
              voicePresetId: voice,
            });
            if (requestKey.current?.payload !== payload)
              requestKey.current = { payload, key: crypto.randomUUID() };
            try {
              const result = await fetch("/api/projects", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Idempotency-Key": requestKey.current.key,
                },
                body: payload,
              });
              const data = await result.json();
              if (!result.ok) {
                setTopicError(
                  data.error?.message ?? "Could not save project. Retry.",
                );
                return;
              }
              router.push(`/projects/${data.data.projectId}`);
              requestKey.current = null;
            } catch {
              setTopicError(
                "Could not save project. Retry with the same topic.",
              );
            } finally {
              setSaving(false);
            }
          }}
        >
          <label className="sr-only" htmlFor="topic">
            Video topic
          </label>
          <textarea
            ref={topicInput}
            aria-invalid={Boolean(topicError)}
            aria-describedby={topicError ? "topic-error" : undefined}
            id="topic"
            required
            maxLength={2000}
            value={topic}
            onChange={(e) => {
              setTopic(e.target.value);
              setTopicError("");
            }}
            placeholder="A question, a lesson, a little curiosity…"
          />
          {topicError && (
            <p id="topic-error" role="alert">
              {topicError}
            </p>
          )}
          <div className="composer-footer">
            <span className="format-pill">
              ☷ &nbsp; 60–90 sec · English · 9:16
            </span>
            <div className="voice-control">
              <label htmlFor="voice">Voice:</label>
              <select
                id="voice"
                value={voice}
                onChange={(e) => {
                  playbackRequested.current = false;
                  audio.current?.pause();
                  setPlaying(false);
                  setVoice(e.target.value);
                }}
              >
                <option value="male">Male · George</option>
                <option value="female">Female · Alice</option>
              </select>
              <button
                type="button"
                aria-pressed={playing}
                onClick={() => {
                  const element = audio.current;
                  if (!element) return;
                  if (playbackRequested.current) {
                    playbackRequested.current = false;
                    element.pause();
                    element.currentTime = 0;
                    setPlaying(false);
                    return;
                  }
                  setNotice("");
                  playbackRequested.current = true;
                  setPlaying(true);
                  void element.play().catch((error: unknown) => {
                    if (
                      error instanceof DOMException &&
                      error.name === "AbortError"
                    )
                      return;
                    if (audio.current !== element || !playbackRequested.current)
                      return;
                    playbackRequested.current = false;
                    setPlaying(false);
                    setNotice("Audio could not play. Please try again.");
                  });
                }}
              >
                {playing ? "■ Stop preview" : "▷ Preview"}
              </button>
            </div>
            <button className="primary" type="submit" disabled={saving}>
              {saving
                ? "Saving…"
                : connected
                  ? "Save project →"
                  : "✧ Create storyboard"}
            </button>
          </div>
        </form>
        <audio
          key={voice}
          ref={audio}
          src={`/audio/${voice}.mp3`}
          onEnded={() => {
            playbackRequested.current = false;
            setPlaying(false);
          }}
          onError={() => {
            playbackRequested.current = false;
            setPlaying(false);
            setNotice("Audio could not play. Please try again.");
          }}
          preload="none"
        />
        <p role="status" className="feedback">
          {notice}
        </p>
      </section>
      <section>
        <div className="section-heading">
          <div>
            <h2>Find your next idea</h2>
            <p>
              Curated visual explainers ready to adapt into your studio voice.
            </p>
          </div>
        </div>
        <Cards />
      </section>
      {!connected && (
        <>
          <section className="recent">
            <div className="section-heading">
              <h2>Pick up where you left off</h2>
              <Link href="/projects">View all projects →</Link>
            </div>
            <div className="recent-grid">
              {[
                "Why do airplanes leave white trails?",
                "How noise-canceling headphones work",
                "Why does glass look clear?",
              ].map((t, i) => (
                <Link className="recent-card glass" href="/projects" key={t}>
                  <span className="project-icon">{["▤", "≋", "▣"][i]}</span>
                  <div>
                    <h3>{t}</h3>
                    <p>
                      {
                        [
                          "Storyboard · 6 scenes",
                          "Voiceover · Ready to render",
                          "Captions · 9:16 vertical",
                        ][i]
                      }
                    </p>
                  </div>
                  <small>{["2h ago", "Yesterday", "3d ago"][i]}</small>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
      {!connected && (
        <div className="schedule-strip glass">
          <span>
            ▦ &nbsp; <strong>Next upload:</strong> Tomorrow, 6:30 PM ·
            Asia/Kolkata · @yourstudio <small>(sample)</small>
          </span>
          <Link href="/schedule">Manage →</Link>
        </div>
      )}
    </>
  );
}
export function SectionPage({ section }: { section: string }) {
  const { topic, voice } = useContext(Context);
  if (section === "saved-ideas")
    return (
      <section className="destination">
        <h1>Saved ideas</h1>
        <p>Your questions, ready for their next chapter.</p>
        <Cards savedOnly />
      </section>
    );
  if (section === "new")
    return (
      <section className="destination narrow">
        <Link href="/">← Back to Studio</Link>
        <h1>Idea & voice</h1>
        <div className="glass empty">
          <h2>{topic || "Choose a topic in Studio"}</h2>
          <p>
            {voice === "male" ? "George · Male" : "Alice · Female"} · English ·
            60–90 sec · 9:16
          </p>
          <p>
            Your topic is ready for review. Storyboard generation will be
            connected in the next implementation stages.
          </p>
          <Link href="/">Edit topic →</Link>
        </div>
      </section>
    );
  return (
    <section className="destination">
      <h1>
        {section === "projects"
          ? "Projects"
          : section === "schedule"
            ? "Schedule"
            : "Settings"}
      </h1>
      <div className="empty glass">
        <h2>
          {section === "projects"
            ? "Your stories will live here"
            : section === "schedule"
              ? "Make room for your next story"
              : "Your studio, your preferences"}
        </h2>
        <p>
          {section === "projects"
            ? "Project saving and generation are not connected yet. The Studio cards are sample content."
            : section === "schedule"
              ? "No real uploads are scheduled. Instagram connection and publishing are coming later."
              : "George and Alice are the selected development voices. Account, timezone and Instagram settings will be connected later."}
        </p>
        <Link href="/">Back to Studio →</Link>
      </div>
    </section>
  );
}
