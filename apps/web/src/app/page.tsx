import Link from "next/link";
import { getServerConfig } from "../server/config";
import { outputContract } from "@craft/contracts";
export const dynamic = "force-dynamic";
export default function Home() {
  getServerConfig();
  return (
    <main>
      <header>
        <Link className="brand" href="/">
          craft<span> AI video</span>
        </Link>
        <span className="badge">Development preview</span>
      </header>
      <section className="hero">
        <p className="eyebrow">FROM CURIOSITY TO CLARITY</p>
        <h1>
          Make an idea
          <br />
          <em>worth watching.</em>
        </h1>
        <p className="intro">
          A space for clear stories, thoughtful motion, and a voice that brings
          it all together.
        </p>
        <div className="notice">
          <span className="dot" />
          <div>
            <strong>Your workspace is taking shape.</strong>
            <p>
              This is the application foundation. Project creation and video
              generation are coming next.
            </p>
          </div>
        </div>
      </section>
      <section
        className="steps"
        aria-label="How your videos will come together"
      >
        {[
          {
            n: "01",
            title: "Start with a question",
            text: "Choose the idea you want to explain.",
          },
          {
            n: "02",
            title: "Shape the story",
            text: "Review the words and visuals together.",
          },
          {
            n: "03",
            title: "Bring it to life",
            text: "Create a narrated video with synchronized captions.",
          },
        ].map((step) => (
          <article key={step.n}>
            <span>{step.n}</span>
            <h2>{step.title}</h2>
            <p>{step.text}</p>
          </article>
        ))}
      </section>
      <footer>
        Designed for {outputContract.minDurationSeconds}–
        {outputContract.maxDurationSeconds} second stories{" "}
        <span>Portrait · Narration · Captions</span>
      </footer>
    </main>
  );
}
