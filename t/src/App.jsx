import { useCallback, useEffect, useState } from "react";
import * as api from "./api.js";

const isTrue = (v) => String(v).toUpperCase() === "TRUE";

function Login({ onDone }) {
  const [key, setKey] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    if (!key.trim()) return setErr("Enter the access key");
    api.setKey(key.trim());
    setBusy(true);
    try {
      await api.listSites(); // proves the key and the connection both work
      onDone();
    } catch (x) {
      api.clearKey();
      setErr(x.message === "AUTH" ? "Wrong key" : "Could not reach n8n: " + x.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel login" onSubmit={submit}>
      <h2>Sign in</h2>
      <p className="hint">Enter the API key you created in n8n (Header Auth credential).</p>
      <input
        type="password"
        value={key}
        onChange={(e) => { setKey(e.target.value); setErr(""); }}
        aria-label="Access key"
      />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? "Checking..." : "Sign in"}</button>
    </form>
  );
}

function Sites({ onAuthFail }) {
  const [sites, setSites] = useState(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({ name: "", url: "", tier: "basic", keyword: "" });

  const load = useCallback(async () => {
    try {
      setSites(await api.listSites());
      setErr("");
    } catch (x) {
      x.message === "AUTH" ? onAuthFail() : setErr(x.message);
    }
  }, [onAuthFail]);

  useEffect(() => { load(); }, [load]);

  async function toggle(site) {
    const next = !isTrue(site.active);
    // Optimistic update, rolled back by reloading if the call fails
    setSites((cur) =>
      cur.map((s) => (s.name === site.name ? { ...s, active: String(next).toUpperCase() } : s))
    );
    try {
      await api.toggleSite(site.name, next);
    } catch (x) {
      setErr("Update failed: " + x.message);
      load();
    }
  }

  async function add(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.url.trim() || !form.keyword.trim()) {
      return setErr("Name, URL and expected keyword are required");
    }
    try {
      await api.addSite({
        ...form,
        name: form.name.trim(),
        url: form.url.trim(),
        keyword: form.keyword.trim(),
      });
      setForm({ name: "", url: "", tier: "basic", keyword: "" });
      load();
    } catch (x) {
      setErr("Could not add the site: " + x.message);
    }
  }

  return (
    <div className="panel">
      {err && <p className="err" role="alert">{err}</p>}
      {sites === null ? (
        <p className="hint">Loading...</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Active</th><th>Site</th><th>Tier</th><th>Phase</th></tr>
            </thead>
            <tbody>
              {sites.map((s) => (
                <tr key={s.name}>
                  <td>
                    <input
                      type="checkbox"
                      checked={isTrue(s.active)}
                      onChange={() => toggle(s)}
                      aria-label={"Enable " + s.name}
                    />
                  </td>
                  <td>{s.name}<br /><small>{s.url}</small></td>
                  <td><span className="pill">{s.tier}</span></td>
                  <td><span className="pill">{s.phase}</span></td>
                </tr>
              ))}
              {!sites.length && (
                <tr><td colSpan="4" className="hint">No sites yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <form className="form" onSubmit={add}>
        <input placeholder="Site name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Site name" />
        <input placeholder="https://example.com/" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} aria-label="URL" />
        <input placeholder="Word expected on the page" value={form.keyword} onChange={(e) => setForm({ ...form, keyword: e.target.value })} aria-label="Expected keyword" />
        <select value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })} aria-label="Tier">
          <option>basic</option><option>plus</option><option>premium</option>
        </select>
        <button className="btn">Add site</button>
      </form>
      <p className="hint">A new site starts disabled. Enable it after you confirm the URL and keyword are right.</p>
    </div>
  );
}

function Log({ onAuthFail }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await api.getLog();
      data.sort((a, b) => String(b.checkedAt).localeCompare(String(a.checkedAt)));
      setRows(data.slice(0, 50));
      setErr("");
    } catch (x) {
      x.message === "AUTH" ? onAuthFail() : setErr(x.message);
    }
  }, [onAuthFail]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="panel">
      <button className="btn" onClick={load}>Refresh</button>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="scroll">
        <table>
          <thead>
            <tr><th>Site</th><th>Result</th><th>Status</th><th>Time</th></tr>
          </thead>
          <tbody>
            {(rows || []).map((r, i) => (
              <tr key={i}>
                <td>{r.name}</td>
                <td className={isTrue(r.ok) ? "ok" : "bad"}>{isTrue(r.ok) ? "OK" : "Failed"}</td>
                <td>{r.status}</td>
                <td>{new Date(r.checkedAt).toLocaleString()}</td>
              </tr>
            ))}
            {rows && !rows.length && (
              <tr><td colSpan="4" className="hint">No results yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="hint">
        Checks run automatically every 5 minutes from n8n. This page shows the latest 50 results and refreshes every 30 seconds.
      </p>
    </div>
  );
}

function Report({ onAuthFail }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function make() {
    setBusy(true);
    setErr("");
    try {
      setText(await api.makeReport());
    } catch (x) {
      x.message === "AUTH" ? onAuthFail() : setErr(x.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel">
      <button className="btn" onClick={make} disabled={busy}>
        {busy ? "Claude is writing the report..." : "Write the report from the log"}
      </button>
      {err && <p className="err" role="alert">{err}</p>}
      {text && <div className="rep">{text}</div>}
      {text && (
        <button className="btn ghost" onClick={() => navigator.clipboard.writeText(text)}>
          Copy text
        </button>
      )}
      <p className="hint">
        Claude writes the report from the log numbers only. Review it yourself before sending it to any client.
      </p>
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(!!api.getKey());
  const [tab, setTab] = useState("sites");
  const logout = useCallback(() => { api.clearKey(); setAuthed(false); }, []);
  const tabs = [["sites", "Sites"], ["log", "Check results"], ["rep", "Report"]];

  return (
    <div className="t365 wrap">
      <div className="top">
        <div>
          <h1>WebCare 365t Agent Panel</h1>
          <p className="sub">Read-only monitoring. The emergency stop lives in n8n itself.</p>
        </div>
        {authed && <button className="btn ghost" onClick={logout}>Sign out</button>}
      </div>

      {!authed ? (
        <Login onDone={() => setAuthed(true)} />
      ) : (
        <>
          <div className="tabs" role="tablist">
            {tabs.map(([id, label]) => (
              <button key={id} role="tab" className="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>
          {tab === "sites" && <Sites onAuthFail={logout} />}
          {tab === "log" && <Log onAuthFail={logout} />}
          {tab === "rep" && <Report onAuthFail={logout} />}
        </>
      )}
    </div>
  );
}
