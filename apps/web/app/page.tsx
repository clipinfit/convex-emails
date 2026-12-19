import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Clock3,
  GitBranch,
  Mail,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { ProviderDemo } from "@/components/provider-demo";

const github = "https://github.com/clipinfit/convex-emails";
export default function Home() {
  return (
    <div className="site">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <Link className="brand" href="/">
          <span className="brand-icon">
            <Mail size={18} />
          </span>
          convex-emails
        </Link>
        <nav aria-label="Main navigation">
          <Link href="/docs">Docs</Link>
          <a href="#providers" className="nav-extra">
            Providers
          </a>
          <a href={github}>
            GitHub <ArrowUpRight size={14} />
          </a>
        </nav>
        <Link href="/docs/getting-started" className="nav-cta">
          Get started <ArrowRight size={14} />
        </Link>
      </header>
      <main id="main">
        <section className="hero">
          <div className="hero-grid" aria-hidden="true" />
          <Link href="/docs/release-status" className="release-pill">
            <span />
            Open source · Apache-2.0{" "}
            <span className="release-version">v0.0.2</span>
            <ArrowRight size={12} />
          </Link>
          <p className="eyebrow">TRANSACTIONAL EMAIL FOR CONVEX</p>
          <h1>
            Save the order.
            <br />
            <span>Queue the receipt.</span>
          </h1>
          <p className="hero-description">
            Save your data and queue an email in one Convex mutation. If the
            mutation fails, no email goes out. After it commits, the queue
            handles retries and tracks delivery.
          </p>
          <div className="hero-actions">
            <Link href="/docs/getting-started" className="button primary">
              Try it offline <ArrowRight size={17} />
            </Link>
            <a href="#providers" className="button secondary">
              Simulate delivery <Activity size={16} />
            </a>
          </div>
          <p className="hero-note">
            Plunk · Resend · Postmark · Mailgun ·{" "}
            <Link href="/docs/custom-adapters">Custom adapters</Link>
          </p>
        </section>
        <section className="provider-section" id="providers">
          <div className="section-intro">
            <div>
              <p className="eyebrow">INTERACTIVE EXAMPLE</p>
              <h2>Did the receipt go out?</h2>
            </div>
            <p>
              A timeout can mean the provider accepted your email but the reply
              never arrived. Pick a provider and see when the queue tries again.
            </p>
          </div>
          <ProviderDemo />
          <div className="provider-links">
            <Link href="/docs/adapters" className="text-link">
              Configure a provider <ArrowRight size={15} />
            </Link>
            <Link href="/docs/custom-adapters" className="text-link">
              Build an adapter <ArrowRight size={15} />
            </Link>
            <a
              href={`${github}/issues/new?title=Provider%20request%3A%20`}
              className="text-link"
            >
              Request a provider <ArrowUpRight size={15} />
            </a>
          </div>
        </section>
        <section className="features-section">
          <div className="section-intro">
            <div>
              <p className="eyebrow">ONE QUEUE FOR EVERY PROVIDER</p>
              <h2>Keep delivery history in Convex.</h2>
            </div>
            <Link href="/docs/delivery" className="text-link">
              Explore delivery states <ArrowRight size={16} />
            </Link>
          </div>
          <div className="features-grid">
            {[
              {
                icon: GitBranch,
                n: "01",
                title: "Handle duplicate requests",
                text: "Two requests for the same receipt? Reuse its key and message to get the existing email ID while the record is stored.",
                href: "/docs/getting-started#try-the-same-key-twice",
              },
              {
                icon: Clock3,
                n: "02",
                title: "Cancel a reminder",
                text: "Schedule a reminder for tomorrow. If the customer pays today, cancel the queued job before the worker starts.",
                href: "/docs/scheduling",
              },
              {
                icon: ShieldCheck,
                n: "03",
                title: "Respect past bounces",
                text: "A hard bounce on one provider can stop a queued send on another. Every worker checks the same recipient list in this component.",
                href: "/docs/suppression",
              },
              {
                icon: Activity,
                n: "04",
                title: "Trace a missing receipt",
                text: "Look up the email ID to see the attempt count and current state. Check whether the provider accepted it or confirmed delivery.",
                href: "/docs/delivery",
              },
            ].map((f) => (
              <Link className="feature" key={f.n} href={f.href}>
                <div className="feature-head">
                  <f.icon size={22} />
                  <span>{f.n}</span>
                </div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
                <ArrowUpRight className="feature-arrow" size={18} />
              </Link>
            ))}
          </div>
        </section>
        <section className="template-section">
          <div
            className="template-visual"
            role="img"
            aria-label="Illustration of a React Email template rendered to HTML"
          >
            <div className="terminal-caption">
              <Terminal size={14} /> REACT EMAIL
            </div>
            <pre>
              <code>{`<ReceiptEmail
  name="Alex"
  order="1042"
/>`}</code>
            </pre>
            <div className="render-divider">
              <span />
              render to HTML
              <ArrowRight size={14} />
              <span />
            </div>
            <div className="email-preview">
              <div className="email-avatar">
                <Mail size={20} />
              </div>
              <span className="mono">STUDIO</span>
              <h3>Thanks for your order, Alex.</h3>
              <p>
                Order #1042
                <br />
                Studio Pro · $24.00
              </p>
              <span className="preview-button">
                View receipt <ArrowUpRight size={12} />
              </span>
            </div>
            <small>Template illustration</small>
          </div>
          <div>
            <p className="eyebrow">REACT EMAIL OR PLAIN HTML</p>
            <h2>
              Your templates
              <br />
              come with you.
            </h2>
            <p>
              Keep React Email and your local preview workflow. Render your
              template once, then pass the HTML to the queue.
            </p>
            <p>
              When you switch providers, new messages can use the same template.
              Pending jobs stay with their original provider.
            </p>
            <Link href="/docs/react-email" className="text-link">
              Use React Email <ArrowRight size={16} />
            </Link>
          </div>
        </section>
        <section className="closing">
          <div>
            <p className="eyebrow">TEST MODE IS ON BY DEFAULT</p>
            <h2>Run your first worker.</h2>
            <p>
              Queue a message twice and check that you get one ID. No API key
              required.
            </p>
          </div>
          <div className="closing-actions">
            <Link href="/docs/getting-started" className="button primary">
              Read the setup guide <ArrowRight size={17} />
            </Link>
            <Link href="/docs/release-status">
              Version 0.0.2 · validation and release status{" "}
              <ArrowUpRight size={13} />
            </Link>
          </div>
        </section>
      </main>
      <footer>
        <Link className="brand" href="/">
          <span className="brand-icon">
            <Mail size={16} />
          </span>
          convex-emails
        </Link>
        <span>Built by Clipin. Open to everyone.</span>
        <div>
          <Link href="/docs">Documentation</Link>
          <a href={github}>
            GitHub <ArrowUpRight size={13} />
          </a>
        </div>
        <p>
          Independent open-source component. Provider accounts and usage are
          billed separately.
        </p>
      </footer>
    </div>
  );
}
