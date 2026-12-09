import "./home-soundtrack.css";
import { useEffect, useRef, useState, type FormEvent } from "react";

export type UploadedTrack = { name: string; url: string };
type TrackResponse = { track: UploadedTrack | null; error?: string };

const endpoint = "/api/admin/home-soundtrack";

export function HomeSoundtrack() {
  const input = useRef<HTMLInputElement>(null);
  const [track, setTrack] = useState<UploadedTrack | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { signal: controller.signal })
      .then(async response => {
        const result = await response.json() as TrackResponse;
        if (!response.ok) throw new Error(result.error || "Não foi possível carregar a trilha.");
        setTrack(result.track);
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);

  async function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (event && !file) return;
    const selected = event ? file : null;
    setError("");
    setNotice("");
    if (selected && !/\.(mp3|wav)$/i.test(selected.name)) {
      setError("Escolha um arquivo em MP3 ou WAV.");
      return;
    }
    if (selected && selected.size > 12 * 1024 * 1024) {
      setError("Use um arquivo de até 12 MB.");
      return;
    }
    setBusy(true);
    try {
      const query = selected ? "?" + new URLSearchParams({ name: selected.name }) : "";
      const response = await fetch(endpoint + query, {
        method: selected ? "PUT" : "DELETE",
        headers: { "Content-Type": selected ? (/\.wav$/i.test(selected.name) ? "audio/wav" : "audio/mpeg") : "application/json" },
        body: selected ?? undefined,
      });
      const result = await response.json() as TrackResponse;
      if (!response.ok) throw new Error(result.error || "Não foi possível salvar a trilha.");
      setTrack(result.track);
      setFile(null);
      if (input.current) input.current.value = "";
      setNotice(selected ? "Nova trilha publicada na home." : "Trilha original restaurada.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Não foi possível salvar a trilha.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="home-soundtrack-heading" className="home-soundtrack-settings">
      <h1 id="home-soundtrack-heading">Música da home</h1>
      {loading ? <p role="status">Carregando trilha…</p> : (
        <>
          <p>Em uso: <strong>{track?.name ?? "Trilha original da Ilustre"}</strong></p>
          {track && <audio key={track.url} src={track.url} controls preload="none" aria-label="Ouvir a música publicada" />}
          <form onSubmit={save}>
            <p>Escolha uma faixa em MP3 ou WAV de até 12 MB.</p>
            <label htmlFor="home-soundtrack-file">Arquivo de áudio</label>
            <input id="home-soundtrack-file" ref={input} type="file" accept=".mp3,.wav,audio/mpeg,audio/wav" disabled={busy}
              onChange={event => setFile(event.target.files?.[0] ?? null)} />
            <div className="home-soundtrack-actions">
              <button type="submit" className="button dark" disabled={!file || busy}>
                {busy ? "Salvando…" : "Publicar música"}
              </button>
              {track && <button type="button" className="button outline" disabled={busy} onClick={() => void save()}>Restaurar trilha original</button>}
            </div>
          </form>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
